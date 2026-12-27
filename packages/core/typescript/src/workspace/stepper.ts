import { followInput } from '../by-key.js';

/** The mark, the line and the words of a step change by themselves. For a key they do so at once. */
export function enhanceStepper(root: HTMLElement) {
  const win = root.ownerDocument.defaultView!;
  let frame: number;
  const changes = new win.MutationObserver(() => {
    if (!followInput(root)) return;
    win.cancelAnimationFrame(frame);
    frame = win.requestAnimationFrame(() => {
      frame = win.requestAnimationFrame(() => root.removeAttribute('data-instant'));
    });
  });
  changes.observe(root, { subtree: true, attributeFilter: ['data-state'] });
  return () => {
    changes.disconnect();
    win.cancelAnimationFrame(frame);
    root.removeAttribute('data-instant');
  };
}
