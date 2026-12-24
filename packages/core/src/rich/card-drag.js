import { made } from '../enhance.js';
import { placesOf, rest, shiftOf, slide } from './flip.js';

const holdTime = 350;
/** A finger that moves this far before the hold is over is scrolling. */
const slack = 8;
/** A mouse that moves this far with a card pressed is dragging it. */
const reach = 4;
/** How close to an edge a held card starts to scroll what is behind it. */
const edge = 56;
/** How far outside the board a card still belongs to the lane beside it. */
const margin = 48;

/** What keeps the press for itself. A title that opens the card is still a place to hold it by. */
const fields =
  'input, select, textarea, button:not([data-card] > [data-part="title"]), [contenteditable]';

/** What scrolls under a point, from the inside out, and how far this frame should take it. */
function scrollStep(from, x, y) {
  const { defaultView: win, scrollingElement } = from.ownerDocument;
  // Slow at first and faster towards the edge, so a card can be placed near it.
  const pull = (at, start, end) => {
    const depth = Math.max(0, start + edge - at) - Math.max(0, at - end + edge);
    return -Math.sign(depth) * Math.ceil(Math.min(1, Math.abs(depth) / edge) ** 2 * 18);
  };
  for (let box = from; box; box = box === scrollingElement ? null : (box.parentElement ?? null)) {
    const page = box === scrollingElement;
    const { overflowX, overflowY } = win.getComputedStyle(box);
    const { left, top, right, bottom } = page
      ? { left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight }
      : box.getBoundingClientRect();
    const scrolls = (overflow, room) => room > 1 && (page || /auto|scroll/.test(overflow));
    const down = scrolls(overflowY, box.scrollHeight - box.clientHeight) ? pull(y, top, bottom) : 0;
    const over = scrolls(overflowX, box.scrollWidth - box.clientWidth) ? pull(x, left, right) : 0;
    if (down || over) return { box, down, over };
  }
}

/**
 * Pick up a card with a mouse, a pen or a finger that rests on it. The card itself follows, on top
 * of everything, and an empty slot of its size takes its place among the others. They move aside
 * as the slot moves. `drop` gets the lane and the card that will follow, or nothing when the card
 * goes back.
 */
