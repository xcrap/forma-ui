import type { Box } from '../overlay-origin.js';
import type { Listen } from '../events.js';
import { atRest } from '../at-rest.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { fold } from '../fold.js';
import { placeBeside, setOverlayOrigin } from '../overlay-origin.js';

interface Suggestion {
  value: string;
  label?: string;
  detail?: string;
}
interface SuggestOptions<T> {
  label: string;
  signal: AbortSignal;
  onPick: (item: T) => void;
}

let sequence = 0;

/**
 * A list beside the text that someone is writing, which keeps the focus. Every item has a `value`,
 * and can have a `label` for the eye and a `detail` in small print. `onPick` gets the chosen one.
 */
export function bindSuggest<T extends Suggestion>(
  root: HTMLElement,
  input: HTMLElement,
  { label, signal, onPick }: SuggestOptions<T>,
) {
  const doc = root.ownerDocument;
  const list = made(doc.createElement('ul'));
  list.dataset.part = 'suggestions';
  list.id = 'forma-suggestions-' + ++sequence;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  list.setAttribute('popover', 'manual');
  let items: T[] = [];
  let index = 0;
  let settle: () => void;

  function mark(next: number) {
    index = next;
    for (const [place, row] of Array.from(list.children).entries())
      row.setAttribute('aria-selected', String(place === index));
    const row = list.children[index];
    input.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }
  function hide() {
    if (!items.length) return;
    items = [];
    if (list.isConnected) list.hidePopover();
    input.removeAttribute('aria-activedescendant');
    input.removeAttribute('aria-controls');
  }
  function show(found: T[], anchorOf: () => Box, above?: boolean) {
    if (!found.length) return hide();
    const opens = !items.length;
    items = found;
    list.replaceChildren(
      ...found.map(({ value, label: name = value, detail }, place) => {
        const row = doc.createElement('li');
        row.id = list.id + '-' + place;
        row.setAttribute('role', 'option');
        const title = doc.createElement('span');
        title.textContent = name;
        row.append(title);
        if (detail) {
          const small = doc.createElement('small');
          small.textContent = detail;
          row.append(small);
        }
        return row;
      }),
    );
    if (!list.isConnected) root.append(list);
    if (opens) list.showPopover();
    settle = () => {
      const anchor = anchorOf();
      const { x, y } = placeBeside(list, anchor, {
        gap: 6,
        cap: '--_cap',
        rtl: doc.defaultView!.getComputedStyle(root).direction === 'rtl',
        above,
      });
      list.style.left = x + 'px';
      list.style.top = y + 'px';
      setOverlayOrigin(list, anchor, x, y);
    };
    settle();
    input.setAttribute('aria-controls', list.id);
    mark(0);
  }
  function pick(place: number) {
    const item = items[place];
    hide();
    onPick(item);
  }
  const rowOf = ({ target }: Event) =>
    Array.from<Element | null>(list.children).indexOf((target as HTMLElement).closest('li'));
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, { signal });
  // The text keeps the focus, and with it the keyboard of a phone.
  listen(list, 'pointerdown', (event) => event.preventDefault());
  listen(list, 'mousedown', (event) => event.preventDefault());
  listen(list, 'pointermove', (event) => {
    if (atRest(event)) return;
    const place = rowOf(event);
    if (event.pointerType === 'mouse' && place >= 0 && place !== index) mark(place);
  });
  listen(list, 'click', (event) => {
    const place = rowOf(event);
    if (place >= 0) pick(place);
  });
  listen(input, 'blur', hide);
  // The text can scroll away with its page, or in its own box.
  doc.addEventListener('scroll', () => items.length && settle(), { capture: true, signal });
  signal.addEventListener('abort', () => {
    hide();
    list.remove();
  });
  return {
    show,
    hide,
    get isOpen() {
      return items.length > 0;
    },
    /** Take the keys that belong to the list. Returns whether this was one of them. */
    key(event: KeyboardEvent) {
      if (!items.length || composing(event)) return false;
      const { key } = event;
      if (key === 'ArrowDown' || key === 'ArrowUp')
        mark((index + (key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
      else if ((key === 'Enter' && !event.shiftKey) || key === 'Tab') pick(index);
      else if (key === 'Escape') hide();
      else return false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return true;
    },
  };
}

/** The items whose value or label begins a word with what is written, in any case, without accents. */
export function matching<T extends Suggestion>(items: T[], query: string, limit = 8) {
  const wanted = fold(query);
  return items
    .filter(({ value, label = '' }) => (' ' + fold(value + ' ' + label)).includes(' ' + wanted))
    .slice(0, limit);
}
