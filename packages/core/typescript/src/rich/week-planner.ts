import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import type { Detail, PlannerChange, PlannerEvent } from '../events.js';
import { focusedIn } from '../focus.js';
import { localeOf } from '../locale.js';
import { curveOf, play, timeOf } from '../motion.js';
import { moveNode } from '../move.js';
import { part } from '../part.js';
import { retry } from '../retry.js';
import { attachTips } from '../tips.js';
import { notifyUndo } from '../undo.js';
import { speak } from '../voice.js';
import { word } from '../words.js';
import { bindWeekDrag } from './week-drag.js';
import type { Editor } from './week-edit.js';
import {
  clockOf,
  dayAfter,
  isDayShown,
  lanesOf,
  minutesOf,
  opensWeek,
  seen,
  weekdayOf,
  weekLike,
  weekText,
  type Span,
  type WeekText,
} from './week-layout.js';

/** A place in the columns, in pixels from where the first one begins. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
interface Place {
  box: Box;
  /** The way that it is still on. */
  trip?: { from: Box; run: Animation } | undefined;
  /** The shadow that it had in the hand, which fades on its way down. */
  shadow?: string | undefined;
}
/** Another text in the same node. Without one for a moment, `:empty` would style the whole page anew. */
function write(element: HTMLElement, words: string) {
  const text = element.firstChild as Text | null;
  if (!text) element.textContent = words;
  else if (text.data !== words) text.data = words;
}
/** What the parts of a planner do for each other. */
export interface Planner {
  root: HTMLElement;
  scroller: HTMLElement;
  signal: AbortSignal;
  hours: { from: number; to: number; step: number };
  text: WeekText;
  view: { first: number; count: number };
  places: Map<string, Place>;
  isFixed: boolean;
  isRtl(): boolean;
  columns(): HTMLElement[];
  columnOf(li: HTMLElement): HTMLElement;
  listOf(column: HTMLElement): HTMLUListElement;
  inView(): HTMLElement[];
  boxOf(li: HTMLElement): HTMLElement | null;
  spanOf(li: HTMLElement): Span;
  eventOf(li: HTMLElement): PlannerEvent;
  isMovable(li: HTMLElement): boolean;
  nameOf(li: HTMLElement): string;
  setName(li: HTMLElement, name: string): void;
  titleOf(column: HTMLElement): string;
  kinds(): { kind: number; name: string }[];
  placeOf(box: DOMRect): Box;
  /** Where an event comes to rest, in the window. */
  restOf(id: string): DOMRect;
  say(li: HTMLElement, span: Span): void;
  lay(...columns: HTMLElement[]): void;
  refresh(): void;
  near(...minutes: number[]): void;
  look(at: number): void;
  limit(): number;
  settle(): void;
  paint(node: HTMLElement, name: string, value: string | number): void;
  draft(column: HTMLElement, span: Span): HTMLLIElement;
  open(li: HTMLLIElement): void;
  ask(
    type: PlannerChange['type'],
    event: PlannerEvent,
    options?: { before?: PlannerEvent; isUndo?: boolean },
  ): void;
  clampStart(minutes: number, span: Span): number;
  moveTo(li: HTMLElement, column: HTMLElement, span: Span): boolean;
  find(id: string): HTMLLIElement | undefined;
  closeEditor(): void;
  isOpen(li?: HTMLElement): boolean;
  showMenu(li: HTMLLIElement, at?: { x: number; y: number }): void;
}
type PlannerEventName = 'before-events-change' | 'events-change' | 'event-open' | 'days-change';

const loadEditor = retry(() => import('./week-edit.js'));
const sides = ['left', 'top', 'width', 'height'] as const;
let sequence = 0;

const isEvent = (node: Element): node is HTMLLIElement =>
  node.matches('li[data-start]:not([data-gone])');
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/**
 * Some days side by side with their hours going down. The page is the truth: the attributes of an
 * event say when it is, and the day that it stands in says which one. Whoever changes them, a hand,
 * the page or React, the events are laid out anew and go to their places.
 */
