import { byKey } from './by-key.js';
import { play, timeOf } from './motion.js';
import { springs } from './rich/springs.js';

/*
  const row = coast(node, { field, … }) lets a hand hold, throw and catch a row of steps, and the wheel of
  a mouse or two fingers on a trackpad move it. `field` keeps the value, and draw(at) shows the place, in
  steps. Call row.go(step) for a key or a press, row.follow() when the field may have changed by itself.
*/
export interface CoastOptions {
  /** It hears `input` at every step on the way, and `change` at rest. */
  field: HTMLInputElement | HTMLSelectElement;
  signal: AbortSignal;
  count: () => number;
  /** Whether the first step follows the last one. */
  loops?: () => boolean;
  /** Steps that can be seen and not chosen. */
  isShut?: (step: number) => boolean;
  /** The step of the field, and how it gets another one. */
  read: () => number;
  write: (step: number) => void;
  /** The pixels of one step, and how many steps it gives way past an end. */
  size: () => number;
  give: number;
  /** Where a pointer is along the row, in pixels, and how many steps from the middle a press was. */
  along: (event: PointerEvent) => number;
  aside: (event: PointerEvent) => number;
  /** How many steps a turn of the mouse wheel is, in pixels to the side or down. One of them is 0. */
  turned: (x: number, y: number) => number;
  /** A turn by less than this is the end of a push on a trackpad. */
  slow: number;
  /** The hand has it, so it takes the focus. */
  focus: () => void;
  draw: (at: number) => void;
  /** The field has its value, and nothing will change it by itself. */
  rest: () => void;
}

/** A throw goes as far as the hand would in this time, in seconds. */
const REACH = 0.34;
/** How quickly it comes to rest, per second: a step or two, and a long way. */
const NEAR = 21;
const FAR = 16;
/** A press that moves less than this many pixels is no drag. */
const SLACK = 5;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const mod = (value: number, by: number) => ((value % by) + by) % by;

/*
  A turn of the mouse wheel belongs to what it began on, until it pauses. So a page that scrolls past
  never stops on a row. Two fingers also drift, so all of a push says whether it goes to the side.
*/
const rows = new WeakSet<EventTarget>();
let turning: EventTarget | undefined;
let turnedAt = -Infinity;
let aslant = 0;
function noteTurn(event: WheelEvent) {
  if (event.timeStamp - turnedAt > 300) {
    turning = event.composedPath().find((one) => rows.has(one));
    aslant = 0;
  }
  turnedAt = event.timeStamp;
  aslant += Math.abs(event.deltaX) - Math.abs(event.deltaY);
}

