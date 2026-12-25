import { composing } from '../composing.js';
import { placeAround, placementOf } from '../overlay-origin.js';
import { because, trackOpen } from '../overlay-state.js';

// One card is open at a time. Moving from its link to the next one skips the wait.
let closeCurrent;
let closedAt = -Infinity;

/** Previews a link on hover and on keyboard focus. A tap or a click just follows the link. */
export function enhanceHoverCard(root) {
  const card = root.querySelector('[data-part="surface"]');
  if (!card) return () => {};
  // Looked up when it is needed, because a link can arrive late or be replaced.
  const findLink = () =>
    Array.from(root.querySelectorAll('a[href], button')).find((node) => !card.contains(node));
  const doc = root.ownerDocument;
  const tree = root.getRootNode();
  const win = doc.defaultView;
  const isOpen = () => card.matches(':popover-open');
  const life = new AbortController();
  const { signal } = life;
  const report = trackOpen(root, { isOpen, show, hide, signal });
  let whileOpen;
  let timer;
  let line = 0;
  let restoring = false;

  function place() {
    // A wrapped link: start at the line under the pointer, but above or below all of its lines.
    const link = findLink();
    if (!link) return hide();
    const whole = link.getBoundingClientRect();
    const rect = link.getClientRects()[line] ?? whole;
    const wanted = placementOf(root, { side: 'bottom', gap: 6, align: 'start' });
    placeAround(card, rect, { ...wanted, lines: whole, edge: 4, cap: 'max-height' });
  }
  function settle() {
    if (isOpen() || !whileOpen) return;
    whileOpen.abort();
    whileOpen = undefined;
    closedAt = performance.now();
    if (closeCurrent === hide) closeCurrent = undefined;
    report();
  }
  function hideFor(reason) {
    if (isOpen()) because(root, false, reason);
    hide();
  }
  function hide(atOnce) {
    clearTimeout(timer);
    if (isOpen()) {
      card.toggleAttribute('data-instant', atOnce === true);
      card.hidePopover();
    }
    settle();
  }
  function show() {
    const link = findLink();
    if (isOpen() || !link || !root.isConnected) return;
    // The next card takes the place of the last one. Half of each could not be read.
    card.toggleAttribute('data-instant', Boolean(closeCurrent));
    closeCurrent?.(true);
    closeCurrent = hide;
    card.showPopover();
    place();
    whileOpen = new AbortController();
    const options = { signal: whileOpen.signal };
    const resized = new ResizeObserver(place);
    resized.observe(card);
    // Once its link has left, the card would hang at the edge of the window. At first the link can
    // still be on its way in, when focus makes the page scroll smoothly.
    let arrived = false;
    const seen = new IntersectionObserver((entries) => {
      const inView = entries.at(-1).isIntersecting;
      if (arrived && !inView) hideFor('away');
      arrived ||= inView;
    });
    seen.observe(link);
    options.signal.addEventListener('abort', () => {
      resized.disconnect();
      seen.disconnect();
    });
    win.addEventListener('resize', place, options);
    // Scrolling inside a shadow root is not heard outside it.
    for (const scroller of new Set([doc, tree]))
      scroller.addEventListener('scroll', place, { ...options, capture: true, passive: true });
    doc.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || composing(event)) return;
        // Handled here, so a dialog around the link stays open.
        event.preventDefault();
        if (card.contains(tree.activeElement)) {
          restoring = true;
          findLink()?.focus();
          restoring = false;
        }
        hideFor('escape');
      },
      { ...options, capture: true },
    );
    report();
  }
  function openSoon() {
    clearTimeout(timer);
    if (isOpen()) return;
    const warm = closeCurrent || performance.now() - closedAt < 300;
    timer = setTimeout(
      () => {
        because(root, true, 'hover');
        show();
      },
      warm ? 60 : Number(root.dataset.openDelay ?? 400),
    );
  }
  // The delay is long enough for a pointer to cross the gap between the link and its card.
  function closeSoon() {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        const focused = findLink()?.matches(':focus-visible') || card.contains(tree.activeElement);
        if (!focused && !root.matches(':hover')) hideFor('hover');
      },
      Number(root.dataset.closeDelay ?? 200),
    );
  }

  root.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch') return;
      if (card.contains(event.target)) clearTimeout(timer);
      else if (!root.contains(event.relatedTarget)) {
        const lines = Array.from(findLink()?.getClientRects() ?? []);
        const hit = lines.findIndex(
          ({ top, bottom }) => event.clientY >= top && event.clientY <= bottom,
        );
        if (!isOpen()) line = Math.max(0, hit);
        openSoon();
      }
    },
    { signal },
  );
  root.addEventListener(
    'pointerout',
    (event) => {
      if (!root.contains(event.relatedTarget)) closeSoon();
    },
    { signal },
  );
  root.addEventListener(
    'focusin',
    () => {
      if (restoring || !tree.activeElement?.matches(':focus-visible')) return;
      if (card.contains(tree.activeElement)) return clearTimeout(timer);
      line = 0;
      openSoon();
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (!root.contains(event.relatedTarget)) closeSoon();
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      if (findLink()?.contains(event.target)) hideFor('trigger');
    },
    { signal },
  );
  card.addEventListener('toggle', settle, { signal });
  return () => {
    hide();
    life.abort();
  };
}
