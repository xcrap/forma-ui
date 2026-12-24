import { fold } from '../fold.js';
import { bindFlyout, partId } from './flyout.js';
import { followPointer, scrollToRow, updateInput, wordOf } from './shared.js';

export function enhanceAutocomplete(root) {
  const input = root.querySelector('input[list]');
  const nativeList = input?.list;
  if (!nativeList) return () => {};
  const doc = root.ownerDocument;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const managed = [
    'role',
    'list',
    'aria-expanded',
    'aria-autocomplete',
    'aria-controls',
    'aria-activedescendant',
  ];
  const original = managed.map((attr) => [attr, input.getAttribute(attr)]);
  const panel = doc.createElement('div');
  panel.dataset.part = 'suggestions';
  // The rows scroll inside the panel, so the fade at their edge leaves its border alone.
  const list = doc.createElement('div');
  list.dataset.part = 'list';
  list.id = partId('suggestions');
  list.setAttribute('role', 'listbox');
  const label = input.labels[0]?.textContent.trim();
  const suggestions = wordOf(root, 'suggestionsLabel');
  list.setAttribute('aria-label', suggestions || (label ? label + ' suggestions' : 'Suggestions'));
  const note = doc.createElement('p');
  note.dataset.part = 'empty';
  note.setAttribute('role', 'status');
  panel.append(list, note);
  root.append(panel);
  input.removeAttribute('list');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  let active = -1;
  let matches = [];
  const flyout = bindFlyout(
    root,
    input,
    panel,
    () => {
      active = -1;
      input.removeAttribute('aria-activedescendant');
    },
    { shrinks: true },
  );

  function highlight(index, reveal) {
    if (index === active) return;
    active = index;
    Array.from(list.children).forEach((row, i) =>
      row.setAttribute('aria-selected', String(i === index)),
    );
    const row = list.children[index];
    if (row) {
      input.setAttribute('aria-activedescendant', row.id);
      if (reveal) scrollToRow(list, row);
    } else input.removeAttribute('aria-activedescendant');
  }
  function show() {
    if (input.matches(':disabled') || input.readOnly) return;
    const query = fold(input.value.trim());
    if (query.length < (Number(root.dataset.minQuery) || 0)) {
      flyout.close();
      return;
    }
    // Suggestions that come from a server take a moment.
    const loading = root.hasAttribute('data-loading');
    matches = Array.from(nativeList.options).filter(
      (option) => !option.disabled && fold(option.value + ' ' + option.label).includes(query),
    );
    const rows = doc.createDocumentFragment();
    for (const [index, option] of matches.entries()) {
      const row = doc.createElement('div');
      row.id = list.id + '-' + index;
      row.dataset.index = String(index);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.textContent = option.label || option.value;
      if (option.label && option.label !== option.value) {
        const code = doc.createElement('small');
        code.textContent = option.value;
        row.append(code);
      }
      if (option.value === input.value) row.dataset.current = '';
      rows.append(row);
    }
    list.replaceChildren(rows);
    list.hidden = !matches.length;
    const text = loading
      ? wordOf(root, 'loadingLabel', 'Loading suggestions…')
      : wordOf(root, 'emptyLabel', '');
    note.toggleAttribute('data-busy', loading);
    note.hidden = Boolean(matches.length);
    if (note.textContent !== text) note.textContent = text;
    if (!matches.length && !text) {
      flyout.close();
      return;
    }
    active = -1;
    input.removeAttribute('aria-activedescendant');
    panel.style.setProperty('--ui-suggestion-width', input.getBoundingClientRect().width + 'px');
    flyout.open();
  }
  function choose(index) {
    if (!matches[index]) return;
    updateInput(input, matches[index].value);
    flyout.close();
  }
  input.addEventListener('focus', show, options);
  input.addEventListener('click', show, options);
  input.addEventListener('input', show, options);
  input.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!flyout.isOpen) show();
        if (!flyout.isOpen || !matches.length) return;
        event.preventDefault();
        const forward = event.key === 'ArrowDown';
        const next =
          active < 0
            ? forward
              ? 0
              : matches.length - 1
            : (active + (forward ? 1 : -1) + matches.length) % matches.length;
        highlight(next, true);
      } else if (event.key === 'Enter' && flyout.isOpen && active >= 0) {
        event.preventDefault();
        choose(active);
      } else if (event.key === 'Tab') flyout.close();
    },
    options,
  );
  // Suggestions that arrive while the reader waits for them.
  const observer = new MutationObserver(() => {
    if (input.matches(':focus') && (flyout.isOpen || !note.hidden)) show();
  });
  observer.observe(root, { attributeFilter: ['data-loading'] });
  observer.observe(nativeList, { childList: true });
  followPointer(list, highlight, options);
  // Enter should not pick a row that the pointer has already left.
  list.addEventListener('pointerleave', () => highlight(-1), options);
  panel.addEventListener('pointerdown', (e) => e.preventDefault(), options);
  panel.addEventListener(
    'click',
    (e) => {
      // Inside a label, a click would also click the input and open the list again.
      e.preventDefault();
      const row = e.target.closest('[role="option"]');
      if (row) choose(Number(row.dataset.index));
    },
    options,
  );
  return () => {
    flyout.close();
    controller.abort();
    observer.disconnect();
    panel.remove();
    for (const [attr, value] of original) {
      if (value === null) input.removeAttribute(attr);
      else input.setAttribute(attr, value);
    }
  };
}