export function coast(
  node: HTMLElement,
  {
    field,
    signal,
    count,
    loops = () => false,
    isShut = () => false,
    read,
    write,
    size,
    give,
    along,
    aside,
    turned,
    slow,
    focus,
    draw,
    rest,
  }: CoastOptions,
) {
  const doc = node.ownerDocument;
  const win = doc.defaultView!;
  const style = win.getComputedStyle(node);
  const options = { signal };
  // In pixels, so it comes to rest where nobody can see the difference any more.
  const state = { at: 0 };
  const motion = springs(win, state, { root: node, draw: show, settle: land });
  let hand:
    | {
        id: number;
        start: number;
        from: number;
        far: number;
        wasMoving: boolean;
        trail: { place: number; time: number }[];
      }
    | undefined;
  /** What the field has, and what it had when it last came to rest. */
  let value: number;
  let said: number;
  /** Where it will rest. */
  let goal = 0;
  /** The field has the end of the way already, and what it passes does not count. */
  let isAhead = false;
  let isThrown = false;
  /** How quickly it turns round at an end that it was thrown against. */
  let bounce = 0;

  const at = () => state.at / size();
  const ends = () =>
    (loops() ? [-Infinity, Infinity] : [0, Math.max(0, count() - 1)]) as [number, number];
  const inside = (place: number) => clamp(place, ...ends());
  const stepOf = (place: number) => {
    const step = Math.round(inside(place));
    return loops() ? mod(step, count()) : step;
  };
  const tell = (type: string) => field.dispatchEvent(new Event(type, { bubbles: true }));
  const isOff = () => field.matches(':disabled');

  /** The closest step that can be chosen, and the next one on this side where there is a way. */
  function open(step: number, way = 0): number {
    for (let far = 0; far < count(); far++)
      for (const one of way ? [step + way * far] : [step - far, step + far])
        if (inside(one) === one && !isShut(stepOf(one))) return one;
    // Where none can be chosen it stays.
    return way ? open(step) : read();
  }
  function put(place: number) {
    const step = stepOf(place);
    if (step === value || isShut(step)) return;
    value = step;
    if (Math.round(read()) === step) return;
    write(step);
    tell('input');
  }
  function say() {
    const isNew = value !== said;
    said = value;
    rest();
    if (isNew) tell('change');
  }
  function show() {
    const here = at();
    if (bounce && inside(here) !== here) {
      state.at = inside(here) * size();
      motion.run({ at: goal * size() }, { pace: bounce });
      bounce = 0;
    }
    if (!isAhead) put(at());
    draw(at());
    // The last crumbs of a throw change nothing any more, and nobody should have to wait for them.
    if (isThrown && Math.abs(state.at - goal * size()) < 2) arrive();
  }
  function land() {
    put(goal);
    say();
    bounce = 0;
    isAhead = false;
    follow();
  }
  /** The field has the last value now. What is drawn can take its time. */
  function arrive() {
    if (isTurned) return fall();
    if (!motion.goal || isAhead || hand) return;
    isAhead = true;
    put(goal);
    say();
  }

  function travel(to: number, instant: boolean) {
    endTurn();
    goal = to;
    bounce = 0;
    isAhead = true;
    const way = goal * size() - state.at;
    const time = instant ? 0 : timeOf(style.transitionDuration);
    motion.run({ at: goal * size() }, { instant, pace: Math.abs(way) > 3 * size() ? FAR : NEAR });
    // Where nothing may travel it is there, and a short fade says that it has changed.
    if (!motion.goal && way && time) play(node, { opacity: [0.3, 1] }, time, 'ease');
  }
  function go(to: number, instant = byKey()) {
    take(open(inside(to), Math.sign(to - goal)), instant);
  }
  /** To a step at once for the field, and for who sees it on its way. */
  function take(step: number, instant = false) {
    // One that cannot be chosen is left alone where the field has it already.
    travel(stepOf(step) === value ? step : open(step), instant);
    put(goal);
    say();
    follow();
  }
  function follow() {
    const now = read();
    if (hand || Math.round(now) === value) return;
    value = said = Math.round(now);
    // The short way round.
    travel(loops() ? now + Math.round((at() - now) / count()) * count() : now, byKey());
    rest();
  }
  /** Takes the place of the field at once: the steps have another size, or are other ones. */
  function set() {
    endTurn();
    motion.stop();
    goal = read();
    // What was on its way has said `input`, and owes a `change`.
    const isNew = value !== said;
    value = Math.round(goal);
    said = isNew ? NaN : value;
    state.at = goal * size();
    bounce = 0;
    draw(goal);
    if (!hand) return say();
    // A hand that is on it goes on from here.
    hand.start = hand.trail.at(-1)!.place;
    hand.from = goal;
  }
  /** Ends what moves the field here, or at another place. */
  function stop(place = at()) {
    hand = undefined;
    delete node.dataset.held;
    take(Math.round(inside(place)));
  }

  // ---- The hand.
  function hold(to: number) {
    const end = inside(to);
    const over = Math.abs(to - end);
    // Past an end it follows less and less.
    const more = (Math.sign(to - end) * over * give) / (over + give * 1.8);
    state.at = (end + more) * size();
    show();
  }
  /** Lets go at a speed, in pixels a second. Where it ends is known at once: always on a step. */
  function fling(speed: number) {
    const here = at();
    const aim = Math.round(here + (speed * REACH) / size());
    const far = aim * size() - state.at;
    // As fast as the hand at first. Like a wheel in oil it gets slower, and does not swing.
    const pace = (1.9 * speed) / far;
    const isFar = inside(here) === here && Math.abs(far) > 0.7 * size() && pace > 1.3 && pace < 27;
    goal = open(inside(aim), Math.sign(speed));
    isAhead = false;
    isThrown = true;
    const isPast = isFar && inside(aim) !== aim;
    bounce = isPast ? Math.max(NEAR, Math.abs(speed) / (2.7 * give * size())) : 0;
    const most = give * size() * NEAR;
    motion.run(
      { at: (isPast ? aim : goal) * size() },
      isFar
        ? { from: { at: speed }, pace }
        : { from: { at: clamp(speed, -most, most) }, pace: NEAR },
    );
  }
  function letGo(event?: PointerEvent) {
    if (!hand || (event && (hand.id !== event.pointerId || event.button > 0))) return;
    const { trail, far, from, wasMoving } = hand;
    // It was a finger that scrolls the page, so what it did on the way does not count.
    if (event?.type === 'pointercancel') return stop(from);
    if (event?.type !== 'pointerup') return stop();
    hand = undefined;
    delete node.dataset.held;
    focus();
    if (far < SLACK && !wasMoving) return go(Math.round(at()) + aside(event), false);
    // The speed of the last moments, and none after a rest.
    const last = trail.at(-1)!;
    const first = trail.find(({ time }) => last.time - time < 90)!;
    const time = last.time - first.time;
    const isQuick = time > 8 && event.timeStamp - last.time < 60;
    fling(isQuick ? ((first.place - last.place) / time) * 1000 : 0);
  }
  node.addEventListener(
    'pointerdown',
    (event) => {
      // With the control key it is the right button of a Mac.
      if (hand || event.button || event.ctrlKey || !event.isPrimary || isOff()) return;
      // The focus goes where the component puts it.
      event.preventDefault();
      const place = along(event);
      const wasMoving = Boolean(motion.goal) && Math.abs(goal - at()) > 0.3;
      endTurn();
      motion.stop();
      bounce = 0;
      isAhead = isThrown = false;
      hand = {
        id: event.pointerId,
        start: place,
        from: at(),
        far: 0,
        wasMoving,
        trail: [{ place, time: event.timeStamp }],
      };
      node.setPointerCapture(event.pointerId);
      node.dataset.held = '';
    },
    options,
  );
  node.addEventListener(
    'pointermove',
    (event) => {
      if (hand?.id !== event.pointerId) return;
      // It was let go elsewhere, or the row is hidden by now.
      if (!event.buttons || !node.offsetWidth) return letGo();
      const place = along(event);
      const way = place - hand.start;
      const isFirst = hand.far < SLACK;
      hand.far = Math.max(hand.far, Math.abs(way));
      // Not before, because a finger that scrolls the page also starts with a press.
      if (isFirst && hand.far >= SLACK) focus();
      hand.trail.push({ place, time: event.timeStamp });
      if (hand.trail.length > 12) hand.trail.shift();
      hold(hand.from - way / size());
    },
    options,
  );
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    node.addEventListener(type, letGo, options);
  // Somebody goes on with something else, or sends the form, and it may still be on its way.
  for (const type of ['pointerdown', 'keydown', 'submit'] as const)
    doc.addEventListener(type, (event) => event.composedPath().includes(node) || arrive(), {
      ...options,
      capture: true,
    });

  // ---- The wheel of a mouse, a step at a notch, and two fingers on a trackpad, as they move a page.
  let aim = 0;
  let from = 0;
  let way = 0;
  let before = 0;
  let isTaken = false;
  /** It goes on, and nobody knows yet where it will end. */
  let isTurned = false;
  let isSide = false;
  let sizes: number[] = [];
  let timer: number;
  function endTurn() {
    clearTimeout(timer);
    isTurned = false;
    sizes = [];
  }
  /** Into the step where it would have ended, and always one further than it was. */
  function fall(left = 0) {
    const to = Math.round(aim + way * left);
    // Seen from where it began, so it also passes a step that cannot be chosen.
    goal = Math.round(from);
    go(to === goal ? to + way : to, false);
  }
  rows.add(node);
  win.addEventListener('wheel', noteTurn, { capture: true, passive: true });
  node.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || turning !== node || hand || isOff()) return;
      const wasSide = isSide;
      isSide = aslant > 0;
      // It began with a little drift, and goes the other way.
      if (isTurned && isSide !== wasSide) stop(from);
      const line = event.deltaMode ? 24 : 1;
      const by = isSide ? turned(event.deltaX * line, 0) : turned(0, event.deltaY * line);
      if (!by) return;
      event.preventDefault();
      const much = Math.abs(by);
      const isBack = Math.sign(by) !== way;
      const isLate = event.timeStamp - before > 300;
      before = event.timeStamp;
      // What is left of a push that has already come to rest.
      if (isTaken && !isBack && !isLate && much < sizes.at(-1)! * 1.25 + slow / 3)
        return void (sizes = [much]);
      const isNotch = event.deltaMode || much === 1;
      if (!sizes.length || isTaken) {
        // A notch is a step, also while the last one is still on its way.
        aim = isNotch && motion.goal ? goal : at();
        // Otherwise it has only stuttered.
        if (isBack || isTaken || isLate) from = aim;
      }
      isTaken = isThrown = false;
      isTurned = true;
      way = Math.sign(by);
      sizes = [...sizes.slice(-6), much];
      aim = inside(aim + by);
      clearTimeout(timer);
      timer = win.setTimeout(fall, 110);
      // The push dies down. It falls into a step now and does not creep there.
      const isFading = sizes.length > 6 && sizes.every((one, i) => !i || one <= sizes[i - 1]!);
      if (isFading && sizes[0]! > much * 1.4 && much < slow) {
        fall(much * 3.5);
        isTaken = true;
        sizes = [much];
        return;
      }
      isAhead = false;
      goal = aim;
      motion.run({ at: aim * size() }, { pace: isNotch ? 28 : 83, then() {} });
    },
    { ...options, passive: false },
  );

  signal.addEventListener('abort', () => {
    endTurn();
    motion.stop();
    delete node.dataset.held;
  });
  return {
    /** The step at which it will rest. */
    get goal() {
      return Math.round(goal);
    },
    get moves() {
      return Boolean(hand || motion.goal);
    },
    go,
    follow,
    set,
    /** For a field that is switched off. It keeps the value that it has. */
    stop() {
      if (hand || isTurned || (motion.goal && !isAhead)) stop();
    },
  };
}