export function enhanceWeekPlanner(root: HTMLElement) {
  const scroller = root.querySelector<HTMLElement>('[data-part="columns"]')!;
  if (!scroller?.querySelector(':scope > section > ul')) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const style = win.getComputedStyle(root);
  const locale = localeOf(root);
  const text = weekText(locale, root.dataset.hourCycle);
  const week = weekLike(locale, root.dataset.weekStart);
  const from = minutesOf(root.dataset.from);
  const to = minutesOf(root.dataset.to) || 1440;
  const hours = { from, to, step: Number(root.dataset.step) || 15 };
  const isFixed = root.hasAttribute('data-readonly');
  const prefix = 'forma-week-' + ++sequence;

  const columns = () =>
    Array.from(scroller.children).filter(
      (one): one is HTMLElement => one.localName === 'section' && Boolean(one.querySelector('ul')),
    );
  const listOf = (column: HTMLElement) => column.querySelector('ul')!;
  const columnOf = (node: HTMLElement) => node.closest<HTMLElement>('section')!;
  const headOf = (column: HTMLElement) => column.querySelector<HTMLElement>('h2, h3, h4, h5');
  const eventsIn = (column: HTMLElement) => Array.from(listOf(column).children).filter(isEvent);
  const find = (id: string) =>
    Array.from(scroller.querySelectorAll<HTMLLIElement>('li[data-event]:not([data-gone])')).find(
      (li) => li.dataset.event === id,
    );
  const isRtl = () => style.direction === 'rtl';
  const paint = (node: HTMLElement, name: string, value: string | number) => {
    if (node.style.getPropertyValue(name) !== String(value))
      node.style.setProperty(name, String(value));
  };
  const send = (
    name: PlannerEventName,
    detail: Detail<`fui:${PlannerEventName}`>,
    cancelable = false,
  ) => root.dispatchEvent(new CustomEvent('fui:' + name, { bubbles: true, cancelable, detail }));

  /* ---- An event */
  const spanOf = ({ dataset }: HTMLElement): Span => ({
    start: minutesOf(dataset.start),
    end: minutesOf(dataset.end),
  });
  const boxOf = (li: HTMLElement) =>
    li.querySelector<HTMLElement>(':scope > :is(button, a, span):not([data-part])');
  /** One that can be changed here is a button, and the page has not locked it. */
  const isMovable = (li: HTMLElement) =>
    !isFixed && !li.hasAttribute('data-locked') && boxOf(li)?.localName === 'button';
  const namesIn = (li: HTMLElement) =>
    Array.from(boxOf(li)?.childNodes ?? []).filter(
      (node) => !(node as Element).matches?.('small, [data-part]'),
    );
  const nameOf = (li: HTMLElement) =>
    namesIn(li)
      .map((node) => node.textContent)
      .join('')
      .trim();
  function setName(li: HTMLElement, name: string) {
    if (nameOf(li) === name) return;
    const [first, ...rest] = namesIn(li);
    for (const node of rest) node.textContent = '';
    if (first) first.textContent = name;
    else boxOf(li)!.prepend(name);
  }
  function eventOf(li: HTMLElement): PlannerEvent {
    const { event, kind } = li.dataset;
    const { start, end } = spanOf(li);
    const { date, column } = columnOf(li).dataset;
    return {
      id: event!,
      name: nameOf(li),
      ...(date && { day: date }),
      ...(column && { column }),
      start: clockOf(start),
      end: clockOf(end),
      ...(kind && { kind: Number(kind) }),
    };
  }
  const kinds = () =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-part="kinds"] > [data-kind]'), (item) => ({
      kind: Number(item.dataset.kind),
      name: item.textContent.trim(),
    }));
  const timeIn = (box: HTMLElement | null) =>
    box?.querySelector<HTMLElement>(':scope > [data-part="time"]');
  /** What the page need not write: when it is in the words of its language, its kind, and an edge. */
  function dress(li: HTMLLIElement) {
    const box = boxOf(li);
    li.dataset.event ||= prefix + '-' + ++sequence;
    if (!box) return;
    if (!timeIn(box)) {
      const time = made(part(doc, 'small', 'time'));
      time.append('', doc.createElement('span'));
      box.append(time);
    }
    say(li, spanOf(li));
    const name = kinds().find(({ kind }) => String(kind) === li.dataset.kind)?.name;
    let about = box.querySelector<HTMLElement>(':scope > [data-part="kind"]');
    if (name && !about) box.append((about = made(part(doc, 'span', 'kind'))));
    if (about && name && about.textContent !== name) about.textContent = name;
    if (!name && about?.hasAttribute('data-made')) about.remove();
    const oldEdge = li.querySelector('[data-part="edge"]');
    // The page can lock it at any time.
    if (!isMovable(li)) {
      if (box.getAttribute('aria-describedby') === hint.id) box.removeAttribute('aria-describedby');
      return oldEdge?.remove();
    }
    box.setAttribute('aria-describedby', hint.id);
    if (oldEdge) return;
    const edge = made(part(doc, 'span', 'edge'));
    edge.setAttribute('aria-hidden', 'true');
    li.append(edge);
  }
  /** Write a time on an event, its own or the one that it would get. */
  function say(li: HTMLElement, span: Span) {
    const time = timeIn(boxOf(li));
    // The page can say it in other words.
    if (!time?.lastElementChild) return;
    // The spaces part the words for who hears them.
    const [start, end] = text.span(span);
    const first = time.firstChild as Text;
    if (first.data !== ` ${start} `) first.data = ` ${start} `;
    write(time.lastElementChild as HTMLElement, end);
  }
  function create({ id, name, start, end, kind }: PlannerEvent) {
    const li = doc.createElement('li');
    const box = doc.createElement('button');
    box.type = 'button';
    box.textContent = name;
    li.append(box);
    Object.assign(li.dataset, { event: id, start, end, ...(kind && { kind }) });
    return li;
  }
  /** Into the order of time, which is the order that a screen reader hears. */
  function seat(li: HTMLElement, column: HTMLElement) {
    const { start } = spanOf(li);
    const next = eventsIn(column).find(
      (one) => one !== li && one.dataset.part !== 'slot' && spanOf(one).start > start,
    );
    if (li.parentElement !== listOf(column) || li.nextElementSibling !== (next ?? null))
      moveNode(listOf(column), li, next);
  }
  const titleOf = (column: HTMLElement) => {
    const { date, column: id } = column.dataset;
    const head = headOf(column)?.firstChild?.textContent?.trim();
    return [date && text.day(date), (id || !date) && head].filter(Boolean).join(', ');
  };
  const timesOf = ({ start, end }: PlannerEvent) =>
    text.time(minutesOf(start)) + ' – ' + text.time(minutesOf(end));
  const when = (li: HTMLElement) => titleOf(columnOf(li)) + ', ' + timesOf(eventOf(li));

  /* ---- Where events stand, and the way there */
  const places = new Map<string, Place>();
  /** Where one is seen now, which is somewhere between two places while it is on its way. */
  function nowAt({ box, trip }: Place): Box {
    const share = trip?.run.effect?.getComputedTiming().progress;
    if (share == null) return box;
    const between = {} as Box;
    for (const side of sides)
      between[side] = trip!.from[side] + (box[side] - trip!.from[side]) * share;
    return between;
  }
  /** What is seen of an event in the window, as a place in the columns. */
  function placeOf({ left, top, width, height }: DOMRect): Box {
    const frame = scroller.getBoundingClientRect();
    const first = listOf(columns()[0]).getBoundingClientRect();
    return {
      left: left - frame.left - scroller.clientLeft + scroller.scrollLeft,
      top: top - first.top,
      width,
      height,
    };
  }
  function travel(li: HTMLElement, from: Box, to: Box, shadow?: string) {
    const duration = byKey() ? 0 : timeOf(style.transitionDuration);
    if (!duration) return;
    const easing = curveOf(style, 'ease-settle');
    const rtl = isRtl();
    const over = rtl ? from.left + from.width - to.left - to.width : from.left - to.left;
    const way = (frames: PropertyIndexedKeyframes, pseudoElement?: string) =>
      play(
        pseudoElement ? li : boxOf(li)!,
        frames,
        duration,
        easing,
        pseudoElement ? { pseudoElement } : {},
      );
    const run = play(
      li,
      {
        translate: [`${over}px ${from.top - to.top}px`, '0px 0px'],
        ...(shadow && { boxShadow: [shadow, '0 0 0 transparent'] }),
      },
      duration,
      easing,
    );
    // The ground is as large as the larger of the two and is cut to what shows, so nothing is laid
    // out on the way.
    const [wide, high] = [from.width - to.width, from.height - to.height];
    if (Math.abs(wide) >= 0.5 || Math.abs(high) >= 0.5) {
      const cut = (x: number, y: number) =>
        `inset(0 ${rtl ? 0 : Math.max(0, x)}px ${Math.max(0, y)}px ${rtl ? Math.max(0, x) : 0}px round var(--_corner))`;
      way(
        {
          insetInlineEnd: [-Math.max(0, wide) + 'px', -Math.max(0, wide) + 'px'],
          insetBlockEnd: [-Math.max(0, high) + 'px', -Math.max(0, high) + 'px'],
          clipPath: [cut(-wide, -high), cut(wide, high)],
        },
        '::before',
      );
      // The words have their new lines already, and show as far as the ground reaches.
      if (boxOf(li)) way({ clipPath: [cut(-wide, -high), cut(0, 0)] });
    }
    li.dataset.settling = shadow ? 'down' : '';
    run.finished
      .catch(() => {})
      .then(() => {
        if (places.get(li.dataset.event!)?.trip?.run === run) delete li.dataset.settling;
      });
    return run;
  }
  let datum: { column: HTMLElement; left: number } | undefined;
  /** Days that come before the others push them along, which is no way for an event to go. */
  function pushPlaces() {
    if (datum && !datum.column.isConnected) places.clear();
    const way = datum ? datum.column.offsetLeft - datum.left : 0;
    if (way)
      for (const { box, trip } of places.values()) {
        box.left += way;
        if (trip) trip.from.left += way;
      }
    const [column] = columns();
    datum = { column, left: column.offsetLeft };
  }
  /** Lay out some columns, and let the events go to their places from where they are seen. */
  function lay(some = columns()) {
    pushPlaces();
    const heads = listOf(some[0] ?? columns()[0]);
    const width = heads.offsetWidth;
    const minute = heads.offsetHeight / (to - from);
    const rtl = isRtl();
    const all = some.flatMap((column) => {
      const items = eventsIn(column).filter((li) => !li.hasAttribute('data-held'));
      const spans = items.map((li) => seen(spanOf(li), hours));
      const lanes = lanesOf(spans);
      const left = column.offsetLeft;
      return items.map((li, at) => {
        const { lane, wide } = lanes[at];
        const box: Box = {
          left: left + (rtl ? (width + 2) * (1 - lane - wide) : (width + 2) * lane),
          top: (spans[at].start - from) * minute + 1,
          width: (width + 2) * wide - 2,
          height: (spans[at].end - spans[at].start) * minute - 1,
        };
        return { li, lane, wide, box };
      });
    });
    for (const { li, lane, wide } of all) {
      paint(li, '--_lane', lane);
      paint(li, '--_wide', wide);
    }
    for (const { li, box } of all) {
      const id = li.dataset.event;
      // A slot has no name, and one that is pulled longer is with the hand.
      if (!id || li.hasAttribute('data-sizing')) continue;
      const old = places.get(id);
      const near = (one: Box) => sides.every((side) => Math.abs(one[side] - box[side]) < 0.5);
      if (old && !old.shadow && near(old.box) && !old.trip) continue;
      // One that is on its way to this place goes on, unless it is another element now.
      if (old?.trip && near(old.box) && trips.get(li) === old.trip.run) continue;
      const place: Place = { box };
      const now = old && nowAt(old);
      for (const move of li.getAnimations?.({ subtree: true }) ?? [])
        if (!('transitionProperty' in move)) move.cancel();
      delete li.dataset.settling;
      places.set(id, place);
      if (!now || (near(now) && !old.shadow)) continue;
      const run = travel(li, now, box, old.shadow);
      if (!run) continue;
      place.trip = { from: now, run };
      trips.set(li, run);
      run.finished.then(
        () => place.trip?.run === run && (place.trip = undefined),
        () => {},
      );
    }
  }
  const trips = new WeakMap<HTMLElement, Animation>();

  /* ---- What somebody asks for */
  // The page or React can draw the answer later, so it is looked for until it is there.
  const asked = new Map<string, { change: PlannerChange; isUndo?: boolean | undefined }>();
  const past: PlannerChange[] = [];
  const offers = new WeakMap<PlannerChange, ReturnType<typeof notifyUndo>>();
  let focusOn: string | undefined;
  /** What has the focus in its place. */
  let stand: HTMLElement | null | undefined;
  const hasFocus = () => {
    const active = focusedIn(root);
    return Boolean(active) && active !== doc.body;
  };
  /** The one to show once it has arrived, unless somebody goes to other days meanwhile. */
  let goTo: string | undefined;
  let ghost: { li: HTMLElement; column: HTMLElement } | undefined;

  function ask(
    type: PlannerChange['type'],
    event: PlannerEvent,
    { before, isUndo }: { before?: PlannerEvent | undefined; isUndo?: boolean } = {},
  ) {
    const change: PlannerChange = { type, ...event, ...(before && { before }) };
    const li = find(event.id);
    asked.set(event.id, { change, isUndo });
    focusOn = isUndo || li?.contains(focusedIn(root)) ? event.id : undefined;
    goTo = event.id;
    if (type === 'remove' && li) {
      // Whoever deletes one goes on to the next.
      if (focusOn) {
        const all = eventsIn(columnOf(li));
        const at = all.indexOf(li);
        focusOn = (all[at + 1] ?? all[at - 1])?.dataset.event ?? '';
      }
      if (!byKey()) ghost = { li: li.cloneNode(true) as HTMLElement, column: columnOf(li) };
    }
    const isYes = send('before-events-change', change, true);
    // A page can still do it a little later. After that it is not the answer to this.
    if (!isYes) forget(change, 1e4);
    // The one that was drawn by hand makes room for the real one, which is the page's.
    if (li?.hasAttribute('data-draft')) li.remove();
    if (isYes) apply(change);
    refresh();
    // Without a change of the page it was a no, and the event goes back.
    win.requestAnimationFrame(() => {
      if (signal.aborted) return;
      refresh();
      // One that was made here is gone with a no. Its button has the focus, until it comes after all.
      if (isYes || type !== 'add' || focusOn !== event.id || find(event.id) || hasFocus()) return;
      stand = root.querySelector<HTMLElement>('[data-part="add"]');
      stand?.focus({ preventScroll: true });
      focusOn = event.id;
    });
  }
  const forget = (change: PlannerChange, wait: number) =>
    win.setTimeout(() => {
      if (asked.get(change.id)?.change === change) asked.delete(change.id);
    }, wait);
  // React knows when its page has answered, and draws the answer at once.
  root.addEventListener(
    'fui:answered',
    (event) => {
      if (event.target === root) forget((event as CustomEvent<PlannerChange>).detail, 1e3);
    },
    { signal },
  );
  /** Do it, unless the page does that itself. */
  function apply({ type, before: _, ...event }: PlannerChange) {
    let li = find(event.id);
    // The page has taken it away since.
    if (!li && type !== 'add') return;
    const column = columns().find(
      ({ dataset }) => dataset.date === event.day && dataset.column === event.column,
    );
    if (type === 'remove' || !column) return li?.remove();
    li ??= create(event);
    Object.assign(li.dataset, { start: event.start, end: event.end });
    if (event.kind) li.dataset.kind = String(event.kind);
    else delete li.dataset.kind;
    setName(li, event.name);
    seat(li, column);
  }
  const aspects = ['name', 'day', 'column', 'start', 'end', 'kind'] as const;
  const isSame = (one: PlannerEvent, other: PlannerEvent) =>
    aspects.every((key) => one[key] === other[key]);
  /** Say what has been asked for and is there now. Returns the last one. */
  function arrive() {
    let last: HTMLLIElement | undefined;
    for (const [id, { change, isUndo }] of asked) {
      const { type, name } = change;
      const li = find(id);
      if (type === 'remove' ? li : !li || !isSame(eventOf(li), change)) continue;
      asked.delete(id);
      if (!isUndo) past.push(change);
      send('events-change', change);
      const label = { add: 'addedLabel', move: 'changedLabel', resize: 'changedLabel' }[
        type as 'add'
      ];
      if (li && label) speak(boxOf(li)!, word(root, label, { name, when: when(li) }));
      if (li && goTo === id) reveal(id);
      last = li;
      if (type !== 'remove' || isUndo || root.dataset.undo === 'none') continue;
      const undo = () => takeBack(change);
      offers.set(
        change,
        notifyUndo(word(root, 'deletedLabel', { name }), {
          undo,
          label: word(root, 'undoLabel'),
          success: word(root, 'changedLabel', { name, when: timesOf(change) }),
        }),
      );
    }
    if (past.length > 50) past.shift();
    return last;
  }
  /** A change backwards. It asks the page as any other does. */
  function takeBack(change: PlannerChange) {
    if (!past.includes(change)) return;
    past.splice(past.indexOf(change), 1);
    const { type, before, ...event } = change;
    if (type === 'add') return ask('remove', event, { isUndo: true });
    if (type === 'remove') return ask('add', event, { isUndo: true });
    // Only what it has changed. The page can have changed the rest since.
    const li = find(event.id);
    const now = li ? eventOf(li) : event;
    const old = Object.fromEntries(
      aspects.filter((key) => before![key] !== event[key]).map((key) => [key, before![key]]),
    );
    ask(type, { ...now, ...old }, { before: now, isUndo: true });
  }

  /* ---- The whole, after any change */
  function refresh() {
    if (drag.follow()) {
      columns().forEach(dressColumn);
      return keepPlace();
    }
    for (const column of columns()) {
      dressColumn(column);
      for (const li of eventsIn(column)) dress(li);
    }
    keepView();
    lay();
    for (const id of places.keys()) if (!find(id)) places.delete(id);
    const arrived = arrive();
    if (ghost) fadeOut(ghost);
    ghost = undefined;
    const active = focusedIn(root);
    if (focusOn !== undefined && (!hasFocus() || active === stand)) {
      const li = find(focusOn);
      const next = li
        ? boxOf(li)
        : !focusOn && root.querySelector<HTMLElement>('[data-part="add"]');
      if (next) next.focus({ preventScroll: true });
    } else if (active && arrived && byKey() && active === boxOf(arrived))
      // What a narrow one says beside it is about the new time.
      active.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
    editor?.follow();
    observer.takeRecords();
  }
  /** A picture of it fades where it was, while the others already take its room. */
  function fadeOut({ li, column }: { li: HTMLElement; column: HTMLElement }) {
    if (find(li.dataset.event!) || !column.isConnected) return;
    made(li).setAttribute('data-gone', '');
    li.setAttribute('aria-hidden', 'true');
    li.inert = true;
    listOf(column).append(li);
    play(li, { opacity: [1, 0] }, timeOf(style.transitionDuration, 1) || 100, 'ease', {
      fill: 'forwards',
    })
      .finished.catch(() => {})
      .then(() => li.remove());
  }
  // Whoever goes somewhere else meanwhile stays there.
  for (const type of ['pointerdown', 'focusin'] as const)
    doc.addEventListener(type, ({ isTrusted }) => void (isTrusted && (focusOn = undefined)), {
      signal,
      capture: true,
    });
  const observer = new win.MutationObserver(() => refresh());

  /* ---- The days */
  function dressColumn(column: HTMLElement) {
    const { date } = column.dataset;
    const head = headOf(column);
    if (head && !listOf(column).hasAttribute('aria-labelledby')) {
      head.id ||= prefix + '-' + ++sequence;
      listOf(column).setAttribute('aria-labelledby', head.id);
    }
    if (!date) return;
    column.toggleAttribute('data-today', date === moment().day);
    // Rooms on one day are no week.
    if (!hasDays()) return;
    column.toggleAttribute('data-rest', week.weekend.includes(weekdayOf(date)));
    column.toggleAttribute('data-first', opensWeek(date, size(), week));
  }
  const size = () => Number(root.dataset.days) || 7;
  const hasDays = () => {
    const { date, column } = columns()[0].dataset;
    return Boolean(date && !column);
  };
  function makeDay(date: string) {
    const column = made(doc.createElement('section'));
    column.dataset.date = date;
    const head = doc.createElement(headOf(columns()[0])?.localName ?? 'h3');
    const [name, number] = text.head(date);
    const figure = doc.createElement('b');
    figure.textContent = number;
    head.append(name + ' ', figure);
    const list = doc.createElement('ul');
    list.role = 'list';
    column.append(head, list);
    return column;
  }
  /** More days on both sides, before somebody comes to the last one. */
  function reach() {
    if (!root.hasAttribute('data-endless')) return;
    const grow = (way: 1 | -1) => {
      const all = columns();
      let date = (way > 0 ? all.at(-1)! : all[0]).dataset.date!;
      for (let count = 0; count < 7; count++) {
        date = dayAfter(date, way);
        if (!isDayShown(date, size(), week)) continue;
        if (way > 0) scroller.append(makeDay(date));
        else scroller.prepend(makeDay(date));
      }
    };
    const all = columns();
    if (!all[0].dataset.date) return;
    if (view.first < 7) grow(-1);
    if (view.first + view.count > all.length - 7) grow(1);
  }

  const view = { first: 0, count: 0 };
  // The day at the start of the view. It stays there when others come before it.
  let seenFirst: HTMLElement | undefined;
  let settling: number | undefined;
  /** Where the days stood last. The browser can move them itself when there are more. */
  let left = 0;
  let total = 0;
  const inView = () => columns().slice(view.first, view.first + view.count);
  const limit = () => Math.max(0, columns().length - view.count);
  const stride = () => {
    const [one, two] = columns();
    return two ? two.offsetLeft - one.offsetLeft : 0;
  };
  const sees = (at: number) => at >= view.first && at < view.first + view.count;
  /** A whole week begins with its first day, and another number of days with any. */
  const isWhole = () => [5, 7].includes(view.count) && columns().length > view.count && hasDays();
  function weekAt(at: number) {
    const all = columns();
    while (isWhole() && at > 0 && !all[at].hasAttribute('data-first')) at--;
    return clamp(at, 0, limit());
  }
  /** Go to where a column is in view, unless it is. */
  function show(at: number) {
    if (at < 0 || sees(at)) return;
    look(isWhole() ? weekAt(at) : at < view.first ? at : at - view.count + 1);
  }
  function reveal(id: string) {
    const li = find(id);
    if (!li) return;
    show(columns().indexOf(columnOf(li)));
    if (byKey()) li.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
  function look(at: number, isInstant = byKey() || !timeOf(style.transitionDuration)) {
    view.first = clamp(at, 0, limit());
    seenFirst = columns()[view.first];
    for (const column of inView()) column.inert = false;
    scroller.scrollTo({
      left: stride() * view.first,
      behavior: isInstant ? 'instant' : 'smooth',
    });
    if (isInstant) left = scroller.scrollLeft;
    named();
    if (isInstant) settle();
  }
  /** Once it rests, what is out of sight is out of reach of Tab and of a screen reader too. */
  function settle() {
    win.clearTimeout(settling);
    settling = undefined;
    const count = columns().length;
    reach();
    if (columns().length !== count) refresh();
    if (drag.isOn()) return;
    const isPaged = Boolean(root.querySelector('[data-part="next"]'));
    columns().forEach((column, at) => (column.inert = isPaged && !sees(at)));
  }
  scroller.addEventListener(
    'scroll',
    () => {
      left = scroller.scrollLeft;
      win.clearTimeout(settling);
      settling = win.setTimeout(() => {
        const first = clamp(Math.round(scroller.scrollLeft / (stride() || 1)), 0, limit());
        if (first !== view.first) {
          goTo = undefined;
          view.first = first;
          seenFirst = columns()[first];
          named();
        }
        settle();
      }, 140);
    },
    { signal, passive: true },
  );
  let told: string | undefined;
  /** The name of what is in view, and what the buttons can do. */
  function named() {
    const days = inView().map(({ dataset }) => dataset.date!);
    const [first, last] = [days[0], days.at(-1)!];
    const title = root.querySelector<HTMLElement>('[data-part="title"]');
    if (title && first) {
      // Under the width of a whole week the buttons would go to a second line beside long names.
      const words = text.range(first, last, root.offsetWidth < 608);
      if (title.textContent !== words) title.textContent = words;
    }
    const today = columns().findIndex((column) => column.hasAttribute('data-today'));
    const off = {
      today: today < 0 || sees(today),
      previous: !view.first,
      next: view.first >= limit(),
    };
    root.toggleAttribute('data-whole', !limit());
    for (const [name, isOff] of Object.entries(off)) {
      const button = root.querySelector<HTMLElement>(`[data-part="${name}"]`);
      // Not `disabled`, which would drop the focus of whoever has just come to the last days.
      button?.setAttribute('aria-disabled', String(isOff));
    }
    near();
    // Not for the first ones, and not when only the days around them have become more.
    const isOther = told !== undefined && told !== first + last;
    if (first) told = first + last;
    if (first && isOther) send('days-change', { first, last });
  }
  /** As many days as fit, which the styles know. The first one stays. */
  function keepView() {
    const all = columns();
    const count = Math.min(
      all.length,
      Number(win.getComputedStyle(scroller).getPropertyValue('--_shown')) || 7,
    );
    const at = all.indexOf(seenFirst!);
    const isNew = count !== view.count;
    // There can be more days now on both sides of it.
    if (!isNew && at >= 0) {
      keepPlace();
      return named();
    }
    const wasSeen = view.count && all.slice(view.first, view.first + view.count);
    view.count = count;
    let first = at;
    if (at < 0) {
      // Where the page wants to begin, or today.
      const day = root.dataset.day ?? moment().day;
      first = Math.max(
        0,
        all.findIndex(({ dataset }) => dataset.date === day),
      );
      if (count <= 3 && first > limit()) first = limit();
    } else if (isNew && wasSeen && count < wasSeen.length) {
      // Of a week that gets narrower, today is more worth than its first day.
      const today = all.findIndex((column) => column.hasAttribute('data-today'));
      if (wasSeen.includes(all[today])) first = today;
    }
    look(weekAt(first), true);
  }
  /** Days that come before the others push them along, and the view goes with them. */
  function keepPlace() {
    const at = columns().indexOf(seenFirst!);
    const before = stride() * view.first;
    // From right to left the browser also loses its way when days come after the others.
    const isMoved = at !== view.first || (isRtl() && total !== columns().length);
    total = columns().length;
    if (at < 0 || !isMoved) return;
    if (Math.abs(left - before) < 2) return look(at, true);
    // It was on its way, and goes on from there.
    scroller.scrollTo({ left: left + stride() * at - before, behavior: 'instant' });
    look(at);
  }
  const sized = new win.ResizeObserver(() => {
    places.clear();
    const { first, count } = view;
    refresh();
    if (view.first === first && view.count === count) stay();
  });
  const stay = () => scroller.scrollTo({ left: stride() * view.first, behavior: 'instant' });
  // On paper, and for a moment in a window that changes, the days have another width. The browser
  // pushes them along to fit, and nobody has gone to other days.
  win.matchMedia('print').addEventListener('change', stay, { signal });
  win.addEventListener('resize', () => settling === undefined && stay(), { signal });

  /* ---- The hours, and now */
  const given = root.querySelector<HTMLElement>('[data-part="hours"]');
  const ruler = given ?? made(part(doc, 'ol', 'hours'));
  if (!given) {
    ruler.setAttribute('aria-hidden', 'true');
    for (let at = from; at <= to; at += 60) {
      const line = doc.createElement('li');
      line.textContent = text.time(at);
      ruler.append(line);
    }
    scroller.before(ruler);
  }
  const marks = made(part(doc, 'div', 'marks'));
  marks.setAttribute('aria-hidden', 'true');
  const [clock, ...pointers] = ['clock', 'pointer', 'pointer'].map((name) => {
    const mark = part(doc, 'span', name);
    mark.hidden = true;
    marks.append(mark);
    return mark;
  });
  scroller.before(marks);
  /** The figures beside the hours follow the hand. An hour that is in their way steps back. */
  function near(...at: number[]) {
    const set = (mark: HTMLElement, minutes: number | undefined) => {
      mark.hidden = minutes === undefined;
      if (minutes === undefined) return;
      write(mark, text.short(minutes));
      paint(mark, '--_at', minutes);
    };
    const { minutes } = moment();
    const isSeen = inView().some((column) => column.hasAttribute('data-today'));
    const now = isSeen && minutes >= from && minutes <= to ? minutes : undefined;
    const line = (20 * (to - from)) / listOf(columns()[0]).offsetHeight;
    const isBeside = (one: number, others: (number | undefined)[]) =>
      others.some((other) => other !== undefined && Math.abs(other - one) < line);
    pointers.forEach((mark, index) => set(mark, at[index]));
    set(clock, now !== undefined && !isBeside(now, at) ? now : undefined);
    Array.from(ruler.children).forEach((hour, index) =>
      hour.toggleAttribute('data-near', isBeside(from + index * 60, [now, ...at])),
    );
  }
  /** The time on the clock of the wall, or the one that the page has written. */
  function moment() {
    const date = new Date();
    const local = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const [day, time] = root.dataset.now?.split('T') ?? [
      local.toISOString().slice(0, 10),
      clockOf(date.getHours() * 60 + date.getMinutes()),
    ];
    return { day, minutes: minutesOf(time) };
  }
  let ticking: number | undefined;
  function tick() {
    const { day, minutes } = moment();
    const isOpen = minutes >= from && minutes <= to;
    paint(root, '--_now', minutes);
    root.toggleAttribute('data-clock', isOpen);
    for (const column of columns())
      column.toggleAttribute('data-today', column.dataset.date === day);
    if (view.count) named();
    win.clearTimeout(ticking);
    if (!root.dataset.now) ticking = win.setTimeout(tick, 60_050 - (Date.now() % 60_000));
  }
  doc.addEventListener('visibilitychange', () => doc.hidden || tick(), { signal });

  /* ---- New, open and the keys */
  const hint = made(part(doc, 'p', 'hint', isFixed ? '' : word(root, 'keysLabel')));
  hint.id = prefix + '-hint';
  hint.hidden = true;
  let editor: Editor | undefined;
  const withEditor = async () => {
    const { createEditor } = await loadEditor();
    if (!signal.aborted) editor ??= createEditor(planner);
    return editor;
  };
  function open(li: HTMLLIElement) {
    // It can have been made just now, and has to be there first.
    if (!li.hasAttribute('data-draft') && !send('event-open', eventOf(li), true)) return;
    if (isMovable(li)) withEditor().then((editor) => editor?.name(li));
  }
  /** One that only this page knows, until it has a name. */
  function draft(column: HTMLElement, { start, end }: Span) {
    const { date, column: id } = column.dataset;
    const [first] = kinds();
    const li = made(
      create({
        id: 'event-' + Math.random().toString(36).slice(2, 10),
        name: word(root, 'newLabel'),
        ...(date && { day: date }),
        ...(id && { column: id }),
        start: clockOf(start),
        end: clockOf(end),
        ...(first && { kind: first.kind }),
      }),
    );
    li.dataset.draft = '';
    seat(li, column);
    dress(li);
    lay([column]);
    observer.takeRecords();
    const fade = timeOf(style.transitionDuration, 1);
    if (!byKey()) play(li, { opacity: [0, 1] }, fade || 100, 'ease');
    return li;
  }
  /** The next free hour of the days in view, from now on. */
  function addFree() {
    const { day, minutes } = moment();
    const view = inView();
    const later = view.filter(({ dataset }) => !dataset.date || dataset.date >= day);
    for (const column of [...later, ...view]) {
      const busy = eventsIn(column).map(spanOf);
      const first =
        column.dataset.date === day
          ? Math.ceil(clamp(minutes, from, to) / 30) * 30
          : Math.max(from, 540);
      for (let start = first; start + 60 <= to; start += 30)
        if (!busy.some((one) => one.start < start + 60 && start < one.end))
          return open(draft(column, { start, end: start + 60 }));
    }
    // Every hour is taken, so it stands beside another one.
    open(draft(view[0], { start: from, end: Math.min(to, from + 60) }));
  }
  root.addEventListener(
    'click',
    ({ target }) => {
      const button = (target as HTMLElement).closest<HTMLElement>('button[data-part]');
      if (!button || button.ariaDisabled === 'true') return;
      const name = button.dataset.part;
      goTo = undefined;
      const step = isWhole() ? 7 : view.count;
      const weekOn = (way: number) => {
        if (!isWhole()) return look(view.first + way * step);
        const all = columns();
        let at = view.first + way;
        while (all[at] && !all[at].hasAttribute('data-first')) at += way;
        look(at);
      };
      if (name === 'previous') weekOn(-1);
      if (name === 'next') weekOn(1);
      if (name === 'today')
        show(columns().findIndex((column) => column.hasAttribute('data-today')));
      if (name === 'add') addFree();
    },
    { signal },
  );
  // A click, Enter and Space are one thing to a button.
  scroller.addEventListener(
    'click',
    ({ target }) => {
      const li = (target as HTMLElement).closest<HTMLLIElement>('li[data-start]');
      if (!li || !boxOf(li)?.matches('button')) return;
      if (!(target as HTMLElement).closest('textarea, [data-part="bar"]')) open(li);
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (event) => {
      const { key, target, shiftKey, altKey } = event;
      const field = (target as HTMLElement).closest('input, textarea, select');
      const command = event.metaKey || event.ctrlKey;
      if (command && !shiftKey && !altKey && key.toLowerCase() === 'z' && !field && past.length) {
        event.preventDefault();
        const last = past.at(-1)!;
        // Its message offers the same, and that is done now.
        offers.get(last)?.();
        return takeBack(last);
      }
      const li = (target as HTMLElement).closest<HTMLLIElement>('li[data-start]');
      if (!li || target !== boxOf(li) || !isMovable(li) || command || altKey) return;
      const now = eventOf(li);
      if (key === 'Delete' || key === 'Backspace') {
        event.preventDefault();
        return ask('remove', now);
      }
      if (key === 'F2') {
        event.preventDefault();
        return open(li);
      }
      // A Mac has no key for a menu.
      if (key === 'F10' && shiftKey) {
        event.preventDefault();
        return planner.showMenu(li);
      }
      const over = { ArrowLeft: -1, ArrowRight: 1 }[key] ?? 0;
      const down = { ArrowUp: -1, ArrowDown: 1 }[key] ?? 0;
      if (!over && !down) return;
      event.preventDefault();
      const { start, end } = spanOf(li);
      const { step } = hours;
      if (shiftKey) {
        const next = clamp(
          onStep(end, down),
          start + Math.min(step, end - start),
          Math.max(to, end),
        );
        if (next !== end) ask('resize', { ...now, end: clockOf(next) }, { before: now });
      } else {
        const all = columns();
        const at = all.indexOf(columnOf(li));
        const column = all[clamp(at + over * (isRtl() ? -1 : 1), 0, all.length - 1)];
        const first = clampStart(onStep(start, down), { start, end });
        if (column === all[at] && first === start) return;
        moveTo(li, column, { start: first, end: first + end - start });
      }
    },
    { signal },
  );
  /**
   * Within the hours on show. One that goes past them already can still do so, in both ways, or a key
   * could not take back what the last one did.
   */
  function clampStart(minutes: number, { start, end }: Span) {
    const long = Math.max(hours.step, end - start);
    const low = start < from ? Math.min(start, Math.max(0, from - long + hours.step)) : from;
    const high =
      end > to
        ? Math.max(start, Math.min(to - hours.step, 1440 - long))
        : Math.max(from, to - long);
    return clamp(minutes, low, high);
  }
  /** The next time on a step, also from one that is between two. */
  function onStep(minutes: number, way: number) {
    const { step } = hours;
    if (!way) return minutes;
    return (way > 0 ? Math.floor(minutes / step) + 1 : Math.ceil(minutes / step) - 1) * step;
  }
  /** Ask for another place. False where it has that already. */
  function moveTo(li: HTMLElement, column: HTMLElement, { start, end }: Span) {
    const before = eventOf(li);
    const { date, column: id } = column.dataset;
    const next: PlannerEvent = {
      ...before,
      ...(date && { day: date }),
      ...(id && { column: id }),
      start: clockOf(start),
      end: clockOf(end),
    };
    if (isSame(before, next)) return false;
    const isMove = next.start !== before.start || column !== columnOf(li);
    ask(isMove ? 'move' : 'resize', next, { before });
    return true;
  }

  const planner: Planner = {
    root,
    scroller,
    signal,
    hours,
    text,
    view,
    places,
    isFixed,
    isRtl,
    columns,
    columnOf,
    listOf,
    inView,
    boxOf,
    spanOf,
    eventOf,
    isMovable,
    nameOf,
    setName,
    titleOf,
    kinds,
    placeOf,
    say,
    lay(...some) {
      lay(Array.from(new Set(some)));
      observer.takeRecords();
    },
    refresh,
    near,
    look,
    limit,
    settle,
    paint,
    draft,
    open,
    ask,
    clampStart,
    moveTo,
    find,
    restOf(id) {
      const { left, top, width, height } = places.get(id)!.box;
      const frame = scroller.getBoundingClientRect();
      const first = listOf(columns()[0]).getBoundingClientRect();
      return new win.DOMRect(
        frame.left + left - scroller.scrollLeft,
        first.top + top,
        width,
        height,
      );
    },
    closeEditor: () => editor?.close(),
    isOpen: (li?: HTMLElement) => Boolean(editor?.isOpen(li)),
    showMenu: (li: HTMLLIElement, at?: { x: number; y: number }) =>
      withEditor().then((editor) => editor?.menu(li, at)),
  };
  const drag = bindWeekDrag(planner);

  if (!isFixed) {
    root.append(hint);
    // Its code is on its way before somebody presses.
    for (const type of ['pointerover', 'pointerdown', 'focusin'] as const)
      root.addEventListener(type, () => void loadEditor().catch(() => {}), { signal, once: true });
  }
  // The whole of a name that has no room.
  const stopTips = attachTips(scroller, {
    selector: 'li[data-start] > :is(button, a, span):not([data-part])',
    label(box) {
      const li = box.parentElement!;
      if (root.dataset.busy || editor?.isOpen(li)) return;
      const isCut =
        box.scrollHeight > box.clientHeight + 1 ||
        box.scrollWidth > box.clientWidth + 1 ||
        // Out of sight, and only heard.
        (timeIn(box)?.offsetWidth ?? 0) < 2;
      return isCut ? nameOf(li) + ', ' + text.span(spanOf(li)).join(' ') : undefined;
    },
  });

  tick();
  refresh();
  settle();
  root.dataset.ready = '';
  sized.observe(scroller);
  observer.observe(scroller, {
    childList: true,
    subtree: true,
    attributeFilter: ['start', 'end', 'kind', 'locked', 'event', 'date', 'column'].map(
      (name) => 'data-' + name,
    ),
  });
  const about = new win.MutationObserver((changes) => {
    tick();
    refresh();
    const { day } = root.dataset;
    if (changes.some(({ attributeName }) => attributeName === 'data-day'))
      show(columns().findIndex(({ dataset }) => dataset.date === day));
  });
  about.observe(root, { attributeFilter: ['data-now', 'data-day', 'data-days', 'data-size'] });
  return () => {
    life.abort();
    observer.disconnect();
    about.disconnect();
    sized.disconnect();
    win.clearTimeout(ticking);
    win.clearTimeout(settling);
    drag.stop();
    editor?.stop();
    stopTips();
    delete root.dataset.ready;
    // A server that morphs the page can have made another part of one.
    for (const node of [marks, hint, ruler]) if (node.hasAttribute('data-made')) node.remove();
    for (const node of scroller.querySelectorAll('li [data-made], li[data-made]')) node.remove();
    for (const column of columns()) column.inert = false;
  };
}
