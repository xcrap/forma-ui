import { byKey, byPointer } from '../by-key.js';
import type { OpenReason } from '../events.js';
import { composing } from '../composing.js';
import { followPlace, placeAround, placementOf } from '../overlay-origin.js';
import { because, noteOutside, trackOpen } from '../overlay-state.js';

// One card is open at a time. Moving from its link to the next one skips the wait.
let closeCurrent: ((atOnce?: boolean) => void) | undefined;
let closedAt = -Infinity;

/**
 * Previews a link on hover and on keyboard focus. A tap or a click just follows the link. With
 * `data-tap="open"` the first tap shows the card and the next one follows the link. A button then
 * shows its card with any press, and the next tap or click puts it away.
 */
export function enhanceHoverCard(root: HTMLElement) {
  const card = root.querySelector<HTMLElement>('[data-part="surface"]')!;
  if (!card) return () => {};
  // Looked up when it is needed, because a link can arrive late or be replaced.
  const findLink = () =>
    Array.from(
      root.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>('a[href], button'),
    ).find((node) => !card.contains(node));
  // Formatted markup has spaces around the number of a source, which belongs to the word before it.
  const mark = root.querySelector(':scope > [data-part="source"]');
  for (const node of mark ? [...root.childNodes, ...mark.childNodes] : [])
    if (node.nodeType === 3) (node as Text).data = (node as Text).data.trim();
  const doc = root.ownerDocument;
  const tree = root.getRootNode() as Document | ShadowRoot;
  const win = doc.defaultView!;
  const isOpen = () => card.matches(':popover-open');
  const life = new AbortController();
  const { signal } = life;
  const report = trackOpen(root, { isOpen, show, hide, signal });
  let whileOpen: AbortController | undefined;
  let timer: number | undefined;
  let line = 0;
  let restoring = false;
  // What a tap has opened stays until the next one, because no finger rests on a link.
  let isTapped = false;
  // How it was when the press began. The browser can close the card before the click.
  let press = { isFinger: false, wasOpen: false, wasTapped: false };
  let opener: Event | undefined;

  function place() {
    // A wrapped link: start at the line under the pointer, but above or below all of its lines.
    const link = findLink();
    if (!link) return hide();
    const whole = link.getBoundingClientRect();
    const rect = link.getClientRects()[line] ?? whole;
    const wanted = placementOf(root, { side: 'bottom', gap: 6, align: 'start' });
    placeAround(card, rect, { ...wanted, lines: whole, edge: 4, cap: 'max-height' });
  }
  const follow = followPlace(root, place);
  function settle() {
    if (isOpen() || !whileOpen) return;
    isTapped = false;
    whileOpen.abort();
    whileOpen = undefined;
    closedAt = performance.now();
    if (closeCurrent === hide) closeCurrent = undefined;
    report();
  }
  function hideFor(reason: OpenReason) {
    if (isOpen()) because(root, false, reason);
    hide();
  }
  function hide(atOnce?: boolean) {
    clearTimeout(timer);
    if (isOpen()) {
      card.toggleAttribute('data-instant', atOnce === true || byKey());
      card.hidePopover();
    }
    settle();
  }
  function show(atOnce?: boolean) {
    const link = findLink();
    if (isOpen() || !link || !root.isConnected) return;
    // The next card takes the place of the last one. Half of each could not be read.
    card.toggleAttribute('data-instant', Boolean(closeCurrent || atOnce));
    closeCurrent?.(true);
    closeCurrent = hide;
    card.showPopover();
    place();
    whileOpen = new AbortController();
    const options = { signal: whileOpen.signal };
    follow(card, link);
    // Once its link has left, the card would hang at the edge of the window. At first the link can
    // still be on its way in, when focus makes the page scroll smoothly.
    let arrived = false;
    const seen = new IntersectionObserver((entries) => {
      const inView = entries.at(-1)!.isIntersecting;
      if (arrived && !inView) hideFor('away');
      arrived ||= inView;
    });
    seen.observe(link);
    options.signal.addEventListener('abort', () => {
      follow();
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
    doc.addEventListener(
      'pointerup',
      (event) => {
        if (isTapped && !event.composedPath().includes(root)) hideFor('outside');
      },
      { ...options, capture: true },
    );
    report();
  }
  function openSoon(atOnce?: boolean) {
    clearTimeout(timer);
    if (isOpen()) return;
    const warm = closeCurrent || performance.now() - closedAt < 300;
    timer = setTimeout(
      () => {
        because(root, true, 'hover');
        show(atOnce);
      },
      warm ? 60 : Number(root.dataset.openDelay ?? 400),
    );
  }
  // The delay is long enough for a pointer to cross the gap between the link and its card.
  function closeSoon() {
    clearTimeout(timer);
    if (isTapped && !byKey()) return;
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
      if (card.contains(event.target as Node)) clearTimeout(timer);
      else if (!root.contains(event.relatedTarget as Node)) {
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
      if (!root.contains(event.relatedTarget as Node)) closeSoon();
    },
    { signal },
  );
  root.addEventListener(
    'focusin',
    () => {
      if (restoring || !tree.activeElement?.matches(':focus-visible')) return;
      if (card.contains(tree.activeElement)) return clearTimeout(timer);
      line = 0;
      // It came with a key.
      openSoon(true);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (!root.contains(event.relatedTarget as Node)) closeSoon();
    },
    { signal },
  );
  root.addEventListener(
    'pointerdown',
    ({ pointerType, target }) => {
      press = { isFinger: pointerType === 'touch', wasOpen: isOpen(), wasTapped: isTapped };
      if (isTapped && !card.contains(target as Node)) because(root, false, 'trigger');
    },
    { signal, capture: true },
  );
  // On its way down, so a router on the link sees that this click goes nowhere.
  root.addEventListener(
    'click',
    (event) => {
      const link = findLink();
      if (root.dataset.tap !== 'open' || !link?.contains(event.target as Node)) return;
      const { isFinger, wasOpen, wasTapped } = press;
      if (link.matches('button') ? byPointer() && wasTapped : !byPointer() || !isFinger || wasOpen)
        return;
      if (!link.matches('button')) event.preventDefault();
      opener = event;
      clearTimeout(timer);
      settle();
      if (!isOpen()) because(root, true, 'trigger');
      show(byKey() || wasOpen);
      isTapped = byPointer();
    },
    { signal, capture: true },
  );
  root.addEventListener(
    'click',
    (event) => {
      if (event !== opener && findLink()?.contains(event.target as Node)) hideFor('trigger');
    },
    { signal },
  );
  card.addEventListener('beforetoggle', (event) => isTapped && noteOutside(root, event), {
    signal,
  });
  card.addEventListener('toggle', settle, { signal });
  return () => {
    hide();
    life.abort();
  };
}
