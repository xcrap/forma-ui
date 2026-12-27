import type { Placement } from './overlay-origin.js';
import { followPlace, placeAround, placementOf } from './overlay-origin.js';
import { byPointer } from './by-key.js';
import { focusedIn } from './focus.js';
import { followWarmth, hideOnEscape, isWarm, noteHidden, noteShowing } from './tip-clock.js';

/** Center a hint on one side of its anchor, or on the opposite side where there is no room. */
export function placeHint(
  tip: HTMLElement,
  anchor: HTMLElement,
  side: string,
  options?: Placement,
) {
  placeAround(tip, anchor.getBoundingClientRect(), { align: 'center', side, ...options });
}

export function enhanceTooltip(root: HTMLElement) {
  const tip = root.querySelector<HTMLElement>('[role="tooltip"]')!;
  const anchor = root.querySelector<HTMLElement>('[aria-describedby]')!;
  if (!tip || !anchor) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const isOpen = () => tip.matches(':popover-open');
  // A key moves focus, and what a key asks for is there at once.
  const byKey = () => focusedIn(anchor) === anchor && anchor.matches(':focus-visible');

  function place() {
    if (!isOpen()) return;
    const { side, ...options } = placementOf(root, { side: 'top', gap: 6, align: 'center' });
    placeHint(tip, anchor, side!, options);
  }
  const follow = followPlace(root, place);
  function display(open: boolean) {
    if (open === isOpen()) return;
    if (open) tip.showPopover();
    else tip.hidePopover();
  }

  /** For anchors and browsers without interest events, such as an input or Safari. */
  function listen() {
    let hovered = false;
    let focused = false;
    let timer: number | undefined;
    const settle = (wait?: number) => {
      win.clearTimeout(timer);
      const open = hovered || focused;
      if (wait) timer = win.setTimeout(() => display(open), wait);
      else display(open);
    };
    const on: import('./events.js').Listen = (target, type, listener, options) =>
      target.addEventListener(type, listener as EventListener, { signal, ...options });
    on(root, 'pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      hovered = true;
      settle(isWarm() || isOpen() ? 0 : Number(root.dataset.openDelay ?? 400));
    });
    on(root, 'pointerleave', (event) => {
      if (event.pointerType === 'touch') return;
      hovered = false;
      settle(160);
    });
    on(anchor, 'focus', () => {
      // A dialog that a mouse closes gives the focus back, and nobody has asked for a hint.
      // Safari marks the button all the same when a text field had the focus before.
      focused = byKey() && !(byPointer() && anchor.localName === 'button');
      // A panel can focus its button while it opens, and no other popover may open until it has.
      settle(1);
    });
    on(anchor, 'blur', () => {
      focused = false;
      settle();
    });
    on(doc, 'keydown', (event) => event.key === 'Escape' && win.clearTimeout(timer));
    // Only Chrome closes a hint for a press beside it.
    on(doc, 'pointerdown', (event) => {
      if (!event.composedPath().includes(root)) display(false);
    });
    signal.addEventListener('abort', () => win.clearTimeout(timer));
    // The browser has its own answer for a finger that stays on a link.
    if (anchor.localName !== 'button') return;
    // A finger cannot rest on a button without holding it down, and that is not a press.
    let hold: number | undefined;
    let held = false;
    on(anchor, 'pointerdown', (event) => {
      // The last touch may have ended without a touchend, and this can be a second finger.
      win.clearTimeout(hold);
      held = false;
      if (event.pointerType !== 'touch') return;
      hold = win.setTimeout(() => {
        held = true;
        display(true);
      }, 500);
    });
    for (const type of ['pointerup', 'pointercancel'] as const)
      on(anchor, type, () => win.clearTimeout(hold));
    on(
      anchor,
      'touchend',
      (event) => {
        if (held) event.preventDefault();
        held = false;
      },
      { passive: false },
    );
    signal.addEventListener('abort', () => win.clearTimeout(hold));
  }

  const native = 'interestForElement' in win.HTMLButtonElement.prototype;
  if (!native || !anchor.matches('button[interestfor],a[href][interestfor]')) listen();
  signal.addEventListener('abort', followWarmth(root));
  hideOnEscape(tip, () => display(false), signal);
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
      follow(...(isOpen() ? [tip, anchor] : []));
    },
    { signal },
  );
  doc.addEventListener('scroll', place, { signal, capture: true, passive: true });
  win.addEventListener('resize', place, { signal });
  return () => {
    life.abort();
    follow();
    display(false);
    noteHidden(tip);
  };
}
