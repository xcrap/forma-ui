import type { SwipeOptions } from './swipe.js';
import { retry } from './retry.js';

const load = /* @__PURE__ */ retry(() => import('./swipe.js'));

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
