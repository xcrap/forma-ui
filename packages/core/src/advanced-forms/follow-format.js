import { isIso } from './date-text.js';

/** The pickers in each tree of the page, a document or a shadow root, and what looks after them. */
const trees = new WeakMap();

/**
 * How dates are written can change while the page is open, with `data-format` on a picker or on
 * anything around it. One observer sees that for all pickers of a tree, and is there as long as they
 * are. A picker that has to write another way starts again, as one that has lost its mark does.
 */
export function followFormat(root) {
  const tree = root.getRootNode();
  let known = trees.get(tree);
  if (!known) {
    const pickers = new Map();
    const observer = new MutationObserver(() => {
      for (const [picker, iso] of pickers)
        if (isIso(picker) !== iso) picker.removeAttribute('data-mounted');
    });
    observer.observe(tree, { subtree: true, attributeFilter: ['data-format'] });
    trees.set(tree, (known = { pickers, observer }));
  }
  const { pickers, observer } = known;
  pickers.set(root, isIso(root));
  return () => {
    pickers.delete(root);
    if (pickers.size) return;
    observer.disconnect();
    trees.delete(tree);
  };
}
