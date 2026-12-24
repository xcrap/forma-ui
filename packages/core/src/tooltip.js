import { setOverlayOrigin } from './overlay-origin.js';
import { focusedIn } from './overlay-state.js';
import { followWarmth, isWarm, noteHidden, noteShowing } from './tip-clock.js';

const EDGE = 4;
const GAP = 6;

/**
 * Center a hint on one side of its anchor, or on the opposite side where there is no room.
 * `side` is top, bottom, left or right.
 */
export function placeHint(tip, anchor, side) {
  const { clientWidth, clientHeight } = tip.ownerDocument.documentElement;
  // Layout sizes, because the entrance scales the painted box.
  const { offsetWidth: width, offsetHeight: height } = tip;
  const box = anchor.getBoundingClientRect();
  let left = box.left + (box.width - width) / 2;
  let top;
  if (side === 'left' || side === 'right') {
    const before = box.left - width - GAP;
    const after = box.right + GAP;
    left = side === 'left' ? before : after;
    top = box.top + (box.height - height) / 2;
    if (left < EDGE) left = after;
    else if (left + width > clientWidth - EDGE) left = before;
  } else {
    const above = box.top - height - GAP;
    const below = box.bottom + GAP;
    top = side === 'bottom' ? below : above;
    if (top < EDGE) top = below;
    else if (top + height > clientHeight - EDGE) top = above;
  }
  left = Math.max(EDGE, Math.min(left, clientWidth - width - EDGE));
  top = Math.max(EDGE, Math.min(top, clientHeight - height - EDGE));
  // Whole pixels keep small text sharp.
  tip.style.left = Math.round(left) + 'px';
  tip.style.top = Math.round(top) + 'px';
  setOverlayOrigin(tip, box, left, top);
}

export function enhanceTooltip(root) {
  const tip = root.querySelector('[role="tooltip"]');
  const anchor = root.querySelector('[aria-describedby]');
  if (!tip || !anchor) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const native = typeof tip.showPopover === 'function';
  const isOpen = () => (native ? tip.matches(':popover-open') : tip.hasAttribute('data-open'));
  // A key moves focus, and what a key asks for is there at once.
  const byKey = () => focusedIn(anchor) === anchor && anchor.matches(':focus-visible');

  function place() {
    if (isOpen()) placeHint(tip, anchor, root.dataset.position || 'top');
  }
  function display(open) {
    if (open === isOpen()) return;
    if (native) {
      if (open) tip.showPopover();
      else tip.hidePopover();
      return;
    }
    if (open) noteShowing(tip, byKey());
    else noteHidden(tip);
    tip.toggleAttribute('data-open', open);
    place();
  }

  /** For anchors that the browser has no interest events for, such as an input. */
  function localFallback() {
    let hovered = false;
    let focused = false;
    let timer;
    const settle = (wait) => {
      win.clearTimeout(timer);
      const open = hovered || focused;
      if (wait) timer = win.setTimeout(() => display(open), wait);
      else display(open);
    };
    root.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return;
        hovered = true;
        settle(isWarm() || isOpen() ? 0 : 400);
      },
      { signal },
    );
    root.addEventListener(
      'pointerleave',
      () => {
        hovered = false;
        settle(160);
      },
      { signal },
    );
    anchor.addEventListener(
      'focus',
      () => {
        focused = true;
        settle();
      },
      { signal },
    );
    anchor.addEventListener(
      'blur',
      () => {
        focused = false;
        settle();
      },
      { signal },
    );
    doc.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        win.clearTimeout(timer);
        display(false);
      },
      { signal },
    );
    signal.addEventListener('abort', () => win.clearTimeout(timer));
  }

  if (!native || !anchor.matches('button[interestfor],a[href][interestfor]')) localFallback();
  else if (!('interestForElement' in win.HTMLButtonElement.prototype)) {
    import('./rich/interest-polyfill.js')
      .then(() => {
        if (!signal.aborted && focusedIn(anchor) === anchor) display(true);
      })
      .catch(() => {
        if (!signal.aborted) localFallback();
      });
  }
  signal.addEventListener('abort', followWarmth(root));
  // Before the first frame, or the entrance would start from the wrong style.
  tip.addEventListener(
    'beforetoggle',
    (event) => {
      if (event.newState !== 'open') return noteHidden(tip);
      noteShowing(tip, byKey());
      // `toggle` can come after the first frame, which a hint without an entrance would show.
      win.requestAnimationFrame(place);
    },
    { signal },
  );
  tip.addEventListener(
    'toggle',
    () => {
      if (anchor.hasAttribute('popovertarget'))
        anchor.setAttribute('aria-expanded', String(isOpen()));
      place();
    },
    { signal },
  );
  if (anchor.hasAttribute('popovertarget')) {
    doc.addEventListener(
      'pointerdown',
      (event) => {
        if (!event.composedPath().includes(root)) display(false);
      },
      { signal },
    );
    doc.addEventListener('keydown', (event) => event.key === 'Escape' && display(false), {
      signal,
    });
  }
  doc.addEventListener('scroll', place, { signal, capture: true, passive: true });
  win.addEventListener('resize', place, { signal });
  return () => {
    life.abort();
    display(false);
    noteHidden(tip);
  };
}
