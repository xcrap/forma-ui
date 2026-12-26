/**
 * React renders what a click has changed before the browser paints again, and does not know that our
 * own events are as urgent. So this looks like one to it, and nobody else sees it.
 */
export function atOnce(run: () => void) {
  const nobody = new EventTarget();
  nobody.addEventListener('click', run);
  nobody.dispatchEvent(new Event('click'));
}
