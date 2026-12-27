import { followInput } from './by-key.js';
import { focusedIn } from './focus.js';

/*
  Safari and Firefox take a surface away as it closes, whatever its styles say. There a sheet leaves
  first: it gets the styles of a closed one while it is still open, and closes once it is out.
*/
const leaving = new WeakMap<Element, () => void>();

/** Whether the browser takes a surface away as it closes. Not every place without a screen has `CSS`. */
export const vanishes = ({ ownerDocument }: Element) =>
  ownerDocument.defaultView!.CSS?.supports('overlay', 'auto') === false;

/** Whether a surface is only open until it is out. */
export const isLeaving = (surface: Element) => leaving.has(surface);

/** It has closed, or it comes back. Returns whether it was on its way out. */
export function stopLeaving(surface: Element) {
  surface.removeAttribute('data-leaving');
  return leaving.delete(surface);
}

/**
 * Call this before a surface closes. If its styles move it out and the browser would not show that,
 * it returns true and calls `close` later.
 */
export function leaveFirst(surface: HTMLElement, close: () => void) {
  const last = leaving.get(surface);
  // Asked for once more, so somebody cannot wait.
  if (last) {
    last();
    return true;
  }
  if (!vanishes(surface)) return false;
  const { style, dataset } = surface;
  // What a key closes is gone at once, so then nothing moves here.
  followInput(surface);
  // From where a finger let go of it the styles move it.
  const { translate } = style;
  style.translate = '';
  dataset.leaving = '';
  const moves = surface
    .getAnimations()
    .filter((run) => (run as CSSTransition).transitionProperty === 'translate');
  if (!moves.length) {
    delete dataset.leaving;
    style.translate = translate;
    return false;
  }
  function end() {
    if (leaving.get(surface) !== end) return;
    const held = focusedIn(surface) as HTMLElement | null;
    close();
    // As a dialog closes the browser gives the focus back, also when another one has opened since and
    // holds it. With a popover it does not, and the page may have moved the focus on by now.
    if (surface.matches('dialog') && !surface.contains(held)) held?.focus({ preventScroll: true });
    stopLeaving(surface);
  }
  leaving.set(surface, end);
  // The page can close it on its way, and even open it again.
  surface.addEventListener('beforetoggle', () => stopLeaving(surface), { once: true });
  Promise.allSettled(moves.map(({ finished }) => finished)).then(end);
  return true;
}
