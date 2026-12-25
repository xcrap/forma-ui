import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { fold, folder } from '../fold.js';
import { longList } from '../long-list.js';
import { bindFlyout, partId } from './flyout.js';
import { word } from '../words.js';
import { fillList, followPointer, glyph, part, rowOf, scrollToRow, updateInput } from './shared.js';

/** Where a folded query stands in a text, whose accents take no room once it is folded. */
function findIn(text, query, folded) {
  if (!query || !folded.includes(query)) return;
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
  const input = root.querySelector('input[list], input[data-list]');
  // The browser must not offer the list as well, so its name waits here. A page that was saved and
  // shown again only has it here.
  if (input?.dataset.list) input.setAttribute('list', input.dataset.list);
  const nativeList = input?.list;
  if (!nativeList) return () => {};
  input.dataset.list = nativeList.id;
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
  const panel = made(doc.createElement('div'));
  panel.dataset.part = 'suggestions';
  // The rows scroll inside the panel, so the fade at their edge leaves its border alone.
  const list = doc.createElement('div');
  list.dataset.part = 'list';
  list.id = partId('suggestions');
  list.setAttribute('role', 'listbox');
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
  const long = longList(list, '[role="option"]');
  const wordsIn = folder();
  const nameIn = folder();
  // Whether the press that is under way has brought the focus, and with it the list.
  let shown = false;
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
    rows[active]?.setAttribute('aria-selected', 'false');
    active = index;
    const row = rows[index];
    if (row) {
      row.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', row.id);
      if (reveal) scrollToRow(list, row);
    } else input.removeAttribute('aria-activedescendant');
  }
  const nameOf = (option) => option.label || option.value;
  /** `place` is where the letters that were typed stand in the label. */
  function rowFor(index, label, place, details) {
    const row = rowOf(doc, list.id, index, false, details, label);
    if (!place) row.lastChild.prepend(label);
    else {
      const [from, to] = place;
      const found = doc.createElement('mark');
      found.textContent = label.slice(from, to);
      row.lastChild.prepend(label.slice(0, from), found, label.slice(to));
    }
    return row;
  }
  function render(query) {
    rows = matches.map((option, index) => {
      const label = nameOf(option);
      const place = findIn(label, query, nameIn(option, label));
      const row = rowFor(index, label, place, option.dataset);
      if (!option.dataset.description && label !== option.value)
        row.append(part(doc, 'small', 'hint', option.value));
      if (option.value === input.value) row.dataset.current = '';
      if (option.disabled) row.setAttribute('aria-disabled', 'true');
      return row;
    });
    fillList(list, rows, (index) => {
      const { group } = matches[index].dataset;
      return group && { key: group, name: group };
    });
    if (!created) return long.arrange();
    const row = rowFor(rows.length, word(root, 'createLabel', { value: created }));
    row.dataset.create = '';
    row.prepend(glyph(doc, 'plus'));
    rows.push(row);
    list.append(row);
    long.arrange();
  }
  function show(event) {
    const again = event?.type === 'click' && shown && flyout.isOpen;
    shown = event?.type === 'focus';
    if (again) return;
    if (input.matches(':disabled') || input.readOnly) return;
    const all = Array.from(nativeList.options).filter((option) => option.value || !option.disabled);
    const known = all.some((option) => option.value === input.value);
    // Someone who comes back to a finished value wants to see what else there is.
    const query = known && event?.type !== 'input' ? '' : fold(input.value.trim());
    if (query.length < (Number(root.dataset.minQuery) || 0)) {
      flyout.close();
      return;
    }
    const label = input.labels[0]?.textContent.trim();
    const names = label ? ['suggestionsForLabel', 'suggestionsLabel'] : 'suggestionsLabel';
    list.setAttribute('aria-label', word(root, names, { field: label }));
    // Suggestions that come from a server take a moment.
    const loading = root.hasAttribute('data-loading');
    matches = all.filter((option) => {
      const { description, keywords } = option.dataset;
      const words = [option.value, option.label, description, keywords].join(' ');
      return !query || root.dataset.filter === 'none' || wordsIn(option, words).includes(query);
    });
    // A name that fits comes before a description that does, and a group stays in one piece.
    if (query && root.dataset.filter !== 'none') {
      const fits = (option) => nameIn(option, nameOf(option)).includes(query);
      matches = [...matches.filter(fits), ...matches.filter((option) => !fits(option))];
    }
    matches = [...Map.groupBy(matches, (option) => option.dataset.group).values()].flat();
    // Another search starts at its first match.
    if (event?.type === 'input') list.scrollTop = 0;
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
    const wasOpen = flyout.isOpen;
    flyout.open();
    if (!wasOpen) long.measure();
  }
  function choose(index) {
    const option = matches[index];
    if (!rows[index] || option?.disabled) return;
    const value = option ? option.value : created;
    // A page that does something else with a choice keeps it out of the input.
    const event = new CustomEvent(option ? 'fui:autocomplete-select' : 'fui:create', {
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
      if (composing(event) || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!flyout.isOpen) show();
        if (!flyout.isOpen || !rows.length) return;
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        let next = active < 0 && step < 0 ? 0 : active;
        // Past the ones that cannot be chosen, at most once around.
        for (let turn = 0; turn < rows.length; turn++) {
          next = (next + step + rows.length) % rows.length;
          if (!matches[next]?.disabled) return highlight(next, true);
        }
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
      // The page has given its list another id by now.
      if (attr === 'list' && input.hasAttribute(attr)) continue;
      if (value === null) input.removeAttribute(attr);
      else input.setAttribute(attr, value);
    }
    delete input.dataset.list;
  };
}
