import { fold } from '../fold.js';
import { bindFlyout, partId } from './flyout.js';
import { word } from '../words.js';
import { followPointer, glyph, scrollToRow, updateInput } from './shared.js';

/** Where a folded query stands in a text, whose accents take no room once it is folded. */
function findIn(text, query) {
  if (!query) return;
  const letters = Array.from(text, fold);
  const at = letters.join('').indexOf(query);
  if (at < 0) return;
  const indexAt = (place) => {
    let sum = 0;
    let index = 0;
    while (sum < place) sum += letters[index++].length;
    return Array.from(text).slice(0, index).join('').length;
  };
  return [indexAt(at), indexAt(at + query.length)];
}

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
  const names = label ? ['suggestionsForLabel', 'suggestionsLabel'] : 'suggestionsLabel';
  list.setAttribute('aria-label', word(root, names, { field: label }));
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
  let rows = [];
  // The text that the last row offers to add, when the page takes new values.
  let created = '';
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
    rows.forEach((row, i) => row.setAttribute('aria-selected', String(i === index)));
    const row = rows[index];
    if (row) {
      input.setAttribute('aria-activedescendant', row.id);
      if (reveal) scrollToRow(list, row);
    } else input.removeAttribute('aria-activedescendant');
  }
  function rowFor(index, label, query) {
    const row = doc.createElement('div');
    row.id = list.id + '-' + index;
    row.dataset.index = String(index);
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    const text = doc.createElement('span');
    text.dataset.part = 'option-text';
    const [from, to] = findIn(label, query) ?? [0, 0];
    const found = doc.createElement('mark');
    found.textContent = label.slice(from, to);
    text.append(label.slice(0, from), ...(to ? [found] : []), label.slice(to));
    row.append(text);
    return row;
  }
  function element(tag, part, text) {
    const made = doc.createElement(tag);
    made.dataset.part = part;
    made.textContent = text;
    return made;
  }
  const misses = (option, query) => !fold(option.label || option.value).includes(query);
  function render(query) {
    rows = matches.map((option, index) => {
      const label = option.label || option.value;
      const row = rowFor(index, label, query);
      const { icon, description } = option.dataset;
      if (icon) {
        const symbol = glyph(doc, icon);
        symbol.dataset.part = 'symbol';
        row.prepend(symbol);
      }
      if (description) row.lastChild.append(element('small', 'hint', description));
      else if (label !== option.value) row.append(element('small', 'hint', option.value));
      if (option.value === input.value) row.dataset.current = '';
      return row;
    });
    list.replaceChildren();
    let set;
    for (const [index, row] of rows.entries()) {
      const name = matches[index].dataset.group;
      if (!name) set = undefined;
      else if (set?.getAttribute('aria-label') !== name) {
        set = doc.createElement('div');
        set.dataset.part = 'group';
        set.setAttribute('role', 'group');
        set.setAttribute('aria-label', name);
        const title = element('span', 'group-label', name);
        title.setAttribute('aria-hidden', 'true');
        set.append(title);
        list.append(set);
      }
      (set ?? list).append(row);
    }
    if (!created) return;
    const row = rowFor(rows.length, word(root, 'createLabel', { value: created }));
    row.dataset.create = '';
    row.prepend(glyph(doc, 'plus'));
    rows.push(row);
    list.append(row);
  }
  function show(event) {
    if (input.matches(':disabled') || input.readOnly) return;
    const all = Array.from(nativeList.options).filter((option) => !option.disabled);
    const known = all.some((option) => option.value === input.value);
    // Someone who comes back to a finished value wants to see what else there is.
    const query = known && event?.type !== 'input' ? '' : fold(input.value.trim());
    if (query.length < (Number(root.dataset.minQuery) || 0)) {
      flyout.close();
      return;
    }
    // Suggestions that come from a server take a moment.
    const loading = root.hasAttribute('data-loading');
    matches = all.filter((option) => {
      const { description, keywords } = option.dataset;
      const words = [option.value, option.label, description, keywords].join(' ');
      return root.dataset.filter === 'none' || fold(words).includes(query);
    });
    // A name that fits comes before a description that does, and a group stays in one piece.
    if (query && root.dataset.filter !== 'none')
      matches.sort((a, b) => misses(a, query) - misses(b, query));
    const sets = [...new Set(matches.map((option) => option.dataset.group))];
    matches.sort((a, b) => sets.indexOf(a.dataset.group) - sets.indexOf(b.dataset.group));
    const text = input.value.trim();
    created = root.hasAttribute('data-create') && !known && !loading ? text : '';
    render(query);
    list.hidden = !rows.length;
    const message = loading ? word(root, 'loadingLabel') : (word(root, 'emptyLabel') ?? '');
    note.toggleAttribute('data-busy', loading);
    note.hidden = Boolean(rows.length);
    if (note.textContent !== message) note.textContent = message;
    if (!rows.length && !message) {
      flyout.close();
      return;
    }
    active = -1;
    input.removeAttribute('aria-activedescendant');
    panel.style.setProperty('--fui-suggestion-width', input.getBoundingClientRect().width + 'px');
    flyout.open();
  }
  function choose(index) {
    if (!rows[index]) return;
    const option = matches[index];
    const value = option ? option.value : created;
    // A page that does something else with a choice keeps it out of the input.
    const event = new CustomEvent(option ? 'ui:autocomplete-select' : 'ui:create', {
      bubbles: true,
      cancelable: true,
      detail: option ? { value, label: option.label || value } : { value },
    });
    if (root.dispatchEvent(event)) updateInput(input, value);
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
        if (!flyout.isOpen || !rows.length) return;
        event.preventDefault();
        const forward = event.key === 'ArrowDown';
        const next =
          active < 0
            ? forward
              ? 0
              : rows.length - 1
            : (active + (forward ? 1 : -1) + rows.length) % rows.length;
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
