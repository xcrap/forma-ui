let count = 0;

export function enhanceCommand(root) {
  const dialog = root.querySelector('dialog');
  const panel = dialog ?? root;
  const search = panel.querySelector('input[type="search"]');
  const list = panel.querySelector('[data-part="actions"]');
  const trigger = root.querySelector('[data-command-open]');
  if (!search || (dialog && !trigger)) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const prefix = 'ui-command-' + ++count;
  const items = () => Array.from(panel.querySelectorAll('[data-command]'));
  const visible = () => items().filter((item) => !item.hidden && !item.matches(':disabled'));
  let active;
  let decorated = 0;

  /**
   * Scripts turn the plain field and buttons into a combobox: focus stays in the field while
   * the arrows move through the options. Without scripts every action is a normal tab stop.
   */
  function decorate() {
    const name = (element) => (element.id ||= prefix + '-' + ++decorated);
    search.setAttribute('role', 'combobox');
    search.setAttribute('aria-autocomplete', 'list');
    search.setAttribute('aria-controls', name(list));
    list.setAttribute('role', 'listbox');
    if (!list.hasAttribute('aria-label'))
      list.setAttribute('aria-label', search.getAttribute('aria-label') || 'Commands');
    for (const group of list.querySelectorAll('[data-command-group]')) {
      const title = group.querySelector('[data-part="group-title"]');
      if (!title) continue;
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', name(title));
    }
    for (const item of items()) {
      name(item);
      item.setAttribute('role', 'option');
      item.tabIndex = -1;
    }
    panel.querySelector('[data-part="empty"]')?.setAttribute('role', 'status');
  }

  function activate(item, scroll) {
    active = item;
    for (const other of items()) {
      const selected = other === item;
      other.setAttribute('aria-selected', String(selected));
      other.toggleAttribute('data-active', selected);
    }
    if (item) search.setAttribute('aria-activedescendant', item.id);
    else search.removeAttribute('aria-activedescendant');
    if (scroll) item?.scrollIntoView({ block: 'nearest' });
  }

  function filter() {
    const words = search.value.trim().toLocaleLowerCase().split(/\s+/);
    items().forEach((item) => {
      const haystack = (item.textContent + ' ' + (item.dataset.keywords || '')).toLocaleLowerCase();
      item.hidden = !words.every((word) => haystack.includes(word));
    });
    panel.querySelectorAll('[data-command-group]').forEach((group) => {
      group.hidden = !group.querySelector('[data-command]:not([hidden])');
    });
    const options = visible();
    const empty = panel.querySelector('[data-part="empty"]');
    if (empty) empty.hidden = options.length > 0;
    search.setAttribute('aria-expanded', String(options.length > 0));
    activate(options[0]);
    if (list) list.scrollTop = 0;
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
    'mousedown',
    (event) => {
      if (event.target.closest('[data-command]')) event.preventDefault();
    },
    { signal },
  );
  // Move, not enter: a list that scrolls under a still pointer must not steal the highlight.
  panel.addEventListener(
    'pointermove',
    (event) => {
      const item = event.target.closest('[data-command]');
      if (item && item !== active && !item.matches(':disabled')) activate(item);
    },
    { signal },
  );
  search.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing) return;
      const options = visible();
      const index = options.indexOf(active);
      if (event.key === 'Enter') {
        event.preventDefault();
        active?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        if (options.length)
          activate(options[(index + step + options.length) % options.length], true);
      }
    },
    { signal },
  );
  const observer = new MutationObserver(() => {
    decorate();
    filter();
  });
  if (list) {
    decorate();
    observer.observe(list, { childList: true, subtree: true });
  }
  filter();
  return () => {
    life.abort();
    observer.disconnect();
    if (dialog?.open) dialog.close();
    for (const name of ['role', 'aria-expanded', 'aria-activedescendant'])
      search.removeAttribute(name);
    list?.removeAttribute('role');
    for (const item of items()) {
      item.hidden = false;
      for (const name of ['role', 'tabindex', 'aria-selected', 'data-active'])
        item.removeAttribute(name);
    }
  };
}
