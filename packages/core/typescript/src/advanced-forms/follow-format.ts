import { langOf } from '../locale.js';
import { isIso } from './day-text.js';

/** The pickers in each tree of the page, a document or a shadow root, and what looks after them. */
const trees = new WeakMap<
  Node,
  { pickers: Map<HTMLElement, string>; observer: MutationObserver }
>();
/** How a picker writes: with the year first or not, and in which language. */
const wayOf = (root: HTMLElement) => [isIso(root), root.dataset.locale, langOf(root)].join();

/**
 * How dates are written can change while the page is open, with `data-format` or a language on a
 * picker or on anything around it, and when the picker moves to another place. One observer sees that
 * for all pickers of a tree, and is there as long as they are. A picker that has to write another way
 * starts again, as one that has lost its mark does.
 */
export function followFormat(root: HTMLElement) {
  const tree = root.getRootNode();
  let known = trees.get(tree);
  if (!known) {
    const pickers = new Map<HTMLElement, string>();
    const observer = new MutationObserver((changes) => {
      // What has only left takes its pickers with it.
      if (!changes.some(({ type, addedNodes }) => type === 'attributes' || addedNodes.length))
        return;
      for (const [picker, way] of pickers)
        if (picker.isConnected && wayOf(picker) !== way) picker.removeAttribute('data-mounted');
    });
    observer.observe(tree, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-format', 'data-locale', 'lang'],
    });
    trees.set(tree, (known = { pickers, observer }));
  }
  const { pickers, observer } = known;
  pickers.set(root, wayOf(root));
  return () => {
    pickers.delete(root);
    if (pickers.size) return;
    observer.disconnect();
    trees.delete(tree);
  };
}
