import { followInput } from '../by-key.js';
import { composing } from '../composing.js';
import { focusAfter, focusedIn } from '../focus.js';
import { timeOf } from '../motion.js';

/*
  Cards that lie on each other. The browser opens and closes them, and the styles know where each one
  lies. This adds what neither can: the card in front is pulled back by hand, one on its way is
  caught, and the arrow keys go through the cards.
*/
interface Card {
  li: HTMLElement;
  box: HTMLDetailsElement;
  head: HTMLElement;
  style: CSSStyleDeclaration;
  shadow: CSSStyleDeclaration;
}
/** `low` is how much of a card is cut off: nothing, or all but its head. */
interface Place {
  y: number;
  scale: number;
  low: number;
}
interface Press {
  card: Card;
  id: number;
  x: number;
  y: number;
  began: number;
  time: number;
  /** A button or a link on the card, and not the card itself. */
  onControl: boolean;
  trail: { y: number; time: number }[];
  /** Where the cards were when the hand took them. */
  all?: Place[];
  hold?: { front: number; ways: [home: Place, front: Place][]; back: number; part: number };
}

/** How far a pull is from in front to back in the stack. */
const WAY = 150;
/** Pixels per millisecond that count as a push, and how far it is back after a slow pull. */
const PUSH = 0.45;
const ENOUGH = 0.4;
/** How far a card gives way where it cannot go. */
const GIVE = 22;
/** Less than this was a press. */
const TAP = 6;
/** What has a hand of its own, or lies over the card. */
const OWN = 'input, select, textarea, canvas, [contenteditable], [popover], dialog';
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const soft = (past: number) => GIVE * (1 - Math.exp(-past / 90));
const lengthOf = (style: CSSStyleDeclaration, name: string) =>
  parseFloat(style.getPropertyValue(name)) || 0;

/** The curve of the look, but it starts as fast as the hand was: `way` is left, at `speed` in px/ms. */
function carry(way: number, speed: number, time: number) {
  const fast = Math.abs(way) < 1 ? 0 : speed / way;
  if (fast * time > 3.4) time = Math.max(160, 3.4 / fast);
  const lift = clamp(0.255 * fast * time, fast < 0 ? -0.5 : 0.268, 0.9);
  return [time + 'ms', `cubic-bezier(0.255, ${lift.toFixed(3)}, 0.109, 1)`];
}

/**
 * This asks before another card comes forward with a cancelable `fui:before-card-change` and reports
 * it with `fui:card-change`. Both carry the `value` of that card, from `data-value` or else its place,
 * or null when all of them lie in the stack.
 */
