import { placeBeside, setOverlayOrigin } from '../overlay-origin.js';
import { around, focusedIn, followInput } from '../overlay-state.js';
import { byFinger, closeOnEscape, focusLeft } from './shared.js';

let sequence = 0;
export const partId = (part) => 'forma-' + part + '-' + ++sequence;

/**
 * The boxes that scroll `element`, the closest one first and the page last. The page behind a
 * dialog, or behind any other box that is fixed to the window, is not one of them.
 */
function scrollersOf(element) {
  const { documentElement: html, body, defaultView: win, scrollingElement } = element.ownerDocument;
  const found = [];
  for (const node of around(element)) {
    if (node === html) break;
    const { overflowX, overflowY, position } = win.getComputedStyle(node);
    // The window takes the overflow of the body, unless the root has its own.
    const page = node === body && win.getComputedStyle(html).overflowY === 'visible';
    if (!page && /auto|scroll/.test(overflowX + overflowY)) found.push(node);
    if (position === 'fixed') return found;
  }
  return scrollingElement ? [...found, scrollingElement] : found;
}

/** The part of the window in which a scroller shows what it holds. */
function viewOf(scroller) {
  const { documentElement: html, defaultView: win, scrollingElement } = scroller.ownerDocument;
  if (scroller === scrollingElement)
    return { top: 0, left: 0, right: html.clientWidth, bottom: win.innerHeight };
  const box = scroller.getBoundingClientRect();
  const top = box.top + scroller.clientTop;
  const left = box.left + scroller.clientLeft;
  return { top, left, right: left + scroller.clientWidth, bottom: top + scroller.clientHeight };
}

