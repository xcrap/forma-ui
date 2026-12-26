import { composing } from './composing.js';

/*
  One clock for every hint on the page. The first one waits for intent and fades in. While one is
  up, or has just gone, the next answers at once and without a transition: whoever moves along a
  toolbar is reading, not passing by.
*/
const LINGER = 300;
let shown: Element | undefined;
let goneAt = -Infinity;
let cooling: number | undefined;
const followers = new Set<Element>();

export const isWarm = () => Boolean(shown?.isConnected) || performance.now() - goneAt < LINGER;

function tell() {
  clearTimeout(cooling);
  const warm = isWarm();
  for (const root of followers) root.toggleAttribute('data-warm', warm);
  if (warm && !shown) cooling = setTimeout(tell, LINGER);
}

/**
 * The browser counts the delay of some hints itself, and starts when the pointer arrives. So these
 * carry the mark `data-warm` from the moment that any hint on the page opens. Returns the cleanup.
 */
export function followWarmth(root: Element) {
  followers.add(root);
  root.toggleAttribute('data-warm', isWarm());
  return () => {
    followers.delete(root);
    root.removeAttribute('data-warm');
  };
}

/** Call this before a hint shows. `atOnce` is for a hint that a key asked for. */
export function noteShowing(tip: Element, atOnce?: boolean) {
  tip.toggleAttribute('data-instant', atOnce || isWarm());
  // The one it replaces leaves at once too, so two hints never cross.
  if (shown && shown !== tip) shown.setAttribute('data-instant', '');
  shown = tip;
  tell();
}

/** Escape puts away the hint, and not the dialog or the menu that it stands in. */
export function hideOnEscape(tip: Element, hide: () => void, signal: AbortSignal) {
  tip.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || composing(event) || !tip.matches(':popover-open')) return;
      event.preventDefault();
      hide();
    },
    { signal, capture: true },
  );
}

export function noteHidden(tip: Element) {
  if (shown !== tip) return;
  shown = undefined;
  goneAt = performance.now();
  tell();
}
