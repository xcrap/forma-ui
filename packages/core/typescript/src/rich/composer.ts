import type { Listen } from '../events.js';
import { accepts, fileName } from '../advanced-forms/files.js';
import { glyph } from '../advanced-forms/shared.js';
import { showBusy as markBusy } from '../busy.js';
import { composing } from '../composing.js';
import { focusedIn } from '../focus.js';
import { attachTips } from '../tips.js';
import { showProblem } from '../validation.js';
import { word } from '../words.js';
import { bindSuggest, matching } from './suggest.js';

/**
 * A message with what goes along. `data-busy` says that it is on its way: a button marked
 * `data-part="stop"` then takes the place of the send button and asks with `fui:stop`. A
 * `<datalist data-mention="@">` lists the names that the sign in front of them brings up.
 */
export function enhanceComposer(root: HTMLFormElement) {
  const input = root.querySelector<HTMLTextAreaElement>('[data-part="message"], textarea')!;
  if (!input) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const listen: Listen = (node, type, handler, options) =>
    node.addEventListener(type, handler as EventListener, { signal, ...options });
  const attachments = () => root.querySelector<HTMLInputElement>('input[data-attachments]');
  const busy = () => root.hasAttribute('data-busy');

  function sync() {
    const files = attachments();
    const preview = root.querySelector<HTMLElement>('[data-part="attachments"]');
    const names = preview?.querySelector<HTMLElement>('[data-part="attachment-names"]');
    if (preview && names && files) {
      const held = Array.from(files.files!);
      names.replaceChildren(
        ...held.map((file, index) => {
          const element = doc.createElement('span');
          element.dataset.part = 'file';
          element.append(fileName(doc, file.name));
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
    const count = root.querySelector<HTMLElement>('[data-part="character-count"]');
    if (count) {
      const { value, maxLength } = input;
      const isLimited = maxLength >= 0;
      count.textContent = isLimited ? value.length + ' / ' + maxLength : String(value.length);
      // Typing stops at the limit, so the count speaks up before it does.
      count.toggleAttribute('data-near', isLimited && value.length >= maxLength * 0.9);
    }
    const { rows, style, dataset } = input;
    if (!dataset.maxRows) return;
    // As high as the message, between these. Where the browser cannot do that, `rows` stays.
    style.fieldSizing = 'content';
    style.setProperty('--_at-first', String(rows));
    style.setProperty('--_at-most', String(Math.max(rows, Number(dataset.maxRows))));
  }
  /** Give the input these files, and remember them for when more are chosen. */
  let held: File[] = [];
  function hold(files: File[]) {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    attachments()!.files = transfer.files;
    held = Array.from(files);
    sync();
  }
  function add(files: FileList, before: File[]) {
    const target = attachments()!;
    const known = (file: File) =>
      before.some(({ name, size }) => name === file.name && size === file.size);
    const fresh = Array.from(files).filter((file) => accepts(file, target.accept) && !known(file));
    const all = [...before, ...fresh];
    hold(target.multiple ? all : all.slice(-1));
  }
  function write(text: string) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }
  function refuse() {
    input.setCustomValidity(word(root, 'emptyMessage'));
    showProblem(input, { within: root });
  }

  const lists = () =>
    Array.from(root.querySelectorAll<HTMLDataListElement>('datalist[data-mention]'));
  let suggest: ReturnType<typeof bindSuggest> | undefined;
  let typed: { sign: string; start: number; at: number };
  /** The sign and the letters before the caret, if there is a list for them. */
  function mention() {
    const { selectionStart: at, selectionEnd } = input;
    if (at !== selectionEnd) return suggest?.hide();
    for (const list of lists()) {
      const sign = list.dataset.mention!;
      // Before the first letter, -1 would still find a sign that begins the text.
      const start = at ? input.value.lastIndexOf(sign, at - 1) : -1;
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
          suggest!.hide();
        },
      });
      return suggest.show(matching(items, query), () => root.getBoundingClientRect(), true);
    }
    suggest?.hide();
  }
  if (lists().length) input.setAttribute('aria-autocomplete', 'list');

  /** One button at a time: to send, or to stop. The focus goes with it. */
  function showBusy() {
    const send = root.querySelector<HTMLElement>('[type="submit"]');
    const stop = root.querySelector<HTMLElement>('[data-part="stop"]');
    const now = busy();
    root.setAttribute('aria-busy', String(now));
    if (!send) return;
    if (!stop) {
      // Without a way to stop, the button itself says that it is working.
      markBusy(send, now);
      return;
    }
    const [shown, hidden] = now ? [stop, send] : [send, stop];
    const moves = root.contains(focusedIn(root)) && hidden.matches(':focus');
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
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || composing(event)) return;
    if (root.dataset.submitKey !== 'enter' && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (!busy()) root.requestSubmit();
  });
  listen(root, 'click', (event) => {
    const insertion = (event.target as HTMLElement).closest<HTMLElement>('[data-insert]');
    if (insertion) write(insertion.dataset.insert!);
    if ((event.target as HTMLElement).closest<HTMLElement>('[data-part="stop"]'))
      root.dispatchEvent(new CustomEvent('fui:stop', { bubbles: true }));
    const files = attachments();
    if (!files) return;
    const remove = (event.target as HTMLElement).closest<HTMLElement>('[data-remove]');
    if (remove) {
      const at = Number(remove.dataset.remove);
      hold(held.filter((_, index) => index !== at));
      const left = root.querySelectorAll<HTMLElement>('[data-part="file"] [data-remove]');
      (left[Math.min(at, left.length - 1)] ?? files).focus();
    }
    if ((event.target as HTMLElement).closest<HTMLElement>('[data-clear-files]')) {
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
    const message = new CustomEvent('fui:compose', {
      bubbles: true,
      cancelable: true,
      detail: { text, formData: new FormData(root) },
    });
    if (!root.dispatchEvent(message)) {
      event.preventDefault();
      return;
    }
    // An explicit local receipt makes the form an in-page message preview.
    const receipt = root.querySelector<HTMLOutputElement>('output[data-part="receipt"]');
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
    if ((event.target as HTMLElement).matches('input[data-attachments]'))
      add((event.target as HTMLInputElement).files!, held);
  });
  // A picture from the clipboard, or a file dropped on the text, goes where the button puts one.
  const holdsFiles = (data: DataTransfer | null) =>
    attachments() && !input.disabled && data?.types.includes('Files');
  listen(input, 'paste', (event) => {
    const { clipboardData } = event;
    if (!holdsFiles(clipboardData)) return;
    // Word and Excel add a picture of the text, which is what someone wants to paste.
    if (['text/html', 'text/plain'].every((type) => clipboardData!.getData(type).trim())) return;
    event.preventDefault();
    add(clipboardData!.files, held);
  });
  listen(root, 'dragover', (event) => {
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    root.setAttribute('data-dragging', '');
  });
  listen(root, 'dragleave', (event) => {
    if (!root.contains(event.relatedTarget as Node)) root.removeAttribute('data-dragging');
  });
  listen(root, 'drop', (event) => {
    root.removeAttribute('data-dragging');
    if (!holdsFiles(event.dataTransfer)) return;
    event.preventDefault();
    add(event.dataTransfer!.files, held);
    input.focus();
  });
  // A message that React has changed.
  listen(root, 'fui:refresh', (event) => event.target === root && sync());
  let resetTimer: number | undefined;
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
      'input[data-attachments], button:has(> [data-fui="icon"]:only-child), [data-clear-files], [data-part="file"] > [data-part="name"]',
    label(element: HTMLElement) {
      const [start] = element.children;
      // A name that is cut can be read in whole.
      if (element.dataset.part === 'name')
        return start.scrollWidth > start.clientWidth ? element.textContent : undefined;
      return (
        element.getAttribute('aria-label') ??
        element.querySelector<HTMLElement>('[data-fui="icon"]')?.getAttribute('aria-label')
      );
    },
  });
  held = Array.from(attachments()?.files ?? []);
  sync();
  return () => {
    life.abort();
    watch.disconnect();
    stopTips();
    clearTimeout(resetTimer);
  };
}
