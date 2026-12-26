/*
  Notes for the way back. A browser brings back what was in a field, after the Back button and some
  after a reload, but nothing of what a script knew about it. A note stays with this entry of the
  history, for as long as the tab is open, and never holds what somebody has typed.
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

/** Keeps a note, or with nothing to say forgets it. */
export function note(win, name, value) {
  try {
    if (value === undefined) win.sessionStorage.removeItem(nameOf(win, name));
    else win.sessionStorage.setItem(nameOf(win, name), JSON.stringify(value));
  } catch {
    // Full, or switched off.
  }
}
/** The note of the last time that this page was here. */
export function noted(win, name) {
  if (!['back_forward', 'reload'].includes(arrivalOf(win))) return undefined;
  try {
    return JSON.parse(win.sessionStorage.getItem(nameOf(win, name))) ?? undefined;
  } catch {
    return undefined;
  }
}
