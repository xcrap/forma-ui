import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import { curveOf, play, timeOf } from '../motion.js';
import { part } from '../part.js';
import { scrollStep } from './edge-scroll.js';
import { clockOf, seen, type Span } from './week-layout.js';
import type { Planner } from './week-planner.js';

interface Target {
  column: HTMLElement;
  li?: HTMLLIElement | undefined;
  isEdge?: boolean;
}
interface Press extends Target {
  x: number;
  y: number;
  at: number;
  life: AbortController;
  byTouch?: boolean;
  isOn?: boolean;
  isMoved?: boolean;
  timer?: number;
}
/** An event that has been picked up, and the slot that waits for it. */
interface Move {
  li: HTMLLIElement;
  slot: HTMLElement;
  home: HTMLElement;
  column: HTMLElement;
  grip: { x: number; y: number };
  wide: number;
  /** When it was, and how far it is drawn from there, because of the hours on show. */
  before: Span;
  shift: number;
  start: number;
}
/** An edge that is pulled. A new event has no `before`. */
interface Pull {
  li: HTMLLIElement;
  column: HTMLElement;
  /** Where the other edge is, and how far the hand is from this one, in minutes. */
  anchor: number;
  shift: number;
  before?: Span;
  /** The times that it was given last. Others are from the page. */
  given?: Span;
}

/** A finger that rests this long means the event and not the page. */
const HOLD = 350;
/** A finger that moves this far before that is scrolling. */
const SLACK = 8;
/** A mouse that moves this far is dragging. */
const REACH = 4;
/** How strongly an edge keeps to the steps while it is pulled, from 0 to 1. */
const PULL = 0.8;
/** How long an event waits at the side before the next days come, and how close to it that is. */
const WAIT = 620;
const AGAIN = 880;
const SIDE = 14;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * Pick up an event, pull its lower edge, or pull a new one out of an empty place: with a mouse, a pen
 * or a finger that rests first. The event itself follows the hand, and the others make room for it.
 */
