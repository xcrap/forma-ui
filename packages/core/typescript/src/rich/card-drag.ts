import { made } from '../enhance.js';
import { scrollStep } from './edge-scroll.js';
import { placesOf, rest, shiftOf, slide, type Places } from './flip.js';

interface CardOptions {
  signal: AbortSignal;
  timing: () => { duration: number; easing: string };
  drop: (position: { card: HTMLElement; lane: HTMLElement; before?: HTMLElement | null }) => void;
}
interface Pointer {
  card: HTMLElement;
  x: number;
  y: number;
  byTouch?: boolean;
}
interface Press extends Pointer {
  at: number;
  life: AbortController;
  timer?: number;
}
interface Drag extends Pointer {
  slot: HTMLDivElement;
  board: HTMLElement;
  left: number;
  top: number;
  height: number;
  grip?: { x: number; y: number };
  home?: { lane: HTMLElement; before: HTMLElement | null };
  held?: string;
  boardStyle?: string;
  lane?: HTMLElement;
  frame?: number;
  dirty?: boolean;
}
type Entry = [string, HTMLElement, HTMLElement?];

const holdTime = 350;
/** A finger that moves this far before the hold is over is scrolling. */
const slack = 8;
/** A mouse that moves this far with a card pressed is dragging it. */
const reach = 4;
/** How far outside the board a card still belongs to the lane beside it. */
const margin = 48;

/** What keeps the press for itself. A title that opens the card is still a place to hold it by. */
const fields =
  'input, select, textarea, button:not([data-card] > [data-part="title"]), [contenteditable]';

/**
 * Pick up a card with a mouse, a pen or a finger that rests on it. The card itself follows, on top
 * of everything, and an empty slot of its size takes its place among the others. They move aside
 * as the slot moves. `drop` gets the lane and the card that will follow, or nothing when the card
 * goes back.
 */
