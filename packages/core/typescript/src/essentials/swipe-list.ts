import { askForWork, showBusy } from '../busy.js';
import { byHeldKey, byKey } from '../by-key.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { glideRows } from '../glide.js';
import { isDrawn } from '../late.js';
import { curveOf, isStill, play, timeOf } from '../motion.js';
import { part } from '../part.js';
import { attachTips } from '../tips.js';
import { word } from '../words.js';

interface Action {
  button: HTMLButtonElement;
  value: string;
  /** What the eye and the hand have of it beside the row, while that is pulled. */
  tile?: HTMLElement;
}
/** How far a side opens, and from where its first tile takes the whole width. */
interface Reach {
  wide: number;
  full: number;
}
interface Row {
  li: HTMLElement;
  /** From the outer edge to the row, so the first one is the one that takes over. */
  start: Action[];
  end: Action[];
  /** How far it is pulled, or will be: to the right above 0, and to the left below it. */
  goal: number;
  /** To the right, and to the left. */
  reach?: [Reach, Reach];
  taken?: Action | undefined;
  /** An action of it has been asked for. */
  acting?: Action | undefined;
  keyed?: boolean;
  /** The rows that stood below it as it left. */
  followers?: HTMLElement[] | undefined;
  /** It is no longer part of the list. */
  gone: boolean;
  trips: Partial<Record<Moving, Animation | undefined>>;
  /** Changes with each way that it is sent. */
  way?: object | undefined;
}
type Moving = '--_swipe-pull' | '--_swipe-take';
interface Press {
  row: Row;
  id: number;
  x: number;
  y: number;
  from: number;
  /** To which side it was open when the hand came. */
  side: number;
  before: number;
  trail: { x: number; time: number }[];
  held?: boolean;
  /** The action whose tile it is on, until it moves. */
  on?: Action | undefined;
}
interface Stroke {
  row: Row;
  sign: number;
  wide: number;
  at: number;
  speed: number;
  /** Of its last event. */
  time: number;
  timer?: number | undefined;
  done?: boolean;
}

/** How far a hand goes before it means it. */
const SLOP = 5;
/** And how much of its way is lost for that. A quick one is far ahead by then. */
const LOST = 16;
/** How far a row gives way where nothing is behind it. */
const GIVE = 28;
/** Pixels per millisecond that count as a push. */
const FLICK = 0.35;
/** Milliseconds without an event after which two fingers on a trackpad have come to an end. */
const PAUSE = 130;
/** A tile that took over lets go a little later than it took. */
const LESS = 14;
/** For how long a pulled row that leaves is seen before the others close over it. */
const SEEN = 110;
/** The room of an icon without words. */
const ICON = 22;
/** How far to the side a row is that comes back from there. */
const ASIDE = 64;
const ACTIONS = ':scope > [data-fui="item"] > [data-part="actions"]';
/** These take a hand that moves to the side for themselves. */
const FIELDS =
  'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable]:not([contenteditable="false"])';
/** So do what scrolls to the side in a row, and what it opens above the page, such as a menu. */
const APART = FIELDS + ', [popover], dialog';
const { abs } = Math;

/** The curve of the look, but it starts as fast as the hand was, in pixels per millisecond. */
function carry(way: number, speed: number, time: number) {
  if (!time || abs(way) < 1) return { time: 0, curve: 'linear' };
  // The share of the way in a millisecond. Below 0 it still goes the other way.
  const pace = speed / way;
  if (pace * time > 3.4) time = Math.max(110, 3.4 / pace);
  const lift = Math.min(0.9, Math.max(pace < 0 ? -0.5 : 0.268, 0.255 * pace * time));
  return { time, curve: `cubic-bezier(0.255, ${lift.toFixed(3)}, 0.109, 1)` };
}

/**
 * Rows that can be pulled aside. The actions of a row are ordinary buttons at its end, and this lends
 * them to the hand as tiles beside the row. Whatever presses one, its row says `fui:swipe-action`.
 *
 * Pointer events move it, and not a scroller with snap points: where a tile takes over has to be our
 * choice and not that of a fling, and a mouse can pull as well.
 */