// Short viewports (including embedded previews) can expand the surface in flow.
// Elsewhere, a native top-layer popover avoids clipping by scrolling ancestors.
// `reference` is the element the panel lines up with, when that is not the trigger itself, and
// `end` lines it up with the end of it, for a trigger that sits there. `shrinks` is for a list,
// which can give way to a short viewport by itself, down to a few rows. A field that someone
// types in is never covered: its list opens in flow when neither side has room for those rows.
export function bindFlyout(
  root,
  anchor,
  panel,
  onClose,
  { reference = anchor, end = false, shrinks = false } = {},
) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let listeners;
  let inline = false;
  let scrollers = [];
  // Until the first focus after it opened, a panel in the flow has not been shown.
  let fresh = false;
  panel.hidden = true;
  // A list gives way to a low window once, when it opens or the window changes. Measured again
  // while it scrolls, it would lose its place.
  function position(measure) {
    if (inline || panel.hidden) return;
    const rtl = win.getComputedStyle(root).direction === 'rtl';
    if (measure) panel.style.removeProperty('--ui-picker-cap');
    const { x, y } = placeBeside(panel, reference.getBoundingClientRect(), {
      gap: 6,
      cap: measure ? '--ui-picker-cap' : '--_cap',
      rtl: rtl !== end,
    });
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    setOverlayOrigin(panel, anchor.getBoundingClientRect(), x, y);
  }
  function close(reason = 'dismiss') {
    if (!listeners) return;
    listeners.abort();
    listeners = undefined;
    followInput(panel);
    // The popover attribute and the placement stay until the next opening, so the panel keeps its
    // place and its look while the stylesheet fades it out.
    if (panel.hasAttribute('popover')) panel.hidePopover();
    else delete panel.dataset.placement;
    panel.hidden = true;
    anchor.setAttribute('aria-expanded', 'false');
    onClose?.(reason);
  }
  function needsFlow() {
    const height = panel.offsetHeight;
    if (!shrinks) return height + reference.offsetHeight + 32 > win.innerHeight;
    if (!anchor.matches('input')) return false;
    const { top, bottom } = reference.getBoundingClientRect();
    const room = Math.max(top, win.innerHeight - bottom) - 10;
    return height > room && room < 96;
  }
  function flow() {
    inline = true;
    if (panel.hasAttribute('popover')) {
      panel.hidePopover();
      panel.removeAttribute('popover');
    }
    panel.dataset.placement = 'inline';
  }
  function settle() {
    if (!inline && needsFlow()) flow();
    position(true);
  }
  /**
   * Both fit in the window, only not where the field is now: it moves up by what is missing. Where
   * nothing can move far enough, the panel opens in flow.
   */
  function makeRoom() {
    const covers = () => {
      const { top, bottom } = reference.getBoundingClientRect();
      const y = parseFloat(panel.style.top);
      return y < bottom && y + panel.offsetHeight > top;
    };
    if (inline || shrinks || !covers()) return;
    const { bottom } = reference.getBoundingClientRect();
    let missing = bottom + 10 + panel.offsetHeight - win.innerHeight;
    const before = scrollers.map((scroller) => scroller.scrollTop);
    for (const [index, scroller] of scrollers.entries()) {
      if (missing <= 0) break;
      scroller.scrollBy({ top: missing, behavior: 'instant' });
      missing -= scroller.scrollTop - before[index];
    }
    position();
    const { top } = reference.getBoundingClientRect();
    if (!covers() && scrollers.every((scroller) => top >= viewOf(scroller).top)) return;
    for (const [index, scroller] of scrollers.entries())
      scroller.scrollTo({ top: before[index], behavior: 'instant' });
    flow();
  }
  /**
   * Bring a part of a panel in the flow into view, by no more than that takes. From a part that is
   * too tall its beginning shows, or else `chosen`.
   */
  function reveal(part, chosen = part) {
    const margin = 8;
    const still =
      panel.hasAttribute('data-instant') ||
      win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A smooth scroll has not moved anything yet when the next box is measured.
    let moved = 0;
    for (const scroller of scrollers) {
      const view = viewOf(scroller);
      const [whole, cell] = [part, chosen].map((node) => node.getBoundingClientRect());
      const above = whole.top - moved - margin - view.top;
      const below = whole.bottom - moved + margin - view.bottom;
      const least = cell.bottom - moved + margin - view.bottom;
      const wanted = above < 0 ? above : Math.max(0, Math.min(above, below), least);
      const by = Math.max(
        -scroller.scrollTop,
        Math.min(wanted, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop),
      );
      if (Math.abs(by) < 1) continue;
      scroller.scrollBy({ top: by, behavior: still ? 'instant' : 'smooth' });
      moved += by;
    }
  }
  /** Whether the field has scrolled out of a box around it, or out of the window. */
  function outOfSight() {
    const box = reference.getBoundingClientRect();
    // The keyboard of a phone moves the page while someone searches in the panel.
    const typing = byFinger(root) && panel.querySelector('input:focus');
    return scrollers.some((scroller) => {
      if (typing && scroller === doc.scrollingElement) return false;
      const view = viewOf(scroller);
      return (
        box.bottom <= view.top ||
        box.top >= view.bottom ||
        box.right <= view.left ||
        box.left >= view.right
      );
    });
  }
  function open() {
    if (listeners) return settle();
    listeners = new AbortController();
    const { signal } = listeners;
    inline = false;
    fresh = true;
    scrollers = scrollersOf(reference);
    panel.hidden = false;
    followInput(panel);
    panel.dataset.placement = 'floating';
    if ('showPopover' in panel) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
    }
    panel.style.removeProperty('--ui-picker-cap');
    settle();
    makeRoom();
    // The field keeps the focus while its list is open.
    if (inline && shrinks) reveal(panel);
    anchor.setAttribute('aria-expanded', 'true');
    doc.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.composedPath().includes(root)) close('outside');
      },
      { capture: true, signal },
    );
    root.addEventListener(
      'focusout',
      (e) => {
        if (focusLeft(root, e)) close('blur');
      },
      { signal },
    );
    panel.addEventListener(
      'focusin',
      ({ target }) => {
        if (!inline) return;
        // Only for the keys: under a pointer that is pressing it, a button must not move.
        if (fresh) reveal(panel, target);
        else if (target.matches(':focus-visible')) reveal(target);
        fresh = false;
      },
      { signal },
    );
    closeOnEscape(root, () => close('escape'), signal);
    doc.addEventListener(
      'scroll',
      (e) => {
        if (inline || panel.contains(e.target)) return;
        // Focus must not stay in a panel that is gone.
        if (outOfSight()) close(panel.contains(focusedIn(panel)) ? 'escape' : 'away');
        else position();
      },
      { capture: true, passive: true, signal },
    );
    win.addEventListener('resize', () => position(true), { signal });
  }
  return {
    open,
    close,
    get isOpen() {
      return Boolean(listeners);
    },
  };
}
