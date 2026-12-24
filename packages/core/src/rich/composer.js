import { attachTips } from '../tips.js';
import { showProblem } from '../validation.js';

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

export function enhanceComposer(root) {
  const input = root.querySelector('[data-part="message"], textarea');
  if (!input) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const attachments = () => root.querySelector('input[data-attachments]');
  function sync() {
    const files = attachments();
    const preview = root.querySelector('[data-part="attachments"]');
    const names = preview?.querySelector('[data-part="attachment-names"]');
    if (preview && names && files) {
      names.replaceChildren(...Array.from(files.files, (file) => chip(root.ownerDocument, file)));
      preview.hidden = !files.files.length;
    }
    const count = root.querySelector('[data-part="character-count"]');
    if (count) {
      count.textContent = input.value.length + ' / ' + input.maxLength;
      // Typing stops at the limit, so the count speaks up before it does.
      count.toggleAttribute('data-near', input.value.length >= input.maxLength * 0.9);
    }
    if (input.dataset.maxRows) {
      const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
      input.style.height = 'auto';
      const limit = Math.max(input.rows, Number(input.dataset.maxRows)) * lineHeight;
      if (Number.isFinite(limit)) input.style.height = Math.min(limit, input.scrollHeight) + 'px';
    }
  }
  function refuse() {
    input.setCustomValidity(root.dataset.emptyMessage || 'Write a message first.');
    showProblem(input, { within: root });
  }
  // A message of spaces passes the browser's own rule, so both cases end in the same words.
  input.addEventListener(
    'invalid',
    (event) => {
      if (!input.validity.valueMissing) return;
      event.preventDefault();
      refuse();
    },
    { signal },
  );
  input.addEventListener(
    'keydown',
    (event) => {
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
      root.requestSubmit();
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const insertion = event.target.closest('[data-insert]');
      if (insertion) {
        input.setRangeText(
          insertion.dataset.insert,
          input.selectionStart,
          input.selectionEnd,
          'end',
        );
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      }
      const files = attachments();
      if (files && event.target.closest('[data-clear-files]')) {
        files.value = '';
        sync();
        files.focus();
      }
    },
    { signal },
  );
  root.addEventListener(
    'submit',
    (event) => {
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
    },
    { signal },
  );
  input.addEventListener(
    'input',
    () => {
      input.setCustomValidity('');
      sync();
    },
    { signal },
  );
  root.addEventListener(
    'change',
    (event) => {
      if (event.target.matches('input[data-attachments]')) sync();
    },
    { signal },
  );
  let resetTimer;
  root.addEventListener(
    'reset',
    () => {
      input.setCustomValidity('');
      clearTimeout(resetTimer);
      resetTimer = setTimeout(sync, 0);
    },
    { signal },
  );
  const stopTips = attachTips(root, {
    selector:
      'input[data-attachments], button:has(> [data-ui="icon"]:only-child), [data-clear-files], [data-part="file"]:has(*)',
    label: (element) =>
      element.getAttribute('aria-label') ??
      element.querySelector('[data-part="sr-label"]')?.textContent ??
      element.querySelector('[data-ui="icon"]')?.getAttribute('aria-label'),
  });
  sync();
  return () => {
    life.abort();
    stopTips();
    clearTimeout(resetTimer);
  };
}