export function enableCardDrag(root: HTMLElement, { signal, timing, drop }: CardOptions) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  let press: Press | undefined;
  let drag: Drag | undefined;

  const listOf = (lane?: HTMLElement) => lane?.querySelector<HTMLElement>('[data-part="cards"]');
  const lanes = () => Array.from(root.querySelectorAll<HTMLElement>('[data-lane]')).filter(listOf);
  const cardsIn = (list: HTMLElement) =>
    Array.from(list.children).filter(
      (card): card is HTMLElement => card.matches('[data-card]') && card !== drag?.card,
    );
  /** Everything that can move aside, by name, with the lane that carries it. */
  const parts = () =>
    lanes().flatMap((lane): Entry[] => [
      ['lane ' + lane.dataset.lane, lane],
      ...cardsIn(listOf(lane)!).map((card): Entry => ['card ' + card.dataset.card, card, lane]),
    ]);

  // Reduced motion still cancels any slide that started before the preference changed.
  function beforeMove(): Places | undefined {
    const entries = parts();
    if (timing().duration) return placesOf(entries);
    for (const [, element] of entries) rest(element);
  }

  function lift() {
    const { card, x, y } = press!;
    // A card can still be on its way from the last move.
    const { left, top, width, height } = card.getBoundingClientRect();
    rest(card);
    const slot = made(doc.createElement('div'));
    slot.dataset.part = 'slot';
    slot.style.blockSize = height + 'px';
    slot.setAttribute('aria-hidden', 'true');
    const board = root.querySelector<HTMLElement>('[data-part="lanes"]') ?? root;
    drag = { card, slot, board, x, y, left, top, height, byTouch: press!.byTouch };
    drag.grip = { x: x - left, y: y - top };
    drag.home = { lane: card.closest<HTMLElement>('[data-lane]')!, before: nextCard(card) };
    drag.held = card.style.cssText;
    // The board only grows while a card is in the air, so nothing under the pointer runs away.
    drag.boardStyle = board.style.cssText;
    board.style.minBlockSize = board.offsetHeight + 'px';
    card.before(slot);
    card.setAttribute('data-dragging', '');
    card.setAttribute('data-lifted', '');
    Object.assign(card.style, {
      left: left + 'px',
      top: top + 'px',
      inlineSize: width + 'px',
      blockSize: height + 'px',
      transformOrigin: drag.grip.x + 'px ' + drag.grip.y + 'px',
    });
    if (card.showPopover) {
      card.popover = 'manual';
      card.showPopover();
    }
    // Where the top layer is missing, a box around the board can still move a fixed element.
    card.style.scale = '1';
    const placed = card.getBoundingClientRect();
    card.style.scale = '';
    drag.left -= placed.left - left;
    drag.top -= placed.top - top;
    drag.lane = drag.home.lane;
    drag.lane.setAttribute('data-drop-target', '');
    follow();
    drag.frame = win.requestAnimationFrame(scroll);
  }

  const nextCard = (card: HTMLElement) => {
    let next = card.nextElementSibling;
    while (next && !next.matches('[data-card]')) next = next.nextElementSibling;
    return next as HTMLElement | null;
  };

  /** The lane under the pointer, or the nearest one when it is just outside the board. */
  function laneAt(x: number, y: number) {
    let best;
    let least = margin;
    for (const lane of lanes()) {
      const { left, top, right, bottom } = lane.getBoundingClientRect();
      const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
      if (away < least) [best, least] = [lane, away];
      if (!away) break;
    }
    return best;
  }

  /**
   * The place whose top is nearest to the top of the held card. The slot is left out of the sum, so
   * the answer does not depend on where it already is and never flickers between two places.
   */
  function placeIn(lane: HTMLElement) {
    const list = listOf(lane)!;
    const style = win.getComputedStyle(list);
    const gap = parseFloat(style.rowGap) || 0;
    const held = drag!.y - drag!.grip!.y;
    let top =
      list.getBoundingClientRect().top -
      shiftOf(lane).y -
      list.scrollTop +
      (parseFloat(style.paddingBlockStart) || 0);
    let best = Infinity;
    let before = null;
    for (const card of [...cardsIn(list), null]) {
      const away = Math.abs(held - top);
      if (away < best) [best, before] = [away, card];
      if (card) top += card.offsetHeight + gap;
    }
    return before;
  }

  function follow(measured?: { lane: HTMLElement | undefined }) {
    drag!.dirty = false;
    const { card, x, y, grip, left, top, slot } = drag!;
    card.style.translate = x - grip!.x - left + 'px ' + (y - grip!.y - top) + 'px';
    // A measurement outside every lane is valid too.
    const lane = measured ? measured.lane : laneAt(x, y);
    if (lane !== drag!.lane) {
      drag!.lane?.removeAttribute('data-drop-target');
      lane?.setAttribute('data-drop-target', '');
      drag!.lane = lane;
    }
    // Away from every lane the card belongs where it came from, and it still stands there. The one
    // that came after it can have left since.
    const before = lane ? placeIn(lane) : nextCard(card);
    const list = lane ? listOf(lane)! : card.parentElement!;
    if (slot.parentElement === list && nextOther(slot) === before) return;
    const places = beforeMove();
    list.insertBefore(slot, before ?? null);
    if (places) slide(parts(), places, timing());
  }
  const nextOther = (element: HTMLElement) => {
    const next = nextCard(element);
    return next === drag!.card ? nextCard(next) : next;
  };

  function scroll() {
    if (!drag) return;
    // The finger's events go to the card, so they are lost once that has left the page.
    if (!drag.card.isConnected) {
      forget();
      return finish();
    }
    const lane = drag.dirty ? laneAt(drag.x, drag.y) : drag.lane;
    const step = scrollStep(listOf(lane) ?? root, drag.x, drag.y);
    if (step) step.box.scrollBy({ top: step.down, left: step.over, behavior: 'instant' });
    // Pointer, touch and scroll events can all arrive before a single paint.
    if (step) follow();
    else if (drag.dirty) follow({ lane });
    drag.frame = win.requestAnimationFrame(scroll);
  }

  /** Put everything back as it was before the card was picked up. */
  function finish() {
    win.cancelAnimationFrame(drag!.frame!);
    const { card, slot, board, held, boardStyle, lane } = drag!;
    slot.remove();
    board.style.cssText = boardStyle!;
    if (card.matches(':is(:popover-open)')) card.hidePopover();
    card.removeAttribute('popover');
    card.style.cssText = held!;
    if (!held) card.removeAttribute('style');
    card.removeAttribute('data-dragging');
    card.removeAttribute('data-lifted');
    lane?.removeAttribute('data-drop-target');
    drag = undefined;
  }

  function release(cancelled?: boolean) {
    if (!drag) return;
    if (!drag.card.isConnected) return finish();
    // A quick drag can finish before the next animation frame, and the page can have taken the lane
    // away under a pointer that rests.
    if (!cancelled) follow();
    const { card, lane, home } = drag;
    const before = lane && placeIn(lane);
    const places = beforeMove();
    let from;
    let height;
    if (places) {
      const looks = win.getComputedStyle(card);
      from = { scale: looks.scale, boxShadow: looks.boxShadow };
      places.set('card ' + card.dataset.card, painted(Number(looks.scale)));
      height = drag.board.offsetHeight;
    }
    finish();
    const stays = cancelled || !lane || (lane === home!.lane && before === home!.before);
    if (!stays) drop({ card, lane, before });
    if (places) settle(card.dataset.card!, places, from!, height!);
  }

  /** Where the held card is. It grew around the pointer, and shrinks back around its middle. */
  function painted(scale: number) {
    const { card, x, y, grip, height } = drag!;
    return {
      left: x - grip!.x + (grip!.x - card.offsetWidth / 2) * (1 - scale),
      top: y - grip!.y + (grip!.y - height / 2) * (1 - scale),
    };
  }

  /** The card lands, and the board takes the height it needs, once the page has had its say. */
  function settle(name: string, places: Places, from: Keyframe, height: number) {
    win.requestAnimationFrame(() => {
      if (drag) return;
      const { duration, easing } = timing();
      const board = root.querySelector<HTMLElement>('[data-part="lanes"]') ?? root;
      slide(parts(), places, { duration, easing });
      const card = Array.from(root.querySelectorAll<HTMLElement>('[data-card]')).find(
        (item) => item.dataset.card === name,
      );
      if (!card || !duration) return;
      card.setAttribute('data-settling', '');
      card
        .animate([from, {}], { duration, easing })
        .finished.catch(() => {})
        .then(() => card.removeAttribute('data-settling'));
      const now = board.offsetHeight;
      if (Math.abs(now - height) > 1)
        board.animate([{ blockSize: height + 'px' }, { blockSize: now + 'px' }], {
          duration,
          easing,
        });
    });
  }

  function forget() {
    if (!press) return;
    win.clearTimeout(press.timer);
    if (press.byTouch) press.card.draggable = true;
    press.life.abort();
    press = undefined;
  }

  function cancel() {
    forget();
    release(true);
  }

  function start(event: PointerEvent | TouchEvent, x: number, y: number, byTouch?: boolean) {
    const card = (event.target as HTMLElement).closest?.<HTMLElement>('[data-card]');
    if (!card?.draggable || (event.target as HTMLElement).closest<HTMLElement>(fields))
      return false;
    press = { card, x, y, byTouch, at: event.timeStamp, life: new AbortController() };
    return true;
  }

  root.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch' || event.button !== 0 || event.ctrlKey || drag) return;
      forget();
      if (!start(event, event.clientX, event.clientY)) return;
      const { card, life } = press!;
      const options = { signal: life.signal };
      const mine = (e: PointerEvent) => e.pointerId === event.pointerId;
      doc.addEventListener(
        'pointermove',
        (e) => {
          if (!mine(e)) return;
          // Code can take the card away between two moves.
          if (!card.isConnected) {
            forget();
            if (drag) finish();
            return;
          }
          // The button went up somewhere else.
          if (!e.buttons) return cancel();
          if (!drag) {
            if (Math.hypot(e.clientX - press!.x, e.clientY - press!.y) < reach) return;
            card.setPointerCapture(e.pointerId);
            lift();
          }
          Object.assign(drag!, { x: e.clientX, y: e.clientY, dirty: true });
        },
        options,
      );
      doc.addEventListener(
        'pointerup',
        (e) => {
          if (!mine(e)) return;
          if (drag) ignoreClick();
          forget();
          release();
        },
        options,
      );
      doc.addEventListener('pointercancel', (e) => mine(e) && cancel(), options);
      card.addEventListener('lostpointercapture', (e) => mine(e) && drag && cancel(), options);
    },
    { signal },
  );
  /** The end of a drag is not a click on the link or the summary the card was held by. */
  function ignoreClick() {
    const life = new AbortController();
    doc.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true, signal: life.signal },
    );
    win.setTimeout(() => life.abort());
  }
  // Safari selects the text a card passes over.
  doc.addEventListener('selectstart', (event) => press && event.preventDefault(), { signal });
  // The browser's own drag would take a picture of the card and leave the card where it was.
  root.addEventListener(
    'dragstart',
    (event) => {
      if ((event.target as HTMLElement).closest?.<HTMLElement>('[data-card]'))
        event.preventDefault();
    },
    { signal },
  );

  // Browsers disagree on whether a finger can start a native drag. Here a finger that rests on
  // a card picks it up, and one that moves right away scrolls the page as usual.
  root.addEventListener(
    'touchstart',
    (event) => {
      if (drag) return cancel();
      forget();
      if (event.touches.length > 1 || (event.target as HTMLElement).closest?.('a')) return;
      const { clientX, clientY } = event.touches[0];
      if (!start(event, clientX, clientY, true)) return;
      press!.card.draggable = false;
      press!.timer = win.setTimeout(lift, holdTime);
    },
    { signal, passive: true },
  );
  root.addEventListener(
    'touchmove',
    (event) => {
      if (!press?.byTouch) return;
      const { clientX: x, clientY: y } = event.touches[0];
      if (!drag) {
        if (Math.hypot(x - press.x, y - press.y) > slack) forget();
        return;
      }
      // On a busy page the hold can end before a move that came first is heard. That was a scroll,
      // and one that the browser has begun cannot be stopped.
      const early = event.timeStamp - press.at < holdTime;
      if (!event.cancelable || (early && Math.hypot(x - press.x, y - press.y) > slack))
        return cancel();
      event.preventDefault();
      Object.assign(drag, { x, y, dirty: true });
    },
    { signal, passive: false },
  );
  root.addEventListener(
    'touchend',
    (event) => {
      // The card was held, not tapped.
      if (drag?.byTouch && event.cancelable) event.preventDefault();
      if (press?.byTouch) forget();
      if (drag?.byTouch) release();
    },
    { signal },
  );
  root.addEventListener('touchcancel', cancel, { signal });
  root.addEventListener('contextmenu', (event) => press?.byTouch && event.preventDefault(), {
    signal,
  });

  // Escape belongs to the card in the air and not to a dialog around the board.
  win.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !drag) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const { card } = drag;
      ignoreRelease();
      cancel();
      // It is not put down slowly either.
      for (const move of card.getAnimations()) if ('transitionProperty' in move) move.finish();
    },
    { signal, capture: true },
  );
  /** The button is still down. Letting go of it later should not click what is under it. */
  function ignoreRelease() {
    if (!press || press.byTouch) return;
    doc.addEventListener('pointerup', ignoreClick, { capture: true, once: true, signal });
  }
  win.addEventListener('blur', () => drag && cancel(), { signal });
  doc.addEventListener(
    'scroll',
    () => {
      if (drag) drag.dirty = true;
    },
    { signal, capture: true, passive: true },
  );
  signal.addEventListener('abort', () => {
    forget();
    if (drag) finish();
  });

  return {
    /** Run a change and slide what it moves. */
    animate(change: () => boolean) {
      const places = beforeMove();
      const changed = change();
      if (changed && places)
        win.requestAnimationFrame(() => {
          if (!drag) slide(parts(), places, timing());
        });
      return changed;
    },
  };
}
