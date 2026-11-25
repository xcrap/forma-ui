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
      names.textContent = Array.from(files.files, (file) => file.name).join(', ');
      preview.hidden = !files.files.length;
    }
    const count = root.querySelector('[data-part="character-count"]');
    if (count) count.textContent = input.value.length + ' / ' + input.maxLength;
    if (input.dataset.maxRows) {
      const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
      input.style.height = 'auto';
      const limit = Math.max(input.rows, Number(input.dataset.maxRows)) * lineHeight;
      if (Number.isFinite(limit)) input.style.height = Math.min(limit, input.scrollHeight) + 'px';
    }
  }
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
        input.setCustomValidity(root.dataset.emptyMessage || 'Write a message first.');
        input.reportValidity();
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
  sync();
  return () => {
    life.abort();
    clearTimeout(resetTimer);
  };
}
