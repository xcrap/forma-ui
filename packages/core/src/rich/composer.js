import { accepts } from '../advanced-forms/files.js';
import { glyph } from '../advanced-forms/shared.js';
import { attachTips } from '../tips.js';
import { showProblem } from '../validation.js';
import { word } from '../words.js';
import { bindSuggest, matching } from './suggest.js';

/** One chip per file. A long name loses its middle, because the ending is where versions differ. */
function chip(doc, { name }) {
  const file = doc.createElement('span');
  file.dataset.part = 'file';
  if (name.length <= 32) {
    file.textContent = name;
    return file;
  }
  const short = doc.createElement('span');
  short.setAttribute('aria-hidden', 'true');
  short.textContent = name.slice(0, 18).trimEnd() + '…' + name.slice(-12).trimStart();
  const full = doc.createElement('span');
  full.dataset.part = 'sr-label';
  full.textContent = name;
  file.append(short, full);
  return file;
}

/**
 * A message with what goes along. `data-busy` says that it is on its way: a button marked
 * `data-part="stop"` then takes the place of the send button and asks with `ui:stop`. A
 * `<datalist data-mention="@">` lists the names that the sign in front of them brings up.
 */
export function enhanceComposer(root) {
  const input = root.querySelector('[data-part="message"], textarea');
  if (!input) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const listen = (node, type, handler, options) =>
    node.addEventListener(type, handler, { signal, ...options });
  const attachments = () => root.querySelector('input[data-attachments]');
  const busy = () => root.hasAttribute('data-busy');

  function sync() {
    const files = attachments();
    const preview = root.querySelector('[data-part="attachments"]');
    const names = preview?.querySelector('[data-part="attachment-names"]');
    if (preview && names && files) {
      const held = Array.from(files.files);
      names.replaceChildren(
        ...held.map((file, index) => {
          const element = chip(doc, file);
          // A single file has the button that clears them all.
          if (held.length < 2) return element;
          const remove = doc.createElement('button');
          remove.type = 'button';
          remove.dataset.remove = String(index);
          remove.setAttribute('aria-label', word(root, 'removeLabel', { name: file.name }));
          remove.append(glyph(doc, 'x'));
          element.append(remove);
          return element;
        }),
      );
      preview.hidden = !held.length;
    }
    const count = root.querySelector('[data-part="character-count"]');
    if (count) {
      count.textContent = input.value.length + ' / ' + input.maxLength;
      // Typing stops at the limit, so the count speaks up before it does.
      count.toggleAttribute('data-near', input.value.length >= input.maxLength * 0.9);
    }
    fit();
  }
  /** As high as the message, up to `data-max-rows`. Out of sight there is nothing to measure. */
  function fit() {
    if (!input.dataset.maxRows) return;
    const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
    input.style.height = 'auto';
    const height = Math.min(
      Math.max(input.rows, Number(input.dataset.maxRows)) * lineHeight,
      input.scrollHeight,
    );
    if (height) input.style.height = height + 'px';
  }
  // The lines break elsewhere at another width, and one of 0 means that it was not on screen.
  // Safari reports an error when the height changes while its observer is still being served.
  let width;
  const resized = new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width !== width) requestAnimationFrame(fit);
    width = contentRect.width;
  });
  resized.observe(input);
  /** Give the input these files, and remember them for when more are chosen. */
  let held = [];
  function hold(files) {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    attachments().files = transfer.files;
    held = Array.from(files);
    sync();
  }
  function add(files, before) {
    const target = attachments();
    const known = (file) =>
      before.some(({ name, size }) => name === file.name && size === file.size);
    const fresh = Array.from(files).filter((file) => accepts(file, target.accept) && !known(file));
    hold(target.multiple ? [...before, ...fresh] : fresh.slice(0, 1));
  }
  function write(text) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }
  function refuse() {
    input.setCustomValidity(word(root, 'emptyMessage'));
    showProblem(input, { within: root });
  }

  const lists = () => Array.from(root.querySelectorAll('datalist[data-mention]'));
  let suggest;
  let typed;
  /** The sign and the letters before the caret, if there is a list for them. */
  function mention() {
    const { selectionStart: at, selectionEnd } = input;
    if (at !== selectionEnd) return suggest?.hide();
    for (const list of lists()) {
      const sign = list.dataset.mention;
      const start = input.value.lastIndexOf(sign, at - 1);
      const query = input.value.slice(start + sign.length, at);
      if (start < 0 || /\S/.test(input.value[start - 1] ?? '') || /\n|\s\S*\s/.test(query))
        continue;
      const items = Array.from(list.options, ({ value, label }) => ({
        value,
        detail: label === value ? '' : label,
      }));
      typed = { sign, start, at };
      suggest ??= bindSuggest(root, input, {
        label: word(root, 'mentionsLabel'),
        signal,
        onPick({ value }) {
          input.setSelectionRange(typed.start, input.selectionEnd);
          write(typed.sign + value + ' ');
        },
      });
      return suggest.show(matching(items, query), root.getBoundingClientRect(), true);
    }
    suggest?.hide();
  }
  if (lists().length) input.setAttribute('aria-autocomplete', 'list');

  /** One button at a time: to send, or to stop. The focus goes with it. */
  function showBusy() {
    const send = root.querySelector('[type="submit"]');
    const stop = root.querySelector('[data-part="stop"]');
    const now = busy();
    root.setAttribute('aria-busy', String(now));
    if (!send) return;
    if (!stop) {
      // Without a way to stop, the button itself says that it is working.
      for (const name of ['aria-busy', 'aria-disabled'])
        if (now) send.setAttribute(name, 'true');
        else send.removeAttribute(name);
      return;
    }
    const [shown, hidden] = now ? [stop, send] : [send, stop];
    const moves = root.contains(doc.activeElement) && hidden.matches(':focus');
    shown.hidden = false;
    if (moves) shown.focus({ preventScroll: true });
    hidden.hidden = true;
  }

  // A message of spaces passes the browser's own rule, so both cases end in the same words.
  listen(input, 'invalid', (event) => {
    if (!input.validity.valueMissing) return;
    event.preventDefault();
    refuse();
  });
  listen(input, 'keydown', (event) => {
    if (suggest?.key(event)) return;
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.altKey ||
      event.isComposing ||
      event.keyCode === 229
    )
      return;
    if (root.dataset.submitKey !== 'enter' && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (!busy()) root.requestSubmit();
  });
  listen(root, 'click', (event) => {
    const insertion = event.target.closest('[data-insert]');
    if (insertion) write(insertion.dataset.insert);
    if (event.target.closest('[data-part="stop"]'))
      root.dispatchEvent(new CustomEvent('ui:stop', { bubbles: true }));
    const files = attachments();
    if (!files) return;
    const remove = event.target.closest('[data-remove]');
    if (remove) {
      const at = Number(remove.dataset.remove);
      hold(held.filter((_, index) => index !== at));
      const left = root.querySelectorAll('[data-part="file"] [data-remove]');
      (left[Math.min(at, left.length - 1)] ?? files).focus();
    }
    if (event.target.closest('[data-clear-files]')) {
      hold([]);
      files.focus();
    }
  });
  listen(root, 'submit', (event) => {
    if (busy()) return event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      event.preventDefault();
      refuse();
      return;
    }
    const message = new CustomEvent('ui:compose', {
      bubbles: true,
      cancelable: true,
      detail: { text, formData: new FormData(root) },
    });
    if (!root.dispatchEvent(message)) {
      event.preventDefault();
      return;
    }
    // An explicit local receipt makes the form an in-page message preview.
    const receipt = root.querySelector('output[data-part="receipt"]');
    if (receipt) {
      event.preventDefault();
      const attached = Array.from(attachments()?.files ?? [], (file) => file.name).join(', ');
      receipt.textContent = [receipt.dataset.label, text, attached].filter(Boolean).join(' · ');
      root.reset();
    }
  });
  listen(input, 'input', () => {
    input.setCustomValidity('');
    sync();
    mention();
  });
  listen(input, 'click', mention);
  listen(root, 'change', (event) => {
    if (event.target.matches('input[data-attachments]')) add(event.target.files, held);
  });
  // A picture from the clipboard, or a file dropped on the text, goes where the button puts one.
  const holdsFiles = (data) => attachments() && !input.disabled && data?.types.includes('Files');
  listen(input, 'paste', (event) => {
    if (!holdsFiles(event.clipboardData)) return;
    event.preventDefault();
    add(event.clipboardData.files, held);
  });
  listen(root, 'dragover', (event) => {
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    root.setAttribute('data-dragging', '');
  });
  listen(root, 'dragleave', (event) => {
    if (!root.contains(event.relatedTarget)) root.removeAttribute('data-dragging');
  });
  listen(root, 'drop', (event) => {
    root.removeAttribute('data-dragging');
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    add(event.dataTransfer.files, held);
    input.focus();
  });
  // A message that React has changed.
  listen(root, 'ui:refresh', (event) => event.target === root && sync());
  let resetTimer;
  listen(root, 'reset', () => {
    input.setCustomValidity('');
    suggest?.hide();
    held = [];
    clearTimeout(resetTimer);
    resetTimer = setTimeout(sync, 0);
  });
  const watch = new MutationObserver(showBusy);
  watch.observe(root, { attributes: true, attributeFilter: ['data-busy'] });
  if (busy()) showBusy();
  const stopTips = attachTips(root, {
    selector:
      'input[data-attachments], button:has(> [data-ui="icon"]:only-child), [data-clear-files], [data-part="file"]:has([data-part="sr-label"])',
    label: (element) =>
      element.getAttribute('aria-label') ??
      element.querySelector('[data-part="sr-label"]')?.textContent ??
      element.querySelector('[data-ui="icon"]')?.getAttribute('aria-label'),
  });
  held = Array.from(attachments()?.files ?? []);
  sync();
  return () => {
    life.abort();
    resized.disconnect();
    watch.disconnect();
    stopTips();
    clearTimeout(resetTimer);
  };
}
