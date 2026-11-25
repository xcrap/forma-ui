export function enhanceCommand(root) {
  const dialog = root.querySelector('dialog');
  const panel = dialog ?? root;
  const search = panel.querySelector('input[type="search"]');
  const trigger = root.querySelector('[data-command-open]');
  if (!search || (dialog && !trigger)) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const items = () => Array.from(panel.querySelectorAll('[data-command]'));
  const visible = () => items().filter((item) => !item.hidden && !item.matches(':disabled'));
  function filter() {
    const words = search.value.trim().toLocaleLowerCase().split(/\s+/);
    items().forEach((item) => {
      const haystack = (item.textContent + ' ' + (item.dataset.keywords || '')).toLocaleLowerCase();
      item.hidden = !words.every((word) => haystack.includes(word));
    });
    panel.querySelectorAll('[data-command-group]').forEach((group) => {
      group.hidden = !group.querySelector('[data-command]:not([hidden])');
    });
    const empty = panel.querySelector('[data-part="empty"]');
    if (empty) empty.hidden = visible().length > 0;
  }
  function open() {
    if (dialog?.open) return;
    search.value = '';
    filter();
    if (dialog) {
      trigger?.focus({ preventScroll: true });
      dialog.showModal();
    }
    search.focus();
  }
  trigger?.addEventListener('click', open, { signal });
  search.addEventListener('input', filter, { signal });
  doc.addEventListener(
    'keydown',
    (event) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        !(event.metaKey || event.ctrlKey)
      )
        return;
      if (
        root.dataset.shortcut &&
        event.key.toLowerCase() === root.dataset.shortcut.toLowerCase()
      ) {
        event.preventDefault();
        if (dialog?.open) dialog.close();
        else open();
      }
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('[data-command-close]')) {
        dialog?.close();
        return;
      }
      const action = event.target.closest('[data-command]');
      if (!action || action.matches(':disabled')) return;
      dialog?.close();
      root.dispatchEvent(
        new CustomEvent('ui:command', { bubbles: true, detail: { value: action.dataset.command } }),
      );
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing) return;
      const options = visible();
      const index = options.indexOf(doc.activeElement);
      if (event.key === 'Enter' && event.target === search) {
        event.preventDefault();
        options[0]?.click();
      } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        const target =
          event.key === 'ArrowDown' ? index + 1 : index < 0 ? options.length - 1 : index - 1;
        (options[target] || search).focus();
      } else if (index >= 0 && ['Home', 'End'].includes(event.key)) {
        event.preventDefault();
        options[event.key === 'Home' ? 0 : options.length - 1]?.focus();
      }
    },
    { signal },
  );
  return () => {
    life.abort();
    if (dialog?.open) dialog.close();
  };
}