export function enhanceSwipeList(list: HTMLElement) {
  const doc = list.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const style = win.getComputedStyle(list);
  const isLtr = () => style.direction !== 'rtl';
  /** The first time in the styles is for a gap that closes, the second for what answers a hand. */
  const near = () => (byKey() ? 0 : timeOf(style.transitionDuration, 1));
  const known = new WeakMap<HTMLElement, Row>();
  // Rows that have left. One that comes back finds its place, and comes from the side it was pulled to.
  const left: { li: HTMLElement; followers: HTMLElement[]; side: number }[] = [];
  // The one row that is open, or on its way.
  let open: Row | undefined;
  let press: Press | undefined;
  let stroke: Stroke | undefined;
  // A click that only ends a pull means nothing.
  let swallow = false;

  // ---- The rows. One that has left is only still seen.
  const isHere = (li: HTMLElement) => li.parentElement === list && !li.hasAttribute('data-leaving');
  const here = () => (Array.from(list.children) as HTMLElement[]).filter(isHere);
  function rowOf(target: EventTarget | null) {
    let li = target as HTMLElement | null;
    while (li && li.parentElement !== list) li = li.parentElement;
    return li && isHere(li) ? li : undefined;
  }
  /** All that stood below it, with those that have left in between: they can come back in any order. */
  function below(li: HTMLElement) {
    const rows = here();
    const all = rows.slice(rows.indexOf(li) + 1);
    for (const { li: one, followers } of left) {
      const next = followers.find(isHere);
      // One that stood above it has nothing to say.
      if (next && !all.includes(next)) continue;
      const at = all.findIndex((row) => followers.includes(row));
      all.splice(at < 0 ? all.length : at, 0, one);
    }
    return all;
  }
  function isApart(target: HTMLElement, li: HTMLElement) {
    if (li.contains(target.closest(APART))) return true;
    for (let at = target; at !== li; at = at.parentElement!)
      if (at.scrollWidth > at.clientWidth && /auto|scroll/.test(win.getComputedStyle(at).overflowX))
        return true;
    return false;
  }
  const isOn = (button: HTMLButtonElement) => !button.disabled && button.ariaDisabled !== 'true';
  /** Made when a row is touched, because the page can change its buttons at any time. */
  function know(li: HTMLElement) {
    const before = known.get(li);
    if (before && (before.goal || before.acting || li.hasAttribute('data-pulled'))) return before;
    const row: Row = { li, start: [], end: [], goal: 0, gone: false, trips: {} };
    known.set(li, row);
    const bar = li.querySelector<HTMLElement>(ACTIONS);
    for (const button of bar?.querySelectorAll<HTMLButtonElement>(':scope > button[value]') ?? [])
      if (isOn(button))
        row[button.dataset.side === 'start' ? 'start' : 'end'].push({
          button,
          value: button.value,
        });
    row.end.reverse();
    return row;
  }
  /** The same action for the eye and the hand. Everybody else has the button. */
  function tileOf(button: HTMLButtonElement) {
    const tile = made(part(doc, 'span', 'tile'));
    tile.setAttribute('aria-hidden', 'true');
    tile.dataset.tone = button.dataset.tone ?? 'neutral';
    const face = part(doc, 'span', 'face');
    const icon = button.querySelector('[data-fui="icon"], svg');
    if (icon) face.append(icon.cloneNode(true));
    const words = button.dataset.label ?? button.ariaLabel ?? button.textContent.trim();
    face.append(part(doc, 'span', 'label', words));
    tile.append(face);
    return tile;
  }
  const sideOf = (row: Row, pull: number) => (pull > 0 === isLtr() ? row.start : row.end);
  const actionsOf = (row: Row) => [...row.start, ...row.end];
  const lengthOf = (element: HTMLElement, name: string) =>
    parseFloat(win.getComputedStyle(element).getPropertyValue(name)) || 0;

  function dress(row: Row) {
    const { li } = row;
    li.setAttribute('data-pulled', '');
    const tiles: HTMLElement[] = [];
    for (const side of [row.start, row.end])
      for (const [at, one] of side.entries()) {
        const tile = (one.tile = tileOf(one.button));
        tile.dataset.at = (side === row.start) === isLtr() ? 'left' : 'right';
        tile.style.setProperty('--_at', String(at));
        tile.style.setProperty('--_count', String(side.length));
        tiles.push(tile);
      }
    li.append(...tiles);
    // Long words and large letters make all of them wider. None is narrower than its icon.
    const words = tiles.map((tile) => tile.querySelector<HTMLElement>('[data-part="label"]')!);
    const widest = Math.max(...words.map((label) => label.offsetWidth), ICON) + 12;
    li.style.setProperty('--_words', String(widest));
  }
  /** From here on a hand or a trackpad has it. */
  function start(row: Row) {
    const { li } = row;
    if (open !== row) close();
    open = row;
    row.way = undefined;
    // The last of an earlier way can have ended under the resting hand.
    known.set(li, row);
    if (!li.hasAttribute('data-pulled')) dress(row);
    const width = li.clientWidth;
    const tile = lengthOf(li, '--_swipe-tile') + lengthOf(li, '--_swipe-gap');
    const reach = (sign: number) => {
      const wide = Math.min(sideOf(row, sign).length * tile, width * 0.8);
      const far = Math.max(wide + 44, Math.min(width * 0.52, wide + 120));
      return { wide, full: Math.max(wide + 24, Math.min(width * 0.85, far)) };
    };
    row.reach = [reach(1), reach(-1)];
  }
  const reachOf = ({ reach }: Row, sign: number) => reach![sign > 0 ? 0 : 1];
  /** At rest a row has nothing but what the page gave it. */
  function undress(row: Row) {
    const { li, trips, acting } = row;
    for (const trip of Object.values(trips)) trip?.cancel();
    for (const { tile } of actionsOf(row)) tile?.remove();
    for (const name of ['--_swipe-pull', '--_swipe-take', '--_words'])
      li.style.removeProperty(name);
    // Chrome leaves an empty one behind that nobody has read.
    if (!li.getAttribute('style')) li.removeAttribute('style');
    for (const name of ['data-pulled', 'data-acting']) li.removeAttribute(name);
    if (acting) showBusy(acting.button, false);
    row.goal = 0;
    row.taken = row.acting = undefined;
    letGo(row);
    known.delete(li);
  }
  /** Nobody has it any more, and a hand that still rests on it does nothing. */
  function letGo(row: Row) {
    if (open === row) open = undefined;
    if (!press?.held || press.row !== row) return;
    press = undefined;
    swallow = true;
    list.removeAttribute('data-dragging');
  }

  // ---- Two numbers say all of it: how far it is pulled, and how much one tile has taken over.
  const now = ({ li }: Row, name: Moving = '--_swipe-pull') => lengthOf(li, name);
  /** From wherever it is. */
  function bring(
    row: Row,
    name: Moving,
    to: number,
    time: number,
    curve: string,
    from = time ? now(row, name) : to,
  ) {
    row.trips[name]?.cancel();
    row.li.style.setProperty(name, to.toFixed(2));
    const trip =
      abs(from - to) > 0.001
        ? play(row.li, { [name]: [from, to] }, time, curve, { fill: 'none' })
        : undefined;
    return (row.trips[name] = trip);
  }
  function write(row: Row, pull: number) {
    row.goal = pull;
    bring(row, '--_swipe-pull', pull, 0, '');
  }
  /** On to there, with the speed that it has. */
  function send(row: Row, goal: number, speed: number, from = now(row)) {
    const { time, curve } = carry(goal - from, speed, near());
    row.goal = goal;
    return bring(row, '--_swipe-pull', goal, time, curve, from);
  }
  function take(row: Row, one?: Action) {
    if (row.taken === one) return;
    if (one)
      for (const other of actionsOf(row)) other.tile!.toggleAttribute('data-taken', other === one);
    row.taken = one;
    bring(row, '--_swipe-take', one ? 1 : 0, near(), curveOf(style, 'ease'));
    // The small click: the icon gives in and comes back.
    const icon = one?.tile!.querySelector('[data-part="face"] > :not([data-part])');
    if (icon && near()) play(icon, { scale: [1, 0.78, 1.12, 1] }, near(), 'ease-out');
  }
  /** Lets it go to where it rests, with the speed that it has. */
  function settle(row: Row, goal: number, speed = 0) {
    const trip = send(row, goal, speed);
    take(row);
    if (goal) open = row;
    else if (open === row) open = undefined;
    const way = (row.way = {});
    const rest = () => void (row.way === way && !row.goal && undress(row));
    if (trip) trip.finished.then(rest, () => {});
    else rest();
  }
  function close() {
    if (stroke) stroke.done = true;
    if (open) settle(open, 0);
  }

  // ---- What an action does, whoever asked for it.
  async function act(row: Row, one: Action, reason: 'swipe' | 'press', speed = 0) {
    const { li, goal } = row;
    const { button, value } = one;
    // The page can have taken it away from under the hand, or made another one of it.
    if (row.acting || !isHere(li)) return;
    if (!li.contains(button) || !isOn(button) || button.value !== value) return settle(row, 0);
    const leaves = button.hasAttribute('data-leaves');
    const followers = below(li);
    let undone = false;
    // Measured first, because React can have taken the row out when it has been asked.
    const sign = Math.sign(goal);
    const from = now(row);
    const away = li.clientWidth + lengthOf(li, '--_swipe-gap');
    row.acting = one;
    row.keyed = byKey();
    row.followers = followers;
    const work = askForWork(li, 'fui:swipe-action', {
      value,
      reason,
      leaves,
      undo() {
        // Nobody waits for the answer of the server any more.
        if (row.acting === one && isHere(li)) {
          undone = true;
          return back(row);
        }
        if (isHere(li)) return;
        undress(row);
        // Before the first row that stood below it and is still there.
        list.insertBefore(li, followers.find(isHere) ?? null);
      },
    });
    if (undone) return;
    if (!work || !(leaves || work.length)) return back(row);
    if (open === row) open = undefined;
    row.way = undefined;
    li.setAttribute('data-acting', '');
    let trip: Animation | undefined;
    if (goal) {
      take(row, one);
      trip = send(row, sign * (leaves ? away : reachOf(row, sign).wide), speed, from);
    }
    if (work.length) {
      showBusy(button, true);
      const answers = await Promise.allSettled(work);
      // Nobody else has heard of these.
      for (const answer of answers) if (answer.status === 'rejected') reportError(answer.reason);
      if (undone) return;
      const went = answers.every(
        (answer) => answer.status === 'fulfilled' && answer.value !== false,
      );
      if (!went || !leaves) return back(row);
    }
    if (!isDrawn(list)) {
      // Also when the list has been somewhere else in the meantime.
      if (isHere(li)) li.remove();
      return;
    }
    // React takes it out with its next render, if the page has taken it out of its rows.
    await trip?.finished.catch(() => {});
    for (let frame = 0; isHere(li) && frame < 3; frame++)
      await new Promise((done) => win.requestAnimationFrame(done));
    if (isHere(li) && !signal.aborted) back(row);
  }
  /** It stays. */
  function back(row: Row) {
    if (row.acting) showBusy(row.acting.button, false);
    row.acting = undefined;
    row.li.removeAttribute('data-acting');
    if (row.goal) settle(row, 0);
    else undress(row);
  }

  // ---- A finger, a pen or a mouse.
  function hold() {
    press!.held = true;
    list.setAttribute('data-dragging', '');
    write(press!.row, press!.from);
    try {
      list.setPointerCapture(press!.id);
    } catch {
      // It was let go in the meantime, and the page is late to hear of it.
    }
  }
  function move(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    // The button went up somewhere else.
    if (!event.buttons) return lift(event);
    const x = event.clientX - press.x;
    const y = event.clientY - press.y;
    press.trail.push({ x: event.clientX, time: event.timeStamp });
    if (press.trail.length > 12) press.trail.shift();
    const { row, from, side } = press;
    if (abs(x) >= SLOP) press.on = undefined;
    if (!press.held) {
      if (Math.hypot(x, y) < SLOP) return;
      // Up and down belongs to the page.
      if (abs(y) > abs(x)) return void (press = undefined);
      start(row);
      hold();
      press.x += Math.min(LOST, Math.max(-LOST, x));
    }
    let pull = from + event.clientX - press.x;
    const sign = pull < 0 ? -1 : 1;
    const [first] = sideOf(row, sign);
    // Nothing is there, or it was open to the other side and is now closed.
    if (!first || side === -sign) {
      pull = sign * GIVE * (1 - Math.exp(-abs(pull) / 90));
      take(row);
    } else
      take(row, abs(pull) > reachOf(row, sign).full - (row.taken ? LESS : 0) ? first : undefined);
    write(row, pull);
  }
  function lift(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    const { row, held, before, side, trail, on } = press;
    press = undefined;
    list.removeAttribute('data-dragging');
    if (!held) {
      // A press on the open row closes it. Its tiles answer for themselves.
      if (row.goal && !on && event.type === 'pointerup') {
        close();
        swallow = true;
      }
      return;
    }
    swallow = true;
    if (event.type === 'pointercancel') return settle(row, before);
    // A quick press on a tile that had not arrived yet.
    if (on) return void act(row, on, 'press');
    // The speed of the last moments, and none after a rest.
    const recent = trail.filter(({ time }) => event.timeStamp - time < 80);
    const [first, last] = [recent[0], recent.at(-1)];
    const span = last ? last.time - first.time : 0;
    const speed = span > 0 ? (last!.x - first.x) / span : 0;
    const { goal, taken } = row;
    const sign = goal < 0 ? -1 : 1;
    // Above 0 it goes on opening.
    const away = speed * sign;
    if (taken && away > -FLICK) return void act(row, taken, 'swipe', speed);
    const wide = sideOf(row, sign).length && side !== -sign ? reachOf(row, sign).wide : 0;
    const opens =
      wide && (away > FLICK || (away > -FLICK && abs(goal) > wide * (side ? 0.7 : 0.4)));
    settle(row, opens ? sign * wide : 0, speed);
  }
  list.addEventListener(
    'pointerdown',
    (event) => {
      swallow = false;
      const target = event.target as HTMLElement;
      const li = rowOf(target);
      if (!li || press || !event.isPrimary || event.button) return;
      if (isApart(target, li)) return;
      const row = know(li);
      if (row.acting) return;
      if (open && open !== row) {
        // A press beside the open row closes it and does nothing else, unless it pulls.
        close();
        swallow = true;
      }
      const from = now(row);
      press = {
        row,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from,
        // The last pixel of one that closes is none.
        side: Math.sign(Math.round(from)),
        before: row.goal,
        trail: [{ x: event.clientX, time: event.timeStamp }],
        on: actionsOf(row).find(({ tile }) => tile?.contains(target)),
      };
      // On its way it is caught, and stands still under the finger.
      if (abs(from - row.goal) < 1) return;
      start(row);
      hold();
    },
    { signal },
  );
  list.addEventListener('pointermove', move, { signal });
  // Before it is held, it can also be let go elsewhere, and where the page keeps that for itself.
  for (const type of ['pointerup', 'pointercancel'] as const)
    doc.addEventListener(type, lift, { signal, capture: true });
  list.addEventListener('dragstart', (event) => press && event.preventDefault(), { signal });
  list.addEventListener(
    'click',
    (event) => {
      // One of a key or of a script has no count, and comes without a hand.
      if (!swallow || !event.detail) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  list.addEventListener(
    'click',
    (event) => {
      const pressed = (event.target as HTMLElement).closest('button, [data-part="tile"]');
      const li = pressed && rowOf(pressed);
      // The focus goes on to the next row, and a key that is still down would empty the list.
      if (!li || event.defaultPrevented || byHeldKey()) return;
      const row = know(li);
      const one = actionsOf(row).find(({ button, tile }) => button === pressed || tile === pressed);
      if (one) act(row, one, 'press');
    },
    { signal },
  );

  // ---- Two fingers on a trackpad. No browser says when they lift, so they open and close a row, and
  // never do what it offers.
  list.addEventListener(
    'wheel',
    (event) => {
      const li = rowOf(event.target);
      if (!li || press || event.ctrlKey || abs(event.deltaX) <= abs(event.deltaY)) return;
      if (isApart(event.target as HTMLElement, li)) return;
      const by = -event.deltaX * (event.deltaMode ? 16 : 1);
      const time = event.timeStamp;
      // By the clock of the events, because a busy page is late to hear of them.
      if (!stroke || stroke.row.li !== li || time - stroke.time > PAUSE) {
        const row = know(li);
        const { goal } = row;
        const sign = Math.sign(goal || by);
        const isOpen = goal !== 0;
        if (row.acting || !sideOf(row, sign).length || (isOpen && Math.sign(by) === sign)) {
          if (isOpen) event.preventDefault();
          return;
        }
        win.clearTimeout(stroke?.timer);
        start(row);
        stroke = { row, sign, wide: reachOf(row, sign).wide, at: now(row), speed: 0, time };
      }
      event.preventDefault();
      stroke.time = time;
      win.clearTimeout(stroke.timer);
      if (stroke.done) return;
      stroke.timer = win.setTimeout(endStroke, PAUSE);
      const { row, sign, wide } = stroke;
      const at = Math.min(wide, Math.max(0, (stroke.at + by) * sign));
      stroke.at = at * sign;
      stroke.speed = (by * sign) / 16;
      write(row, stroke.at);
      // At an end it has done what it can. What is left of it means nothing.
      if (at && at < wide) return;
      stroke.done = true;
      settle(row, stroke.at);
    },
    { signal, passive: false },
  );
  function endStroke() {
    const { row, sign, wide, at, speed, done } = stroke!;
    if (done || press) return;
    stroke!.done = true;
    const opens = (speed > 0.5 && abs(at) > 24) || (speed > -0.2 && abs(at) > wide * 0.4);
    settle(row, opens ? sign * wide : 0);
  }

  // ---- What else closes it.
  const capture = { signal, capture: true };
  doc.addEventListener(
    'pointerdown',
    (event) => press?.held || event.composedPath().includes(list) || close(),
    capture,
  );
  // The document hears nothing of what scrolls inside of a shadow root.
  for (const root of new Set([doc, list.getRootNode()]))
    root.addEventListener(
      'scroll',
      ({ target }) => press || !(target as Node).contains(list) || close(),
      { ...capture, passive: true },
    );
  // Escape puts it back, and leaves the dialog alone that it stands in.
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !open) return;
      event.preventDefault();
      const row = open;
      close();
      letGo(row);
    },
    capture,
  );

  // ---- The buttons of a row are one stop, as in every toolbar.
  const stopsOf = (root: Element) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('a[href], button, input, select')).filter(
      (one) => !one.disabled && !one.closest('[popover]'),
    );
  const lent = new WeakMap<Element, Set<string>>();
  /** For what the page does not say itself. */
  function lend(element: Element, name: string, value: string) {
    const names = lent.get(element) ?? new Set();
    if (element.hasAttribute(name) && !names.has(name)) return;
    element.setAttribute(name, value);
    lent.set(element, names.add(name));
  }
  function ready(li: HTMLElement) {
    const bar = li.querySelector<HTMLElement>(ACTIONS);
    if (!bar) return;
    lend(bar, 'role', 'toolbar');
    const name = li.querySelector('[data-part="content"] strong')?.textContent.trim();
    if (!bar.hasAttribute('aria-labelledby'))
      lend(bar, 'aria-label', word(list, 'actionsLabel', { name }));
    const stops = stopsOf(bar);
    const current = stops.find((one) => one.getAttribute('tabindex') === '0') ?? stops[0];
    for (const one of stops) lend(one, 'tabindex', one === current ? '0' : '-1');
  }
  list.addEventListener(
    'keydown',
    (event) => {
      const bar = (event.target as HTMLElement).closest('[data-part="actions"]');
      if (!bar || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const stops = stopsOf(bar);
      const at = stops.indexOf(event.target as HTMLButtonElement);
      if (at < 0) return;
      const on = isLtr() ? 1 : -1;
      const ways: Record<string, number> = {
        ArrowRight: at + on,
        ArrowLeft: at - on,
        Home: 0,
        End: -1,
      };
      const to = ways[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const next = stops.at(to % stops.length)!;
      for (const one of stops) one.tabIndex = one === next ? 0 : -1;
      next.focus();
    },
    { signal },
  );

  // ---- The focus of a row that leaves goes to the same place in the next one.
  let held: { li: HTMLElement; at: number; tag: string; value: string | undefined } | undefined;
  function keep(target: Element | null) {
    const li = rowOf(target);
    if (!li) return;
    const { localName: tag, value } = target as HTMLButtonElement;
    held = { li, at: here().indexOf(li), tag, value };
    if (!press && target!.matches(':focus-visible')) close();
  }
  list.addEventListener('focusin', (event) => keep(event.target as Element), { signal });
  // A key can have been quicker than this script.
  keep(focusedIn(list));
  list.addEventListener(
    'focusout',
    () =>
      // Chrome says it just before it takes something out, and Safari does not say it then.
      queueMicrotask(() => {
        if (held?.li.isConnected && !list.contains(focusedIn(list))) held = undefined;
      }),
    { signal },
  );
  function keepFocus() {
    if (!held) return;
    const rows = here();
    if (rows.includes(held.li)) return void (held.at = rows.indexOf(held.li));
    const { at, tag, value } = held;
    held = undefined;
    const active = focusedIn(list);
    if (active && active !== doc.body) return;
    // A filter can have hidden some of them.
    const isSeen = (row: HTMLElement) => row.checkVisibility();
    const next = rows.slice(at).find(isSeen) ?? rows.findLast(isSeen);
    if (!next) {
      lend(list, 'tabindex', '-1');
      return list.focus({ preventScroll: true });
    }
    const stops = stopsOf(next);
    const same = stops.find((one) => one.localName === tag && one.value === value) ?? stops[0];
    same?.focus({ preventScroll: true });
    if (same?.matches(':focus-visible')) next.scrollIntoView({ block: 'nearest' });
  }

  // ---- Rows come and go, whoever does it: the page, React or this.
  function goes(li: HTMLElement) {
    const row = known.get(li);
    if (!row || isHere(li)) return;
    const { followers, goal } = row;
    if (followers) left.push({ li, followers, side: Math.sign(goal) });
    if (left.length > 10) left.shift();
    row.followers = undefined;
    row.gone = true;
    letGo(row);
    // Nobody sees it here any more. The page can put it into another list.
    if (li.parentElement !== list) undress(row);
  }
  function comes(li: HTMLElement, isAlone: boolean) {
    const row = known.get(li);
    if (row) undress(row);
    ready(li);
    const rows = here();
    const next = rows[rows.indexOf(li) + 1];
    let at = left.findLastIndex((one) => one.li === li);
    // React makes a new one, which is known by its place.
    if (at < 0 && isAlone)
      at = left.findLastIndex(({ followers }) => followers.find(isHere) === next);
    if (at < 0) return;
    const [{ side }] = left.splice(at, 1);
    const from = { translate: side * ASIDE + 'px 0' };
    if (side && isAlone && !byKey() && !isStill(list))
      play(
        li.firstElementChild!,
        [from, {}],
        timeOf(style.transitionDuration),
        curveOf(style, 'ease-settle'),
      );
  }
  // It hears of a change first, and a row that comes back is no longer one that leaves.
  glideRows(list, {
    rowsOf: () => Array.from(list.children) as HTMLElement[],
    box: list,
    ground: (li) => ({ element: li.firstElementChild! }),
    leaves(li) {
      const row = known.get(li);
      // After a key it is gone, also when a server had to answer first.
      if (row?.keyed) return undefined;
      // Somebody sees first what the hand has done.
      return row?.goal ? SEEN : 0;
    },
    signal,
  });
  const changes = new win.MutationObserver((all) => {
    const own = all.filter(({ target }) => target === list);
    const isRow = (node: Node): node is HTMLElement =>
      node.nodeType === 1 && isHere(node as HTMLElement);
    const went = new Set(own.flatMap(({ removedNodes }) => Array.from(removedNodes)));
    for (const node of went) goes(node as HTMLElement);
    const came = new Set(own.flatMap(({ addedNodes }) => Array.from(addedNodes).filter(isRow)));
    // One that only stands somewhere else now stays as it is, also under a hand.
    for (const li of came)
      if (!went.has(li) || known.get(li)?.gone !== false) comes(li, came.size === 1);
    // The page has other buttons for a row now.
    for (const li of new Set(all.map(({ target }) => rowOf(target))))
      if (li && !came.has(li)) ready(li);
    if (all.some(({ type, target }) => type === 'attributes' && target === list))
      here().forEach(ready);
    if (own.length) keepFocus();
  });
  here().forEach(ready);
  changes.observe(list, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['disabled', 'data-actions-label'],
  });
  const stopTips = attachTips(list, {
    selector: '[data-part="actions"]:not([data-tips]) > button[aria-label]',
  });
  return () => {
    life.abort();
    changes.disconnect();
    stopTips();
    win.clearTimeout(stroke?.timer);
    list.removeAttribute('data-dragging');
    for (const li of here()) {
      const row = known.get(li);
      if (row) undress(row);
    }
    for (const element of [list, ...list.querySelectorAll('[role="toolbar"], [tabindex]')])
      for (const name of lent.get(element) ?? []) element.removeAttribute(name);
  };
}
