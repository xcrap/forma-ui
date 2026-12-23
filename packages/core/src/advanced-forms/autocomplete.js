import { fold } from '../fold.js';
import { bindFlyout, partId } from './flyout.js';
import { followPointer, updateInput } from './shared.js';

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
  panel.id = partId('suggestions');
  panel.setAttribute('role', 'listbox');
  const label = input.labels[0]?.textContent.trim();
  panel.setAttribute('aria-label', label ? label + ' suggestions' : 'Suggestions');
  root.append(panel);
  input.removeAttribute('list');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', panel.id);
  input.setAttribute('aria-expanded', 'false');
  let active = -1;
  let matches = [];
  const flyout = bindFlyout(root, input, panel, () => {
    active = -1;
    input.removeAttribute('aria-activedescendant');
  });

  function highlight(index) {
    if (index === active) return;
    active = index;
    Array.from(panel.children).forEach((row, i) =>
      row.setAttribute('aria-selected', String(i === index)),
    );
    const row = panel.children[index];
    if (row) {
      input.setAttribute('aria-activedescendant', row.id);
      if (row.offsetTop < panel.scrollTop) panel.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > panel.scrollTop + panel.clientHeight)
        panel.scrollTop = row.offsetTop + row.offsetHeight - panel.clientHeight;
    } else input.removeAttribute('aria-activedescendant');
  }
  function show() {
    if (input.matches(':disabled') || input.readOnly) return;
    const query = fold(input.value.trim());
    if (query.length < (Number(root.dataset.minQuery) || 0)) {
      flyout.close();
      return;
    }
    matches = Array.from(nativeList.options).filter(
      (option) => !option.disabled && fold(option.value + ' ' + option.label).includes(query),
    );
    const rows = doc.createDocumentFragment();
    for (const [index, option] of matches.entries()) {
      const row = doc.createElement('div');
      row.id = panel.id + '-' + index;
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
    panel.replaceChildren(rows);
    if (!matches.length) {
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
        highlight(next);
      } else if (event.key === 'Enter' && flyout.isOpen && active >= 0) {
        event.preventDefault();
        choose(active);
      } else if (event.key === 'Tab') flyout.close();
    },
    options,
  );
  followPointer(panel, highlight, options);
  // Enter should not pick a row that the pointer has already left.
  panel.addEventListener('pointerleave', () => highlight(-1), options);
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
    panel.remove();
    for (const [attr, value] of original) {
      if (value === null) input.removeAttribute(attr);
      else input.setAttribute(attr, value);
    }
  };
}
