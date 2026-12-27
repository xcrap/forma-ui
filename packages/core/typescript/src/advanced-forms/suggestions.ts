import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { fold, folder } from '../fold.js';
import { longList } from '../long-list.js';
import { watchFade } from '../reveal.js';
import { word } from '../words.js';
import { bindFlyout, partId } from './flyout.js';
import { fillList, followPointer, glyph, part, rowOf, scrollToRow } from './shared.js';

interface SuggestionOptions {
  nativeList: HTMLDataListElement;
  label: () => Element | null | undefined;
  signal: AbortSignal;
  reference?: HTMLElement;
  options: () => HTMLOptionElement[];
  isKnown: (text: string, options: HTMLOptionElement[]) => boolean;
  create: (text: string) => string;
  pick: (option: HTMLOptionElement | undefined, value: string) => void;
  isCurrent?: (option: HTMLOptionElement) => boolean;
  empty?: () => string;
  eager?: () => boolean;
}

/** Where a folded query stands in a text, whose accents take no room once it is folded. */
function findIn(text: string, query: string, folded: string) {
  if (!query) return;
  const start = folded.indexOf(query);
  if (start < 0) return;
  // For plain ASCII, folding cannot change the position of a letter.
  if (/^[\x00-\x7f]*$/.test(text)) return [start, start + query.length];
  const letters = Array.from(text, fold);
  const at = letters.join('').indexOf(query);
  if (at < 0) return;
  const indexAt = (place: number) => {
    let sum = 0;
    let index = 0;
    while (sum < place) sum += letters[index++].length;
    return Array.from(text).slice(0, index).join('').length;
  };
  return [indexAt(at), indexAt(at + query.length)];
}

export const nameOf = (option: HTMLOptionElement) => option.label || option.value;

/**
 * The suggestions under a field that someone types in: a list that is made from the options of a
 * datalist, and filtered with every letter.
 *
 * `options` gives the ones that can be offered now, and `isKnown` says whether a text is one of
 * them as it stands. `create` gives the text that the last row offers to add. `pick` gets the option
 * that was chosen, or that text, and closes the list or shows it again. With `eager` the first row
 * that fits is marked while someone types, and Enter takes it.
 */