export function enhanceCardStack(root: HTMLElement) {
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  let cards: Card[] = [];
  // The one that was in front last, which may still be on its way back.
  let last: Card | undefined;
  // The cards are one stop for the Tab key.
  let stop: Card | undefined;
  let press: Press | undefined;
  let swallow = false;

  const inFront = () => cards.find(({ box }) => box.open);
  const valueOf = (card?: Card) =>
    card ? (card.li.dataset.value ?? String(Array.from(root.children).indexOf(card.li))) : null;
  const send = (type: string, card: Card | undefined, cancelable: boolean) =>
    root.dispatchEvent(
      new CustomEvent(type, { bubbles: true, cancelable, detail: { value: valueOf(card) } }),
    );
  // Safari may open a card in a task of its own, when nobody knows any more that a key was behind it.
  let isKnown = false;
  function ask(card?: Card) {
    followInput(root);
    return (isKnown = send('fui:before-card-change', card, true));
  }

  function look() {
    const known = new Map(cards.map((card) => [card.li, card]));
    cards = (Array.from(root.children) as HTMLElement[]).flatMap((li) => {
      const box = li.querySelector<HTMLDetailsElement>(':scope > details');
      const head = box?.querySelector<HTMLElement>(':scope > summary');
      if (!head || li.hidden) return [];
      const style = win.getComputedStyle(li);
      const shadow = win.getComputedStyle(li, '::before');
      const old = known.get(li);
      return [old?.head === head ? old : { li, box: box!, head, style, shadow }];
    });
    for (const [at, { li }] of cards.entries()) {
      li.style.setProperty('--_i', String(at));
      li.style.setProperty('--_n', String(cards.length));
    }
    if (!cards.includes(last!)) last = undefined;
    stopAt(cards.includes(stop!) ? stop : (inFront() ?? cards.at(-1)));
  }
  function stopAt(card: Card | undefined) {
    stop = card;
    for (const { head } of cards) head.tabIndex = head === card?.head ? 0 : -1;
  }

  let shown: string | null;
  /** Another card is in front now, whoever has asked for it. */
  function follow() {
    const front = inFront();
    const value = valueOf(front);
    if (!isKnown && value !== shown) followInput(root);
    isKnown = false;
    // What is covered cannot be reached. The last card is seen in full while all of them lie there.
    const focus = focusedIn(root);
    for (const card of cards)
      for (const part of card.box.querySelectorAll<HTMLElement>(':scope > :not(summary)')) {
        part.inert = card !== (front ?? cards.at(-1));
        // A button on a card can put the card back.
        if (part.inert && part.contains(focus)) (front ?? card).head.focus({ preventScroll: true });
      }
    if (front) {
      last = front;
      if (shown === null) bringToSight(front);
    }
    if (value === shown) return;
    shown = value;
    // In a tall stack the card that a key puts back may lie out of sight.
    if (!front && root.hasAttribute('data-instant') && last?.head === focusedIn(root))
      last!.head.scrollIntoView({ block: 'nearest' });
    send('fui:card-change', front, false);
  }
  /**
   * In a stack that is taller than the window, a card comes forward where somebody looks. It `stays`
   * there when the others change, as long as it does not hang out of the stack.
   */
  function bringToSight({ style }: Card, stays?: boolean) {
    const was = lengthOf(style, '--_card-front');
    root.style.removeProperty('--_sight');
    const middle = lengthOf(style, '--_card-front');
    const { top, bottom, height } = root.getBoundingClientRect();
    const seen = (Math.max(0, top) + Math.min(win.innerHeight, bottom)) / 2 - top;
    const sight = clamp(stays ? was : seen - height / 2 + middle, 0, 2 * middle);
    if (Math.abs(sight - middle) > 1) root.style.setProperty('--_sight', sight + 'px');
  }

  // ---- Where a card is now, where it lies in the stack, and where while one is in front. How much
  // is cut off is read from the shadow, which ends where the cut does.
  const now = ({ li, head, style, shadow }: Card): Place => ({
    y: parseFloat(style.translate.split(' ')[1]) || 0,
    scale: parseFloat(style.scale) || 1,
    low: clamp(parseFloat(shadow.bottom) / (li.offsetHeight - head.offsetHeight), 0, 1) || 0,
  });
  const home = ({ style }: Card): Place => ({
    y: lengthOf(style, '--_card-rest'),
    scale: 1,
    low: 0,
  });
  const away = ({ box, style }: Card): Place =>
    box.open
      ? { y: lengthOf(style, '--_card-front'), scale: 1, low: 0 }
      : {
          y: lengthOf(style, '--_card-aside'),
          scale: lengthOf(style, '--_card-small'),
          low: 1,
        };
  function write({ li: { style } }: Card, place?: Place) {
    style.translate = place ? `0 ${place.y.toFixed(2)}px` : '';
    style.scale = place ? place.scale.toFixed(4) : '';
    if (place) style.setProperty('--_card-low', place.low.toFixed(4));
    else style.removeProperty('--_card-low');
  }
  const isMoving = () =>
    cards.some(({ li }) =>
      li.getAnimations().some((run) => (run as CSSTransition).transitionProperty === 'translate'),
    );
  function freeze() {
    const all = cards.map(now);
    root.setAttribute('data-held', '');
    for (const [at, card] of cards.entries()) write(card, all[at]);
    return all;
  }
  /** Everything goes on to where it lies, from wherever it is. */
  function free() {
    // What was written last is where the trip begins.
    void root.offsetHeight;
    root.removeAttribute('data-held');
    for (const card of cards) write(card);
  }

  // ---- The hand
  root.addEventListener(
    'pointerdown',
    (event) => {
      swallow = false;
      const target = event.target as Element;
      const card = cards.find(({ li }) => li.contains(target));
      if (!card || !event.isPrimary || event.button || press) return;
      const own = target.closest(OWN);
      if (own && card.li.contains(own)) return;
      root.removeAttribute('data-instant');
      for (const { li } of cards)
        for (const name of ['--_trip', '--_curve']) li.style.removeProperty(name);
      const { clientX: x, clientY: y, pointerId: id, timeStamp } = event;
      const time = timeOf(card.style.transitionDuration);
      const onControl = !card.head.contains(target);
      press = { card, id, x, y, began: y, time, onControl, trail: [{ y, time: timeStamp }] };
      // On its way it is caught, and stands still under the finger.
      if (isMoving()) press.all = freeze();
    },
    { signal },
  );
  function take(hand: Press, y: number) {
    const chosen = inFront() ?? last!;
    const all = (hand.all ??= freeze());
    hand.y = y;
    // It may have been on its way back.
    chosen.box.open = true;
    const front = cards.indexOf(chosen);
    const back = cards.length > 1 ? 1 - all[front ? 0 : 1].low : 0;
    hand.hold = { front, back, part: back, ways: cards.map((card) => [home(card), away(card)]) };
    try {
      root.setPointerCapture(hand.id);
    } catch {
      // Not a real pointer, or it is gone.
    }
    return hand.hold;
  }
  root.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== press?.id) return;
      // Nobody heard that the button was let go, as over a menu of the system.
      if (!event.buttons) return letGo(event);
      const { trail, all: caught, onControl } = press;
      trail.push({ y: event.clientY, time: event.timeStamp });
      if (trail.length > 12) trail.shift();
      if (!press.hold) {
        const x = Math.abs(event.clientX - press.x);
        const y = event.clientY - press.y;
        // Down is the way back. Up only means something while the card is on its way.
        if (press.card !== (inFront() ?? (caught && last)) || Math.abs(y) <= x) return;
        // A press on a button may slip by a few pixels and is still a press.
        const least = onControl ? TAP : event.pointerType === 'touch' ? 0 : 4;
        if (!(y > 0 || caught) || Math.abs(y) < least) return;
        take(press, event.clientY);
      }
      const hold = press.hold!;
      const { front, ways, back } = hold;
      const all = press.all!;
      const by = event.clientY - press.y;
      const part = (hold.part = clamp(back + by / WAY, 0, 1));
      for (const [at, card] of cards.entries()) {
        const from = all[at];
        const [rest, aside] = ways[at];
        if (at === front) {
          // The card itself is under the finger all the way. Above its place, and where it would look
          // out below the stack, it gives way softly.
          const top = Math.min(aside.y, from.y);
          const end = ways.at(-1)![0].y - (at < cards.length - 1 ? GIVE : 0);
          const foot = Math.max(from.y, end);
          const y = from.y + by;
          const held = y < top ? top - soft(top - y) : y > foot ? foot + soft(y - foot) : y;
          write(card, { y: held, scale: 1, low: 0 });
          continue;
        }
        const goal = part >= back ? rest : aside;
        const way = part >= back ? 1 - back : back;
        const share = way ? Math.abs(part - back) / way : 1;
        write(card, {
          y: mix(from.y, goal.y, share),
          scale: mix(from.scale, goal.scale, share),
          low: mix(from.low, goal.low, share),
        });
      }
    },
    { signal },
  );
  // A finger that pulls the card does not scroll the page. Every other way it does.
  root.addEventListener(
    'touchmove',
    (event) => {
      if (press?.hold && event.cancelable) event.preventDefault();
    },
    { signal, passive: false },
  );
  function letGo(event: PointerEvent) {
    if (event.pointerId !== press?.id) return;
    const { hold, trail, began, all, time, onControl } = press;
    press = undefined;
    // A press that caught it: the click that follows turns it round.
    if (!hold) return void (all && free());
    swallow = true;
    setTimeout(() => (swallow = false));
    const card = cards[hold.front];
    const end = trail.at(-1)!;
    const first = trail.find((point) => end.time - point.time < 80)!;
    const isHeld = first === end || event.timeStamp - end.time >= 80;
    const speed = isHeld ? 0 : (end.y - first.y) / (end.time - first.time);
    const isUp = event.type === 'pointerup';
    const isTap = isUp && !onControl && Math.abs(event.clientY - began) < TAP;
    const goes = isTap || (isUp && (speed > PUSH || (speed > -PUSH && hold.part > ENOUGH)));
    // The page is asked from what it knows.
    const wasOpen = valueOf(card) === shown;
    card.box.open = wasOpen;
    if (wasOpen === goes && ask(goes ? undefined : card)) card.box.open = !goes;
    last = card;
    const [rest, front] = hold.ways[hold.front];
    const way = (card.box.open ? front : rest).y - now(card).y;
    const [trip, curve] = carry(way, speed, time);
    card.li.style.setProperty('--_trip', time ? trip : '0s');
    card.li.style.setProperty('--_curve', curve);
    free();
  }
  for (const type of ['pointerup', 'pointercancel'] as const)
    win.addEventListener(type, letGo, { signal });
  // The browser would carry off a picture or a link.
  root.addEventListener('dragstart', (event) => event.preventDefault(), { signal });

  root.addEventListener(
    'click',
    (event) => {
      // One of a key has no count. On a busy page it can come before the timer.
      if (!swallow || !event.detail) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  root.addEventListener(
    'click',
    (event) => {
      const card = cards.find(({ head }) => head.contains(event.target as Node));
      if (!card || event.defaultPrevented) return;
      if (!ask(card.box.open ? undefined : card)) event.preventDefault();
    },
    { signal },
  );

  // ---- Keys. With one in front the arrows turn it over to the next, so nobody lands on a card of
  // which only an edge is to be seen. `inside` has the focus, or had it when the page took it away.
  let inside: Card | undefined;
  root.addEventListener(
    'focusin',
    ({ target }) => {
      inside = cards.find(({ li }) => li.contains(target as Node));
      if (inside?.head === target) stopAt(inside);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    () =>
      queueMicrotask(() => {
        if (inside?.li.isConnected && !inside.li.contains(focusedIn(root))) inside = undefined;
      }),
    { signal },
  );
  root.addEventListener(
    'keydown',
    (event) => {
      const { key, target, altKey, ctrlKey, metaKey } = event;
      if (altKey || ctrlKey || metaKey || event.defaultPrevented) return;
      const front = inFront();
      if (key === 'Escape' && front) {
        // It belongs to what has opened from the card, and to an input method.
        if (composing(event) || root.querySelector(':popover-open, dialog:modal')) return;
        event.preventDefault();
        if (ask()) front.box.open = false;
        return front.head.focus({ preventScroll: true });
      }
      const at = cards.findIndex(({ head }) => head === target);
      if (at < 0) return;
      const ahead = root.matches(':dir(rtl)') ? 'ArrowLeft' : 'ArrowRight';
      const to =
        key === 'Home'
          ? 0
          : key === 'End'
            ? cards.length - 1
            : /^Arrow/.test(key)
              ? at + (key === 'ArrowDown' || key === ahead ? 1 : -1)
              : undefined;
      if (to === undefined) return;
      event.preventDefault();
      const next = cards[to];
      if (!next || next.box.open) return;
      if (front && ask(next)) next.box.open = true;
      next.head.focus({ preventScroll: Boolean(front) });
    },
    { signal },
  );

  /** The page has changed what the hand holds. */
  function drop() {
    if (press) free();
    press = undefined;
  }
  const changes = new win.MutationObserver((all) => {
    // A server can also replace what is in a card.
    const isList = ({ type, target }: MutationRecord) => {
      const { parentElement: above } = target;
      const isNear = target === root || above?.parentElement === root;
      return above === root || (type === 'childList' && isNear);
    };
    if (all.some(isList)) {
      drop();
      const at = cards.indexOf(inside!);
      look();
      if (inside && !cards.includes(inside)) {
        inside = undefined;
        const next = cards[at] ?? cards.at(-1);
        if (next) next.head.focus({ preventScroll: true });
        else focusAfter(root);
      }
      const front = inFront();
      if (front && shown !== null) bringToSight(front, true);
    }
    // Until it is let go the hand decides, unless the page brings another card.
    if (press?.hold) {
      if (cards[press.hold.front].box.open) return;
      drop();
    }
    // Firefox before 130 does not know that only one of them is open.
    const opened = all.findLast(({ target }) =>
      cards.some(({ box }) => box === target && box.open),
    )?.target;
    if (opened) for (const { box } of cards) if (box !== opened) box.open = false;
    follow();
  });
  look();
  shown = valueOf(inFront());
  follow();
  // Nothing moves because the script has come.
  root.setAttribute('data-instant', '');
  root.setAttribute('data-ready', '');
  changes.observe(root, { childList: true, subtree: true, attributeFilter: ['open', 'hidden'] });

  return () => {
    life.abort();
    changes.disconnect();
    for (const name of ['data-ready', 'data-held', 'data-instant']) root.removeAttribute(name);
    root.style.removeProperty('--_sight');
    for (const card of cards) {
      write(card);
      card.head.removeAttribute('tabindex');
      for (const name of ['--_i', '--_n', '--_trip', '--_curve'])
        card.li.style.removeProperty(name);
      for (const part of card.box.children) (part as HTMLElement).inert = false;
    }
  };
}