export function enableCardDrag(root, { signal, timing, drop }) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let press;
  let drag;

  const listOf = (lane) => lane?.querySelector('[data-part="cards"]');
  const lanes = () => Array.from(root.querySelectorAll('[data-lane]')).filter(listOf);
  const cardsIn = (list) =>
    Array.from(list.children).filter((card) => card.matches('[data-card]') && card !== drag?.card);
  /** Everything that can move aside, by name, with the lane that carries it. */
  const parts = () =>
    lanes().flatMap((lane) => [
      ['lane ' + lane.dataset.lane, lane],
      ...cardsIn(listOf(lane)).map((card) => ['card ' + card.dataset.card, card, lane]),
    ]);

  function lift() {
    const { card, x, y } = press;
    // A card can still be on its way from the last move.
    const { left, top, width, height } = card.getBoundingClientRect();
    rest(card);
    const slot = made(doc.createElement('div'));
    slot.dataset.part = 'slot';
    slot.style.blockSize = height + 'px';
    slot.setAttribute('aria-hidden', 'true');
    const board = root.querySelector('[data-part="lanes"]') ?? root;
    drag = { card, slot, board, x, y, left, top, height, byTouch: press.byTouch };
    drag.grip = { x: x - left, y: y - top };
    drag.home = { lane: card.closest('[data-lane]'), before: nextCard(card) };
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
    win.requestAnimationFrame(scroll);
  }

  const nextCard = (card) => {
    let next = card.nextElementSibling;
    while (next && !next.matches('[data-card]')) next = next.nextElementSibling;
    return next;
  };

  /** The lane under the pointer, or the nearest one when it is just outside the board. */
  function laneAt(x, y) {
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
  function placeIn(lane) {
    const list = listOf(lane);
    const style = win.getComputedStyle(list);
    const gap = parseFloat(style.rowGap) || 0;
    const held = drag.y - drag.grip.y;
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

  function follow() {
    const { card, x, y, grip, left, top, slot, home } = drag;
    card.style.translate = x - grip.x - left + 'px ' + (y - grip.y - top) + 'px';
    const lane = laneAt(x, y);
    if (lane !== drag.lane) {
      drag.lane?.removeAttribute('data-drop-target');
      lane?.setAttribute('data-drop-target', '');
      drag.lane = lane;
    }
    // Away from every lane the card belongs where it came from.
    const before = lane ? placeIn(lane) : home.before;
    const list = listOf(lane ?? home.lane);
    if (slot.parentElement === list && nextOther(slot) === before) return;
    const places = placesOf(parts());
    list.insertBefore(slot, before ?? null);
    slide(parts(), places, timing());
  }
  const nextOther = (element) => {
    const next = nextCard(element);
    return next === drag.card ? nextCard(next) : next;
  };

  function scroll() {
    if (!drag) return;
    // The finger's events go to the card, so they are lost once that has left the page.
    if (!drag.card.isConnected) {
      forget();
      return finish();
    }
    const step = scrollStep(listOf(drag.lane) ?? root, drag.x, drag.y);
    if (step) {
      step.box.scrollBy({ top: step.down, left: step.over, behavior: 'instant' });
      follow();
    }
    win.requestAnimationFrame(scroll);
  }

  /** Put everything back as it was before the card was picked up. */
  function finish() {
    const { card, slot, board, held, boardStyle, lane } = drag;
    slot.remove();
    board.style.cssText = boardStyle;
    if (card.matches(':is(:popover-open)')) card.hidePopover();
    card.removeAttribute('popover');
    card.style.cssText = held;
    if (!held) card.removeAttribute('style');
    card.removeAttribute('data-dragging');
    card.removeAttribute('data-lifted');
    lane?.removeAttribute('data-drop-target');
    drag = undefined;
  }

  function release(cancelled) {
    if (!drag) return;
    const { card, lane, home } = drag;
    const before = lane && placeIn(lane);
    const places = placesOf(parts());
    const looks = win.getComputedStyle(card);
    const from = { scale: looks.scale, boxShadow: looks.boxShadow };
    places.set('card ' + card.dataset.card, painted(Number(looks.scale)));
    const height = drag.board.offsetHeight;
    finish();
    const stays = cancelled || !lane || (lane === home.lane && before === home.before);
    if (!stays) drop({ card, lane, before });
    settle(card.dataset.card, places, from, height);
  }

  /** Where the held card is. It grew around the pointer, and shrinks back around its middle. */
  function painted(scale) {
    const { card, x, y, grip, height } = drag;
    return {
      left: x - grip.x + (grip.x - card.offsetWidth / 2) * (1 - scale),
      top: y - grip.y + (grip.y - height / 2) * (1 - scale),
    };
  }

  /** The card lands, and the board takes the height it needs, once the page has had its say. */
  function settle(name, places, from, height) {
    win.requestAnimationFrame(() => {
      if (drag) return;
      const { duration, easing } = timing();
      const board = root.querySelector('[data-part="lanes"]') ?? root;
      slide(parts(), places, { duration, easing });
      const card = Array.from(root.querySelectorAll('[data-card]')).find(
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

  function start(event, x, y, byTouch) {
    const card = event.target.closest?.('[data-card]');
    if (!card?.draggable || event.target.closest(fields)) return false;
    press = { card, x, y, byTouch, at: event.timeStamp, life: new AbortController() };
    return true;
  }

  root.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch' || event.button !== 0 || event.ctrlKey || drag) return;
      forget();
      if (!start(event, event.clientX, event.clientY)) return;
      const { card, life } = press;
      const options = { signal: life.signal };
      const mine = (e) => e.pointerId === event.pointerId;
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
          if (!drag) {
            if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < reach) return;
            card.setPointerCapture(e.pointerId);
            lift();
          }
          Object.assign(drag, { x: e.clientX, y: e.clientY });
          follow();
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
      if (event.target.closest?.('[data-card]')) event.preventDefault();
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
      if (event.touches.length > 1 || event.target.closest?.('a')) return;
      const { clientX, clientY } = event.touches[0];
      if (!start(event, clientX, clientY, true)) return;
      press.card.draggable = false;
      press.timer = win.setTimeout(lift, holdTime);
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
      Object.assign(drag, { x, y });
      follow();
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
      ignoreRelease();
      cancel();
    },
    { signal, capture: true },
  );
  /** The button is still down. Letting go of it later should not click what is under it. */
  function ignoreRelease() {
    if (!press || press.byTouch) return;
    doc.addEventListener('pointerup', ignoreClick, { capture: true, once: true, signal });
  }
  win.addEventListener('blur', () => drag && cancel(), { signal });
  doc.addEventListener('scroll', () => drag && follow(), { signal, capture: true, passive: true });
  signal.addEventListener('abort', () => {
    forget();
    if (drag) finish();
  });

  return {
    /** Run a change and slide what it moves. */
    animate(change) {
      const places = placesOf(parts());
      const changed = change();
      if (changed)
        win.requestAnimationFrame(() => {
          if (!drag) slide(parts(), places, timing());
        });
      return changed;
    },
  };
}
