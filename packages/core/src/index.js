import * as registry from './behaviors.js';
export { notify } from './toast.js';
export { setWords } from './words.js';
export { clearProblem, reportProblems, showProblem, standFor } from './validation.js';

const { enhanceWith, ...lists } = registry;
const behaviors = Object.values(lists).flat();

/**
 * Enhance current and future components under a Document, ShadowRoot or Element.
 * Every caller owns its own cleanup; overlapping roots share mounted behaviors.
 */
export function enhance(root = document) {
  return enhanceWith(behaviors, root);
}