export function bindWeekDrag(planner: Planner) {
  const { root, scroller, signal, hours, view, places, listOf } = planner;
  const { from, to, step } = hours;
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const style = win.getComputedStyle(root);
  let press: Press | undefined;
  let drag: Move | undefined;
  let pull: Pull | undefined;
  let frame: number | undefined;
  let dirty = false;
  let since: number | undefined;

  const firstList = () => listOf(planner.inView()[0]);
  const timeAt = (y: number) => {
    const { top, height } = firstList().getBoundingClientRect();
    return from + ((y - top) / height) * (to - from);
  };
  const snap = (minutes: number) => Math.round(minutes / step) * step;
  const isNear = (one: number, other: number) => Math.abs(one - other) < step / 2;
  // An edge is slow on a step and quick between two, so the hand feels the quarters.
  const magnet = (minutes: number) =>
    minutes - ((step * PULL) / (2 * Math.PI)) * Math.sin((2 * Math.PI * minutes) / step);
  function columnAt(x: number) {
    let least = Infinity;
    let best: HTMLElement | undefined;
    for (const column of planner.inView()) {
      const { left, right } = column.getBoundingClientRect();
      const away = Math.max(left - x, x - right, 0);
      if (away < least) [least, best] = [away, column];
    }
    return best!;
  }
  /** Where an event is seen now. Its next way starts there. */
  const note = (li: HTMLElement, shadow?: string) =>
    places.set(li.dataset.event!, { box: planner.placeOf(li.getBoundingClientRect()), shadow });
  const focus = (li: HTMLElement) => planner.boxOf(li)?.focus({ preventScroll: true });

  /* ---- Move */
  function lift(li: HTMLLIElement) {
    const { x, y } = press!;
    const was = li.getBoundingClientRect();
    for (const move of li.getAnimations({ subtree: true }))
      if (!('transitionProperty' in move)) move.cancel();
    const home = planner.columnOf(li);
    const before = planner.spanOf(li);
    const { start, end } = before;
    const slot = made(part(doc, 'li', 'slot'));
    slot.setAttribute('aria-hidden', 'true');
    const { kind } = li.dataset;
    Object.assign(slot.dataset, {
      start: clockOf(start),
      end: clockOf(end),
      ...(kind && { kind }),
    });
    // In the hand it has the width of a day. It shares again where it is put down.
    const wide = listOf(home).offsetWidth;
    const share = clamp((x - was.left) / was.width, 0, 1);
    const grip = { x: share * wide, y: y - was.top };
    const shift = start - seen(before, hours).start;
    drag = { li, slot, home, column: home, grip, wide, before, shift, start };
    li.dataset.held = '';
    li.popover = 'manual';
    li.showPopover();
    Object.assign(li.style, { inlineSize: wide + 'px', blockSize: was.height + 'px' });
    listOf(home).append(slot);
    root.dataset.busy = 'move';
    planner.lay(home);
    planner.near(start, end);
    follow();
    // It grows out of the width that it had.
    const left = x - grip.x;
    const duration = timeOf(style.transitionDuration) * 0.7;
    if (!duration || wide - was.width < 1) return;
    const easing = curveOf(style, 'ease-settle');
    const cut = (from: number, to: number) =>
      `rect(0 ${to}px ${was.height}px ${from}px round var(--_corner))`;
    play(
      li,
      { clipPath: [cut(was.left - left, was.right - left), cut(0, wide)] },
      duration,
      easing,
      {
        pseudoElement: '::before',
      },
    );
    play(
      planner.boxOf(li)!,
      { translate: [was.left - left + 'px', '0px'], clipPath: [cut(0, was.width), cut(0, wide)] },
      duration,
      easing,
    );
  }
  function follow() {
    dirty = false;
    const { li, grip, wide, before, shift, slot, column: old } = drag!;
    const { x, y } = press!;
    const column = columnAt(x - grip.x + wide / 2);
    const at = timeAt(y - grip.y) + shift;
    const long = before.end - before.start;
    // Another day alone leaves its time as it is, also between two steps.
    const start = isNear(at, before.start) ? before.start : planner.clampStart(snap(at), before);
    li.style.translate = `${x - grip.x}px ${y - grip.y}px`;
    if (column === old && start === drag!.start) return;
    Object.assign(drag!, { column, start });
    Object.assign(slot.dataset, { start: clockOf(start), end: clockOf(start + long) });
    if (column !== old) listOf(column).append(slot);
    planner.say(li, { start, end: start + long });
    planner.lay(old, column);
    planner.near(start, start + long);
  }
  /** Held at the side, it waits for the next days. */
  function turn(time: number) {
    const { left, right } = scroller.getBoundingClientRect();
    const side = press!.x < left + SIDE ? -1 : press!.x > right - SIDE ? 1 : 0;
    const way = planner.isRtl() ? -side : side;
    const goal = clamp(view.first + way * (view.count > 3 ? view.count : 1), 0, planner.limit());
    if (!way || goal === view.first) since = undefined;
    else if (time - (since ??= time) > WAIT) {
      since = time + AGAIN - WAIT;
      planner.look(goal);
    }
  }
  /** Out of the hand and back in its day, as the page has it. */
  function putBack() {
    const { li, slot, home } = drag!;
    drag = undefined;
    slot.remove();
    if (li.matches(':popover-open')) li.hidePopover();
    li.removeAttribute('popover');
    delete li.dataset.held;
    for (const name of ['inline-size', 'block-size', 'translate']) li.style.removeProperty(name);
    planner.say(li, planner.spanOf(li));
    for (const move of li.getAnimations({ subtree: true }))
      if (!('transitionProperty' in move)) move.cancel();
    return home;
  }
  function drop(isCancelled?: boolean) {
    if (!isCancelled) follow();
    const { li, column, start, before } = drag!;
    const end = start + before.end - before.start;
    note(li, win.getComputedStyle(li).boxShadow);
    putBack();
    focus(li);
    if (isCancelled || !planner.moveTo(li, column, { start, end })) planner.refresh();
  }

  /* ---- Make longer, and make */
  /** What the page gives the one in the hand meanwhile is what it has before the hand lets go. */
  function heed() {
    const { li, before, given = before } = pull!;
    const now = planner.spanOf(li);
    if (!before || (now.start === given!.start && now.end === given!.end)) return;
    Object.assign(pull!, { before: now, given: now, anchor: now.start });
  }
  function grab(li: HTMLLIElement, rest: Omit<Pull, 'li'>) {
    pull = { li, ...rest };
    li.dataset.sizing = '';
    root.dataset.busy = 'size';
    stretch();
  }
  function stretch() {
    dirty = false;
    heed();
    const { li, column, anchor, shift, before } = pull!;
    const raw = clamp(timeAt(press!.y) - shift, from, to);
    // A new one grows up as well as down from where it began.
    const isUp = !before && raw < anchor;
    const edge = isUp ? raw : Math.max(raw, anchor + step);
    const fixed = isUp ? anchor + step : anchor;
    const free = clamp(magnet(edge), from, to);
    planner.paint(li, '--_start', isUp ? free : fixed);
    planner.paint(li, '--_end', isUp ? fixed : free);
    const start = isUp ? snap(edge) : fixed;
    const end = isUp
      ? fixed
      : before && isNear(edge, Math.min(before.end, to))
        ? before.end
        : clamp(snap(edge), anchor + Math.min(step, to - anchor), to);
    pull!.given = { start, end };
    const now = planner.spanOf(li);
    if (now.start !== start || now.end !== end) {
      Object.assign(li.dataset, { start: clockOf(start), end: clockOf(end) });
      planner.say(li, { start, end });
      planner.lay(column);
    }
    planner.near(start, end);
  }
  function letGo(isCancelled?: boolean) {
    if (isCancelled) heed();
    else stretch();
    const { li, column, before } = pull!;
    const now = planner.spanOf(li);
    note(li);
    release();
    if (!before) {
      if (isCancelled) li.remove();
      planner.refresh();
      if (!isCancelled) planner.open(li);
      return;
    }
    focus(li);
    if (isCancelled || !planner.moveTo(li, column, now)) planner.refresh();
  }
  /** What is there is what the page says, until it agrees. */
  function release() {
    const { li, before } = pull!;
    pull = undefined;
    delete li.dataset.sizing;
    li.style.removeProperty('--_start');
    li.style.removeProperty('--_end');
    if (before)
      Object.assign(li.dataset, { start: clockOf(before.start), end: clockOf(before.end) });
  }

  /* ---- The hand */
  function targetOf(target: EventTarget | null): Target | undefined {
    const element = target as HTMLElement;
    const li = element.closest?.<HTMLLIElement>('li[data-start]') ?? undefined;
    const list = element.closest?.<HTMLElement>('ul');
    if (!list?.matches('[data-part="columns"] > section > ul') || planner.isFixed) return;
    if (element.closest('textarea')) return;
    const isEdge = Boolean(element.closest('[data-part="edge"]'));
    if (li && (!planner.isMovable(li) || (planner.isOpen(li) && !isEdge))) return;
    return { li, column: list.parentElement!, isEdge };
  }
  function begin() {
    const { column, isEdge, y, byTouch } = press!;
    const id = press!.li?.dataset.event;
    planner.closeEditor();
    // Its name is in the page now, which can have drawn it anew.
    const li = id ? planner.find(id) : undefined;
    if (id && !li) return forget();
    press!.isOn = true;
    frame = win.requestAnimationFrame(watch);
    if (li && !isEdge) return lift(li);
    if (li) {
      const span = planner.spanOf(li);
      // The edge keeps its distance to the hand, from where it is seen.
      const shift = timeAt(y) - Math.min(span.end, to);
      return grab(li, { column, anchor: span.start, shift, before: span });
    }
    const long = byTouch ? 60 : step;
    const anchor = clamp(Math.floor(timeAt(y) / step) * step, from, to - long);
    const shift = byTouch ? timeAt(y) - anchor - long : 0;
    grab(planner.draft(column, { start: anchor, end: anchor + long }), { column, anchor, shift });
  }
  /** Pointer, touch and scroll events can all arrive before a single paint. */
  function watch(time: number) {
    const held = (drag ?? pull)?.li;
    if (!held || !press) return;
    frame = win.requestAnimationFrame(watch);
    // The page can have taken it away.
    if (!held.isConnected) return end(true);
    if (drag) turn(time);
    const scroll = scrollStep(root, press.x, press.y);
    if (scroll) {
      const { box, down, over } = scroll;
      box.scrollBy({ top: down, left: over, behavior: 'instant' });
    }
    if (!dirty && !scroll) return;
    if (drag) follow();
    else stretch();
  }
  function forget() {
    win.clearTimeout(press?.timer);
    press?.life.abort();
    press = undefined;
  }
  /** Returns whether something was in the hand. */
  function end(isCancelled?: boolean) {
    const wasOn = Boolean(drag ?? pull);
    if (!wasOn) return (forget(), false);
    win.cancelAnimationFrame(frame!);
    since = undefined;
    delete root.dataset.busy;
    const isLost = !(drag ?? pull)!.li.isConnected;
    // Both still ask where the hand is.
    if (drag) {
      if (isLost) putBack();
      else drop(isCancelled);
    } else if (isLost) pull = undefined;
    else letGo(isCancelled);
    forget();
    planner.near();
    planner.settle();
    return true;
  }
  function start(target: Target, x: number, y: number, at: number) {
    press = { ...target, x, y, at, life: new AbortController() };
    return press.life.signal;
  }
  const moveTo = (x: number, y: number) => {
    Object.assign(press!, { x, y, isMoved: true });
    dirty = true;
  };

  scroller.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch' || event.button || event.ctrlKey || press) return;
      const target = targetOf(event.target);
      if (!target) return;
      const { clientX, clientY, pointerId } = event;
      const options = { signal: start(target, clientX, clientY, event.timeStamp) };
      const mine = (other: PointerEvent) => other.pointerId === pointerId && press;
      doc.addEventListener(
        'pointermove',
        (move) => {
          if (!mine(move)) return;
          // The button went up somewhere else.
          if (!move.buttons) return end(true);
          const { clientX: x, clientY: y } = move;
          if (!press!.isOn) {
            if (Math.hypot(x - press!.x, y - press!.y) < REACH) return;
            begin();
          }
          if (press) moveTo(x, y);
        },
        options,
      );
      doc.addEventListener(
        'pointerup',
        (up) => mine(up) && !up.button && end() && ignoreClick(),
        options,
      );
      doc.addEventListener('pointercancel', (gone) => mine(gone) && end(true), options);
    },
    { signal },
  );
  /** The end of a drag is not a click on what is under it. */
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
  // Safari selects the text that an event passes over.
  doc.addEventListener('selectstart', (event) => press?.isOn && event.preventDefault(), { signal });
  scroller.addEventListener(
    'dragstart',
    (event) => targetOf(event.target) && event.preventDefault(),
    { signal },
  );
  scroller.addEventListener(
    'dblclick',
    (event) => {
      const target = targetOf(event.target);
      if (!target || target.li) return;
      const start = clamp(Math.floor(timeAt(event.clientY) / 30) * 30, from, to - 60);
      planner.open(planner.draft(target.column, { start, end: start + 60 }));
    },
    { signal },
  );

  scroller.addEventListener(
    'touchstart',
    (event) => {
      // A pen is a pointer first and then touches too. From there on it is a finger.
      if (!press?.byTouch && !press?.isOn) forget();
      if (press || event.touches.length > 1) return void (press && end(true));
      const target = targetOf(event.target);
      if (!target) return;
      const { clientX, clientY } = event.touches[0];
      // A tap near a short event opens it. A finger that rests there makes a new one.
      const box = target.li?.getBoundingClientRect();
      if (box && !target.isEdge && (clientY < box.top || clientY > box.bottom)) delete target.li;
      start(target, clientX, clientY, event.timeStamp);
      press!.byTouch = true;
      // The edge is there for nothing else, so it needs no rest.
      if (target.isEdge) {
        event.preventDefault();
        begin();
      } else press!.timer = win.setTimeout(begin, HOLD);
    },
    { signal, passive: false },
  );
  scroller.addEventListener(
    'touchmove',
    (event) => {
      if (!press?.byTouch) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const isFar = Math.hypot(x - press.x, y - press.y) > SLACK;
      if (!press.isOn) return void (isFar && forget());
      // On a busy page the rest can end before a move that came first is heard. That was a scroll, and
      // one that the browser has begun cannot be stopped.
      const isEarly = !press.isEdge && event.timeStamp - press.at < HOLD;
      if (!event.cancelable || (isEarly && isFar)) return void end(true);
      event.preventDefault();
      moveTo(x, y);
    },
    { signal, passive: false },
  );
  scroller.addEventListener(
    'touchend',
    (event) => {
      if (!press?.byTouch) return;
      const { li, isEdge, isMoved } = press;
      // It was held, not tapped.
      if (end() && event.cancelable) event.preventDefault();
      // On the edge a tap is no click, and still means the event.
      if (li && isEdge && !isMoved) planner.open(li);
    },
    { signal },
  );
  scroller.addEventListener('touchcancel', () => press?.byTouch && end(true), { signal });

  scroller.addEventListener(
    'contextmenu',
    (event) => {
      if (press?.byTouch || press?.isOn) return event.preventDefault();
      const li = targetOf(event.target)?.li;
      if (!li || (event.target as HTMLElement).closest('textarea')) return;
      event.preventDefault();
      // A key has no place of its own, so the menu opens at the event.
      const isHand = !byKey() && event.button === 2;
      const show = () =>
        planner.showMenu(li, isHand ? { x: event.clientX, y: event.clientY } : undefined);
      if (!event.buttons) return show();
      // In Safari the button that goes up again would close the menu at once.
      const release = () => win.setTimeout(show);
      doc.addEventListener('pointerup', release, { signal, once: true });
    },
    { signal },
  );

  // Escape belongs to what is in the hand and not to a dialog around the days.
  win.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !press?.isOn) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const { byTouch } = press;
      end(true);
      // The button is still down. Letting go of it later should not click what is under it.
      if (!byTouch)
        doc.addEventListener('pointerup', ignoreClick, { capture: true, once: true, signal });
    },
    { signal, capture: true },
  );
  win.addEventListener('blur', () => press?.isOn && end(true), { signal });
  doc.addEventListener('scroll', () => (dirty = true), { signal, capture: true, passive: true });

  return {
    isOn: () => Boolean(drag ?? pull),
    /** While something is in the hand, a change of the page waits until it is put down. */
    follow() {
      const held = (drag ?? pull)?.li;
      if (held && !held.isConnected) end(true);
      return Boolean(drag ?? pull);
    },
    stop() {
      if (drag) putBack();
      if (pull) release();
      win.cancelAnimationFrame(frame!);
      delete root.dataset.busy;
      forget();
    },
  };
}
