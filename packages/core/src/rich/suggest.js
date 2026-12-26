import { atRest } from '../at-rest.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { fold } from '../fold.js';
import { placeBeside, seenIn, setOverlayOrigin } from '../overlay-origin.js';

let sequence = 0;

/**
 * A list beside the text that someone is writing, which keeps the focus. Every item has a `value`,
 * and can have a `label` for the eye and a `detail` in small print. `onPick` gets the chosen one.
 */
export function bindSuggest(root, input, { label, signal, onPick }) {
  const doc = root.ownerDocument;
  const list = made(doc.createElement('ul'));
  list.dataset.part = 'suggestions';
  list.id = 'forma-suggestions-' + ++sequence;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  list.setAttribute('popover', 'manual');
  let items = [];
  let index = 0;

  function mark(next) {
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
  function show(found, anchor, above) {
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
    const { x, y } = placeBeside(list, anchor, {
      gap: 6,
      cap: '--_cap',
      rtl: doc.defaultView.getComputedStyle(root).direction === 'rtl',
      above,
      seen: seenIn(doc.defaultView),
    });
    list.style.left = x + 'px';
    list.style.top = y + 'px';
    setOverlayOrigin(list, anchor, x, y);
    input.setAttribute('aria-controls', list.id);
    mark(0);
  }
  function pick(place) {
    const item = items[place];
    hide();
    onPick(item);
  }
  const rowOf = ({ target }) => Array.from(list.children).indexOf(target.closest('li'));
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal });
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
    key(event) {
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
export function matching(items, query, limit = 8) {
  const wanted = fold(query);
  return items
    .filter(({ value, label = '' }) => (' ' + fold(value + ' ' + label)).includes(' ' + wanted))
    .slice(0, limit);
}
