import { followNotice } from '../notice-room.js';

const focusable =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/** Dismissing dispatches a cancelable `fui:dismiss`, then hides the strip. Nothing is stored. */
export function enhanceBanner(root: HTMLElement) {
  const tree = root.getRootNode() as Document | ShadowRoot;
  let tapped = false;
  // The button that had focus goes away with the strip, so reading goes on at what comes after it.
  // Not after a tap, which would open the keyboard of a phone if that is a text field.
  function handFocusOn() {
    if (tapped || !root.hidden || !root.contains(tree.activeElement)) return;
    const others = Array.from(tree.querySelectorAll<HTMLElement>(focusable)).filter(
      (node) =>
        !root.contains(node) && !node.closest<HTMLElement>('[inert]') && node.checkVisibility(),
    );
    const next = others.find(
      (node) => root.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    (next ?? others.at(-1))?.focus({ preventScroll: true });
  }
  function dismiss(event: MouseEvent) {
    if (!(event.target as HTMLElement).closest<HTMLButtonElement>('[data-part="dismiss"]')) return;
    tapped = (event as PointerEvent).pointerType === 'touch';
    const allowed = root.dispatchEvent(
      new CustomEvent('fui:dismiss', { bubbles: true, cancelable: true }),
    );
    if (allowed) root.hidden = true;
    handFocusOn();
  }
  root.addEventListener('click', dismiss);
  // The owner can also hide it, a moment after the click.
  const room = followNotice(root);
  const observer = new MutationObserver(() => {
    handFocusOn();
    room.follow();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['hidden'] });
  // From here on, a strip that returns fades in. One that loads with the page never does.
  root.dataset.ready = '';
  return () => {
    root.removeEventListener('click', dismiss);
    observer.disconnect();
    room.stop();
    delete root.dataset.ready;
  };
}
