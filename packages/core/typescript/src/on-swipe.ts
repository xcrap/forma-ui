import type { SwipeOptions } from './swipe.js';
import { retry } from './retry.js';

const load = /* @__PURE__ */ retry(() => import('./swipe.js'));

/**
 * Surfaces that a finger has let go of, where the browser takes a closed one away at once. They move
 * out first and close after that. False while the page is asked, true once it has agreed.
 */
export const exits = new WeakMap<Element, boolean>();
/** Whether a surface that may close now has to move out before it does. */
export const movesFirst = (surface: Element) =>
  exits.get(surface) === false && !!exits.set(surface, true);

/** enableSwipe() for screens that a finger can touch. Others never load it. */
export function onSwipe(surface: HTMLElement, options: SwipeOptions) {
  if (!navigator.maxTouchPoints) return;
  const { signal } = options;
  load().then(
    ({ enableSwipe }) => signal?.aborted || enableSwipe(surface, options),
    // Offline. Everything that swipes has a button too, and the next finger asks again.
    () =>
      surface.addEventListener('pointerdown', () => onSwipe(surface, options), {
        once: true,
        signal,
      }),
  );
}
