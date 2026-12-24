import { placeAround, placementOf } from './overlay-origin.js';
import { focusedIn } from './overlay-state.js';
import { followWarmth, isWarm, noteHidden, noteShowing } from './tip-clock.js';

/** Center a hint on one side of its anchor, or on the opposite side where there is no room. */
export function placeHint(tip, anchor, side, options) {
  placeAround(tip, anchor.getBoundingClientRect(), { align: 'center', side, ...options });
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

  const { openDelay } = root.dataset;
  if (openDelay) root.style.setProperty('--_wait', openDelay + 'ms');

  function place() {
    if (!isOpen()) return;
    const { side, ...options } = placementOf(root, { side: 'top', gap: 6, align: 'center' });
    placeHint(tip, anchor, side, options);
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
        settle(isWarm() || isOpen() ? 0 : Number(openDelay ?? 400));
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
