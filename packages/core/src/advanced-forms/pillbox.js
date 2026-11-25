import { formScope } from './shared.js';

export function enhancePillbox(root) {
  const list = root.querySelector('[data-part="pills"]');
  const details = root.querySelector('details');
  const choices = details?.querySelector('[data-part="choices"]');
  const summary = details?.querySelector('summary');
  if (!list || !summary || !choices) return () => {};
  const doc = root.ownerDocument;
  const search = doc.createElement('input');
  search.type = 'search';
  search.dataset.ui = 'input';
  search.dataset.part = 'option-search';
  search.placeholder = root.dataset.searchLabel || 'Filter options';
  search.setAttribute('aria-label', search.placeholder);
  const empty = doc.createElement('span');
  empty.dataset.part = 'empty';
  empty.textContent = root.dataset.emptyLabel || 'No matching options';
  empty.setAttribute('role', 'status');
  empty.hidden = true;
  choices.before(search);
  choices.after(empty);
  const counter = doc.createElement('small');
  counter.dataset.part = 'selection-count';
  counter.setAttribute('role', 'status');
  list.after(counter);
  const limited = new Set();
  const releaseLimit = () => {
    for (const input of limited) input.disabled = false;
    limited.clear();
  };
  const enabledChips = () => Array.from(list.querySelectorAll('button:not(:disabled)'));
  const visibleOptions = () =>
    Array.from(choices.querySelectorAll('label:not([hidden]) input:not(:disabled)'));
  function filter() {
    const term = search.value.toLocaleLowerCase().trim();
    const rows = Array.from(choices.querySelectorAll('label'));
    for (const row of rows) row.hidden = !row.textContent.toLocaleLowerCase().includes(term);
    empty.hidden = !rows.length || rows.some((row) => !row.hidden);
  }
  function render() {
    releaseLimit();
    const checked = choices.querySelectorAll('input:checked');
    const limit = Number(root.dataset.limit);
    counter.hidden = !(limit > 0);
    if (limit > 0) {
      const count = checked.length + ' of ' + limit + ' selected';
      if (counter.textContent !== count) counter.textContent = count;
      if (checked.length >= limit) {
        for (const input of choices.querySelectorAll('input:not(:checked):enabled')) {
          input.disabled = true;
          limited.add(input);
        }
      }
    }
    const chips = doc.createDocumentFragment();
    for (const checkbox of checked) {
      const label = checkbox.labels[0]?.textContent.trim() || checkbox.value;
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.value = checkbox.value;
      button.disabled = checkbox.matches(':disabled');
      button.setAttribute('aria-label', button.disabled ? label : 'Remove ' + label);
      button.append(label);
      const mark = doc.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '×';
      if (!button.disabled) button.append(mark);
      chips.append(button);
    }
    list.replaceChildren(chips);
    filter();
  }
  function remove(chip, retainSearch = false) {
    if (!chip) return;
    const index = enabledChips().indexOf(chip);
    const checkbox = Array.from(choices.querySelectorAll('input:checked')).find(
      (item) => item.value === chip.dataset.value,
    );
    checkbox?.click();
    const chips = enabledChips();
    (retainSearch ? search : chips[index] || chips.at(-1) || summary).focus();
  }

  const scope = formScope(root, root, render);
  root.addEventListener('change', render, scope.options);
  search.addEventListener('input', filter, scope.options);
  details.addEventListener(
    'toggle',
    () => {
      if (details.open) search.focus({ preventScroll: true });
      else {
        search.value = '';
        filter();
      }
    },
    scope.options,
  );
  list.addEventListener(
    'click',
    (event) => remove(event.target.closest('button[data-value]')),
    scope.options,
  );
  root.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const chip = event.target.closest('button[data-value]');
      if (event.key === 'Escape' && details.open) {
        event.preventDefault();
        details.open = false;
        summary.focus();
        return;
      }
      if (chip && ['Backspace', 'Delete'].includes(event.key)) {
        event.preventDefault();
        remove(chip);
        return;
      }
      if (search === event.target && !search.value && event.key === 'Backspace') {
        event.preventDefault();
        remove(enabledChips().at(-1), true);
        return;
      }
      const items = visibleOptions();
      const index = items.indexOf(event.target);
      if ((event.target === search || index >= 0) && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        const target =
          event.key === 'ArrowDown'
            ? items[Math.min(index + 1, items.length - 1)]
            : items[index - 1] || search;
        target?.focus();
      }
    },
    scope.options,
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (event.relatedTarget && !root.contains(event.relatedTarget)) details.open = false;
    },
    scope.options,
  );
  render();
  return () => {
    scope.dispose();
    releaseLimit();
    counter.remove();
    search.remove();
    empty.remove();
    list.replaceChildren();
    for (const row of choices.querySelectorAll('[hidden]')) row.hidden = false;
  };
}
