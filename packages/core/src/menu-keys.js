import { fold } from './fold.js';
import { focusedIn } from './overlay-state.js';

/**
 * Keyboard movement for a list of actions: arrows wrap, Home and End jump, letters search.
 * Returns a keydown handler that reports whether it moved focus.
 */
export function createMenuKeys(items) {
  let query = '';
  let lastKey = 0;

  return function moveFocus(event) {
    if (event.defaultPrevented || event.isComposing) return false;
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
        fold(option.textContent).trim().startsWith(term),
      );
    }
    event.preventDefault();
    target?.focus();
    return true;
  };
}

/** Space activates a link in a menu too. Browsers only give it to buttons. */
export function pressLink(event) {
  if (event.key !== ' ' || event.defaultPrevented || !event.target.matches('a[href]')) return;
  event.preventDefault();
  event.target.click();
}

/** The pointer moves focus as the arrows do, so one row is highlighted and never two. */
export function followPointer(panel, items, signal) {
  const focused = () => {
    const active = focusedIn(panel);
    return panel.contains(active) ? active : null;
  };
  // A menu holds focus itself while no row has it. Other panels leave it where it is.
  const rest = () => {
    if (focused() && panel.matches('[role="menu"]')) panel.focus({ preventScroll: true });
  };
  panel.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      if (focused()?.matches('input, select, textarea, [contenteditable]')) return;
      const row = items().find((item) => item.contains(event.target));
      if (!row) rest();
      else if (row !== focused()) row.focus({ preventScroll: true });
    },
    { signal },
  );
  panel.addEventListener('pointerleave', rest, { signal });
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
    if (groupOf(other) === groupOf(row)) other.setAttribute('aria-checked', String(other === row));
  }
}
