/*
  Notes for the way back. A browser brings back what was in a field, after the Back button and some
  after a reload, but nothing of what a script knew about it. A note stays with this entry of the
  history, for as long as the tab is open.
*/
const nameOf = (win, name) => {
  const { pathname, search } = win.location;
  return ['fui-' + name, win.navigation?.currentEntry?.key ?? pathname + search].join(' ');
};

/** How somebody has come to this page: "back_forward", "reload" or another way. */
export function arrivalOf(win) {
  // Test environments without a browser do not have it.
  const [visit] = win.performance?.getEntriesByType?.('navigation') ?? [];
  return visit?.type;
}
const hasReturned = (win) => ['back_forward', 'reload'].includes(arrivalOf(win));

/**
 * Keeps a text in the entry of the history itself, where the browser keeps the fields as well, or
 * forgets it. That works without any storage. What the page has there stays. The newer
 * `navigation.updateCurrentEntry()` loses it in Safari once a page has linked to itself.
 */
export function noteInEntry(win, name, text) {
  const { history, navigation, History } = win;
  const own = 'fui-' + name;
  try {
    const state = history.state ?? {};
    if (state[own] === text || state.constructor !== Object) return;
    state[own] = text;
    if (text === undefined) delete state[own];
    const other = navigation?.currentEntry?.getState();
    // Not the one of a router, which would take it for a step of its own.
    const next = Object.keys(state).length ? state : null;
    History.prototype.replaceState.call(history, next, '');
    if (other !== undefined) navigation.updateCurrentEntry({ state: other });
  } catch {
    // Too much, too often, or a page without an address of its own.
  }
}
export const notedInEntry = (win, name) =>
  hasReturned(win) ? win.history.state?.['fui-' + name] : undefined;

/** Keeps a note, or with nothing to say forgets it. It never holds what somebody has typed. */
export function note(win, name, value) {
  let text = value && JSON.stringify(value);
  try {
    if (text) win.sessionStorage.setItem(nameOf(win, name), text);
    else win.sessionStorage.removeItem(nameOf(win, name));
    text = undefined;
  } catch {
    // Full, or switched off.
  }
  noteInEntry(win, name, text);
}
/** The note of the last time that this page was here. */
export function noted(win, name) {
  if (!hasReturned(win)) return undefined;
  let text = notedInEntry(win, name);
  try {
    text ??= win.sessionStorage.getItem(nameOf(win, name));
  } catch {
    // As above.
  }
  return text ? JSON.parse(text) : undefined;
}
