import { byKey } from './by-key.js';

/** Ends the fade that is on, and shows the page as it is now. */
const ends = new WeakMap<Document, () => void>();

/**
 * Changes the colors of a whole page in one frame. Without this the page and its words are new at
 * once, and every control follows in its own time. What was already on its way, such as the thumb of
 * the switch that was pressed, goes on.
 */
export function recolor(doc: Document, change: () => void) {
  const root = doc.documentElement;
  // The DOM of a test runner has no animations.
  if (!doc.getAnimations) return change();
  const running = (byKey() ? [] : doc.getAnimations())
    .filter((move) => 'transitionProperty' in move)
    .map(({ effect }) => (effect as KeyframeEffect).target);
  for (const part of running) part?.setAttribute('data-running', '');
  root.setAttribute('data-recolor', '');
  change();
  // One pass over the styles, with the new colors and without transitions.
  doc.getAnimations();
  root.removeAttribute('data-recolor');
  for (const part of running) part?.removeAttribute('data-running');
}

/** While the browser takes its picture, a press reaches only the page. Hand it to what is there. */
function passOn(doc: Document, press: PointerEvent) {
  const under = ({ clientX, clientY }: MouseEvent) => doc.elementFromPoint(clientX, clientY);
  const hand = (click: MouseEvent) => {
    const part = under(click) as HTMLElement | null;
    const root = doc.documentElement;
    if (click.target !== root || !part || part === root || part !== under(press)) return;
    part.focus?.({ preventScroll: true });
    part.dispatchEvent(new MouseEvent('click', click));
  };
  doc.defaultView!.addEventListener('click', hand, { capture: true, once: true });
}

/**
 * Goes from light to dark and back. After a press the old page fades off the new one like a picture,
 * where the browser can do that. The new page is live from its first frame, and the next press or
 * key ends the fade. After a key, or when nobody has asked for it here, the page has its new colors
 * at once.
 */
export function turnPage(doc: Document, change: () => void) {
  const win = doc.defaultView;
  const root = doc.documentElement;
  ends.get(doc)?.();
  const fades =
    win?.navigator.userActivation?.isActive &&
    win === win.top &&
    !byKey() &&
    doc.visibilityState === 'visible' &&
    Boolean(doc.startViewTransition) &&
    win.CSS.supports('selector(:active-view-transition)') &&
    // The page has one of its own.
    !root.matches(':active-view-transition');
  if (!fades) return recolor(doc, change);
  const life = new AbortController();
  let turned = false;
  function turn() {
    if (!turned) recolor(doc, change);
    turned = true;
  }
  function end(event?: Event) {
    if (life.signal.aborted) return;
    life.abort();
    ends.delete(doc);
    turn();
    root.removeAttribute('data-fading');
    fade.skipTransition();
    if (event?.type === 'pointerdown' && event.target === root) passOn(doc, event as PointerEvent);
  }
  ends.set(doc, end);
  root.dataset.fading = '';
  const fade = doc.startViewTransition(() => {
    if (life.signal.aborted) return;
    turn();
    root.dataset.fading = 'away';
  });
  for (const type of ['pointerdown', 'keydown'])
    win.addEventListener(type, end, { capture: true, signal: life.signal });
  fade.ready.catch(() => {});
  fade.finished.finally(() => end());
}
