/** enableSwipe() for screens that a finger can touch. Others never load it. */
export function onSwipe(surface, options) {
  if (!navigator.maxTouchPoints) return;
  import('./swipe.js').then(
    ({ enableSwipe }) => options.signal?.aborted || enableSwipe(surface, options),
    // Offline. Everything that swipes has a button too.
    () => {},
  );
}
