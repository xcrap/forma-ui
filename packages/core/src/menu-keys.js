import { atRest } from './at-rest.js';
import { composing } from './composing.js';
import { fold } from './fold.js';
import { focusedIn, focusInside } from './focus.js';

/**
 * Keyboard movement for a list of actions: arrows wrap, Home and End jump, letters search.
 * Returns a keydown handler that reports whether it moved focus.
 */
export function createMenuKeys(items) {
  let query = '';
  let lastKey = 0;

  return function moveFocus(event) {
    if (event.defaultPrevented || composing(event)) return false;
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    // Fields inside a panel keep their own arrow keys and typing.
    if (event.target.closest?.('input, select, textarea, [contenteditable]')) return false;
    const options = items();
    if (!options.length) return false;
    const index = options.findIndex((option) => option.contains(event.target));
    let target = {
      ArrowDown: options[(index + 1) % options.length],
      ArrowUp: options.at(index < 0 ? -1 : index - 1),
      Home: options[0],
      End: options.at(-1),
    }[event.key];
    if (target) query = '';
    else {
      const letter = event.key.length === 1 && fold(event.key);
      if (!letter) return false;
      if (event.timeStamp - lastKey > 500) query = '';
      // A leading space activates the focused item instead of starting a search.
      if (!query && letter === ' ') return false;
      lastKey = event.timeStamp;
      query += letter;
      // Repeating one letter steps through everything that starts with it.
      const repeated = [...query].every((letter) => letter === query[0]);
      const term = repeated ? query[0] : query;
      const start = repeated ? index + 1 : Math.max(index, 0);
      target = [...options.slice(start), ...options.slice(0, start)].find((option) =>
        fold(option.dataset.text ?? option.textContent)
          .trim()
          .startsWith(term),
      );
    }
    event.preventDefault();
    if (target) focusInside(target);
    return true;
  };
}

/** Space activates a link in a menu too. Browsers only give it to buttons. */
export function pressLink(event) {
  if (event.key !== ' ' || event.defaultPrevented || !event.target.matches('a[href]')) return;
  event.preventDefault();
  event.target.click();
}

/**
 * The pointer moves focus as the arrows do, so one row is highlighted and never two. `heading` can
 * say that the pointer is only passing, on its way to a menu beside this one.
 */
export function followPointer(panel, items, signal, heading) {
  const focused = () => {
    const active = focusedIn(panel);
    return panel.contains(active) ? active : null;
  };
  // A menu holds focus itself while no row has it. Other panels leave it where it is.
  const rest = () => {
    if (focused() && panel.matches('[role="menu"]')) panel.focus({ preventScroll: true });
  };
  // A menu that closes under a pointer at rest is left without a move, and that says nothing.
  let place;
  const placeOf = (event) => event.screenX + ' ' + event.screenY;
  panel.addEventListener('pointerenter', (event) => (place = placeOf(event)), { signal });
  panel.addEventListener(
    'pointermove',
    (event) => {
      place = placeOf(event);
      if (event.pointerType === 'touch' || atRest(event)) return;
      // A menu inside this one follows the pointer by itself.
      if (heading) {
        const menu = event.target.closest('[role="menu"]');
        if (menu && (menu !== panel || heading(event, panel))) return;
      }
      if (focused()?.matches('input, select, textarea, [contenteditable]')) return;
      const row = items().find((item) => item.contains(event.target));
      if (!row) rest();
      else if (row !== focused()) row.focus({ preventScroll: true });
    },
    { signal },
  );
  panel.addEventListener('pointerleave', (event) => placeOf(event) !== place && rest(), { signal });
}

/** Tick a checkbox row, or one radio row of its group, before the choice is announced. */
export function checkRow(row, panel) {
  const role = row.getAttribute('role');
  if (role === 'menuitemcheckbox')
    row.setAttribute('aria-checked', String(row.getAttribute('aria-checked') !== 'true'));
  if (role !== 'menuitemradio') return;
  const groupOf = (item) => {
    const group = item.closest('[role="group"]');
    return panel.contains(group) ? group : panel;
  };
  for (const other of panel.querySelectorAll('[role="menuitemradio"]')) {
    if (other.closest('[role="menu"]') !== row.closest('[role="menu"]')) continue;
    if (groupOf(other) === groupOf(row)) other.setAttribute('aria-checked', String(other === row));
  }
}
