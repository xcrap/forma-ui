import { enhanceWith } from './enhance.js';
import { awaitLate } from './late.js';

export { isLate } from './late.js';
export { joinTags, splitTags } from './advanced-forms/tag-list.js';

/** As enhanceWith(), below an element that React has rendered, where a part can still be late. */
export function enhanceHydrated(behaviors, root) {
  const stopWaiting = awaitLate(root);
  const stop = enhanceWith(behaviors, root);
  return () => {
    stop();
    stopWaiting();
  };
}
