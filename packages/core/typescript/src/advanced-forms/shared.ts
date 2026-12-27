import { atRest } from '../at-rest.js';
import { enhanceAvatarPicture } from '../avatar.js';
import { composing } from '../composing.js';
import { around, followKeys, openLayers } from '../overlay-state.js';
import { part } from '../part.js';
import { formScope } from '../form-scope.js';

interface RowInfo {
  icon?: string;
  flag?: string;
  image?: string;
  description?: string;
}
interface Group {
  key: string | Element;
  name: string;
}

export { formScope, part };
export { wordOf } from '../words.js';

/**
 * Let Escape close a panel in `root` and nothing behind it, until `signal` ends. The document hears
 * the key before a dialog or a popover does.
 */
export function closeOnEscape(root: HTMLElement, close: () => void, signal: AbortSignal) {
  const doc = root.ownerDocument;
  // What is open now, or around the panel, is behind it.
  const behind = [...openLayers(doc), ...around(root)];
  const isMine = followKeys(root, signal);
  doc.addEventListener(
    'keydown',
    (event) => {
      // An input method closes its own list with it.
      if (event.key !== 'Escape' || event.defaultPrevented || composing(event)) return;
      if (!isMine(event)) return;
      if (openLayers(doc).some((layer) => !behind.includes(layer))) return;
      event.preventDefault();
      close();
    },
    { capture: true, signal },
  );
}

/** A glyph from the shared icon set, for controls that these behaviors create. */
export function glyph(doc: Document, name: string) {
  const icon = doc.createElement('span');
  icon.dataset.fui = 'icon';
  icon.dataset.icon = name;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

/**
 * What stands before the name of an option: a small round picture, a flag or an icon. The name says
 * it all, so none of them is read out. Under a picture, and where it is missing, is the first letter.
 * The styles write the letters, so they are not part of the text of a button or a row.
 */
export function symbolOf(doc: Document, { icon, flag, image }: RowInfo, name = '') {
  const pictured = image !== undefined;
  if (!pictured && !flag && !icon) return undefined;
  const symbol = pictured || flag ? doc.createElement('span') : glyph(doc, icon!);
  if (pictured) {
    symbol.dataset.fui = 'avatar';
    symbol.dataset.letter = (Array.from(name.trim())[0] ?? '').toLocaleUpperCase();
    if (image) {
      const picture = part(doc, 'img', 'picture');
      picture.alt = '';
      // One that the browser has already is there at once, also when the list is drawn again.
      picture.decoding = 'sync';
      enhanceAvatarPicture(picture);
      picture.src = image;
      symbol.append(picture);
    }
  } else if (flag) {
    symbol.dataset.fui = 'flag';
    symbol.dataset.country = flag;
    symbol.dataset.size = 'sm';
  }
  symbol.dataset.part = 'symbol';
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

/** An empty row to copy, by document. A copy is made faster than a row from its parts. */
const blanks = new WeakMap<Document, HTMLDivElement>();
function blankIn(doc: Document) {
  const row = part(doc, 'div', 'option');
  for (const name of ['id', 'data-index'] as const) row.setAttribute(name, '');
  row.setAttribute('role', 'option');
  row.append(part(doc, 'span', 'option-text'));
  blanks.set(doc, row);
  return row;
}

/**
 * A row for an option, with its symbol and the line under its name. The name itself goes first in
 * the text, and the caller puts it there.
 */
export function rowOf(
  doc: Document,
  id: string,
  index: number,
  selected: boolean,
  details: RowInfo = {},
  name?: string,
) {
  const row = (blanks.get(doc) ?? blankIn(doc)).cloneNode(true) as HTMLDivElement;
  row.id = id + '-' + index;
  row.setAttribute('data-index', String(index));
  row.setAttribute('aria-selected', String(selected));
  const symbol = symbolOf(doc, details, name);
  if (symbol) row.prepend(symbol);
  const { description } = details;
  if (description) (row.lastChild as Element).append(part(doc, 'small', 'hint', description));
  return row;
}

/** Fill a list with its rows. Neighbors with the same `key` stand under the name they share. */
export function fillList(
  list: HTMLElement,
  rows: HTMLElement[],
  groupOf: (index: number) => Group | undefined | null | false | '',
) {
  // In one piece, so whoever watches the page hears of one change and not of one for each row.
  const all = list.ownerDocument.createDocumentFragment();
  let last;
  let box: DocumentFragment | HTMLDivElement = all;
  for (const [index, row] of rows.entries()) {
    const { key, name } = (groupOf(index) ?? {}) as Partial<Group>;
    if (key !== last) {
      last = key;
      box = all;
      if (key) {
        box = part(list.ownerDocument, 'div', 'group');
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', name!);
        const title = part(list.ownerDocument, 'span', 'group-label', name);
        title.setAttribute('aria-hidden', 'true');
        box.append(title);
        all.append(box);
      }
    }
    box.append(row);
  }
  list.replaceChildren(all);
}

/**
 * Let the pointer move the highlight that the arrow keys also move, so only one row has it.
 * Rows that scroll under a resting pointer do not count, and neither does a scrolling finger.
 */
export function followPointer(
  list: HTMLElement,
  highlight: (value: number) => void,
  options: AddEventListenerOptions,
) {
  list.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || atRest(event)) return;
      const row = (event.target as HTMLElement).closest<HTMLElement>(
        '[role="option"]:not([aria-disabled="true"])',
      );
      if (row) highlight(Number(row.dataset.index));
    },
    options,
  );
}

/** Whether the first pointer is a finger, which can neither hover nor type into a date. */
export const byFinger = (element: Element) =>
  element.ownerDocument.defaultView!.matchMedia('(pointer: coarse)').matches;

/** Bring the row that the keys reached into view, clear of the fade at the edge of the list. */
export function scrollToRow(list: HTMLElement, row: HTMLElement) {
  const edge = 24;
  const top = row.offsetTop - edge;
  const bottom = row.offsetTop + row.offsetHeight + edge;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export function emitChange(input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** With the built-in setter, so framework change tracking sees this as user input. */
export function writeInput(input: HTMLInputElement, value: string) {
  const { set } = Object.getOwnPropertyDescriptor(
    input.ownerDocument.defaultView!.HTMLInputElement.prototype,
    'value',
  )!;
  set!.call(input, value);
}

export function updateInput(input: HTMLInputElement, value: string) {
  if (input.value === value) return;
  writeInput(input, value);
  emitChange(input);
}

/**
 * Whether focus moved to something else on the page. A press on plain text gives it to the nearest
 * focusable parent, such as `<main tabindex="-1">`, and in Safari so does a press on a button or
 * checkbox. That is still a press in here, so it does not count.
 */
export const focusLeft = (root: Element, { relatedTarget: next }: FocusEvent) =>
  Boolean(next) && !root.contains(next as Node) && !(next as Node).contains(root);