export function bindSuggestions(
  root: HTMLElement,
  input: HTMLInputElement,
  {
    nativeList,
    label,
    signal,
    reference = input,
    options: optionsOf,
    isKnown,
    create,
    pick,
    isCurrent = () => false,
    empty = () => word(root, 'emptyLabel') ?? '',
    eager = () => false,
  }: SuggestionOptions,
) {
  const doc = root.ownerDocument;
  const listen = { signal };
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
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  let active = -1;
  let matches: HTMLOptionElement[] = [];
  let rendered: HTMLOptionElement[] | undefined;
  let rows: HTMLElement[] = [];
  const long = longList(list, '[role="option"]');
  const stopFade = watchFade(list, 'Height');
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
    (reason) => {
      highlight(-1);
      // Nobody waits any more for what still comes.
      if (reason === 'escape') note.hidden = true;
    },
    { reference, whole: reference !== input, shrinks: true },
  );

  function highlight(index: number, reveal?: boolean) {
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
  /** Keep the description after the name, even when only the description matches. */
  function mark(text: Element, label: string, place?: number[]) {
    const found = text.querySelector('mark');
    if (!place) {
      if (found) {
        found.previousSibling!.nodeValue = label;
        found.nextSibling!.remove();
        found.remove();
      }
      return;
    }
    const [from, to] = place;
    if (found) {
      found.previousSibling!.nodeValue = label.slice(0, from);
      found.firstChild!.nodeValue = label.slice(from, to);
      found.nextSibling!.nodeValue = label.slice(to);
    } else {
      const match = doc.createElement('mark');
      match.append(label.slice(from, to));
      text.firstChild!.replaceWith(label.slice(0, from), match, label.slice(to));
    }
  }
  function render(query: string) {
    highlight(-1);
    // An option can change in place, even in the same turn as the input event.
    const previous = rendered;
    const same =
      !observer.takeRecords().length &&
      previous?.length === matches.length &&
      matches.every((option, index) => option === previous[index]);
    rendered = matches;
    const size = rows.length;
    if (!same) rows = [];
    for (const [index, option] of matches.entries()) {
      const label = nameOf(option);
      if (!same) {
        const row = rowOf(doc, list.id, index, false, option.dataset, label);
        row.lastElementChild!.prepend(label);
        if (!option.dataset.description && label !== option.value)
          row.append(part(doc, 'small', 'hint', option.value));
        if (option.disabled) row.setAttribute('aria-disabled', 'true');
        rows.push(row);
      }
      const row = rows[index];
      row.toggleAttribute('data-current', isCurrent(option));
      const text = row.querySelector('[data-part="option-text"]')!;
      mark(text, label, findIn(label, query, nameIn(option, label)));
    }
    if (!same)
      fillList(list, rows, (index) => {
        const { group } = matches[index].dataset;
        return group && { key: group, name: group };
      });
    if (created) {
      if (rows.length === matches.length) {
        const row = rowOf(doc, list.id, rows.length, false);
        row.dataset.create = '';
        row.prepend(glyph(doc, 'plus'));
        rows.push(row);
        list.append(row);
      }
      rows.at(-1)!.lastElementChild!.textContent = word(root, 'createLabel', { value: created });
    } else if (rows.length > matches.length) rows.pop()!.remove();
    if (!same || rows.length !== size) long.arrange();
  }
  function show(event?: Event) {
    const again = event?.type === 'click' && shown && flyout.isOpen;
    shown = event?.type === 'focus';
    if (again) return;
    if (input.matches(':disabled') || input.readOnly) return;
    const all = optionsOf().filter((option) => option.value || !option.disabled);
    const known = isKnown(input.value, all);
    // Someone who comes back to a finished value wants to see what else there is.
    const query = known && event?.type !== 'input' ? '' : fold(input.value.trim());
    if (query.length < (Number(root.dataset.minQuery) || 0)) {
      flyout.close();
      return;
    }
    const name = label()?.textContent.trim();
    const names = name ? ['suggestionsForLabel', 'suggestionsLabel'] : 'suggestionsLabel';
    list.setAttribute('aria-label', word(root, names, { field: name }));
    // Suggestions that come from a server take a moment.
    const loading = root.hasAttribute('data-loading');
    matches = all.filter((option) => {
      const { description, keywords } = option.dataset;
      const words = [option.value, option.label, description, keywords].join(' ');
      return !query || root.dataset.filter === 'none' || wordsIn(option, words).includes(query);
    });
    // A name that fits comes before a description that does, and a group stays in one piece.
    if (query && root.dataset.filter !== 'none') {
      const direct: HTMLOptionElement[] = [];
      const other: HTMLOptionElement[] = [];
      for (const option of matches) {
        const fits = nameIn(option, nameOf(option)).includes(query);
        (fits ? direct : other).push(option);
      }
      matches = direct.concat(other);
    }
    matches = [...Map.groupBy(matches, (option) => option.dataset.group).values()].flat();
    // Another search starts at its first match.
    if (event?.type === 'input') list.scrollTop = 0;
    created = known || loading ? '' : create(input.value.trim());
    render(query);
    list.hidden = !rows.length;
    const message = loading ? word(root, 'loadingLabel') : empty();
    note.toggleAttribute('data-busy', loading);
    note.hidden = Boolean(rows.length);
    if (note.textContent !== message) note.textContent = message;
    if (!rows.length && !message) {
      flyout.close();
      return;
    }
    panel.style.setProperty('--_suggestion-width', reference.getBoundingClientRect().width + 'px');
    const wasOpen = flyout.isOpen;
    flyout.open();
    if (!wasOpen) long.measure();
    if (query && eager()) highlight(matches.findIndex((option) => !option.disabled));
  }
  function choose(index: number) {
    const option = matches[index];
    if (!rows[index] || option?.disabled) return;
    pick(option, option ? option.value : created);
  }
  input.addEventListener('focus', show, listen);
  input.addEventListener('click', show, listen);
  input.addEventListener('input', show, listen);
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
        // Without a choice, Enter sends the form, and the answer may come below the field.
      } else if (event.key === 'Tab' || (event.key === 'Enter' && !event.defaultPrevented)) {
        flyout.close();
        note.hidden = true;
      }
    },
    listen,
  );
  // Suggestions that arrive while the reader waits for them.
  const observer = new MutationObserver(() => {
    rendered = undefined;
    if (input.matches(':focus') && (flyout.isOpen || !note.hidden)) show();
  });
  observer.observe(root, { attributeFilter: ['data-loading'] });
  observer.observe(nativeList, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  followPointer(list, highlight, listen);
  // Enter should not pick a row that the pointer has already left.
  list.addEventListener('pointerleave', () => highlight(-1), listen);
  panel.addEventListener('pointerdown', (e) => e.preventDefault(), listen);
  panel.addEventListener(
    'click',
    (e) => {
      // Inside a label, a click would also click the input and open the list again.
      e.preventDefault();
      const row = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
      if (row) choose(Number(row.dataset.index));
    },
    listen,
  );
  return {
    show,
    close: flyout.close,
    /** Take the row that is marked, if there is one. */
    take() {
      if (this.isMarked) choose(active);
    },
    get isMarked() {
      return flyout.isOpen && active >= 0;
    },
    get isOpen() {
      return flyout.isOpen;
    },
    dispose() {
      flyout.close();
      stopFade();
      observer.disconnect();
      panel.remove();
    },
  };
}
