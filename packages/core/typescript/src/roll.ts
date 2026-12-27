import { byKey } from './by-key.js';
import { made } from './enhance.js';
import { localeOf } from './locale.js';
import { curveOf, timeOf } from './motion.js';
import { part } from './part.js';

/*
  roll(element, '1,024') writes the text at once and draws the way there: digits that change roll, and
  the others make room. Ask again whenever you like, it goes on from where it is. What comes back ends
  the move: call it when the component goes.

  The element is a block or an inline-block without padding that holds this one line. Give it
  `font-kerning: none`, and tabular figures if it changes all the time. For the styles, the name of
  your component goes into $rolls in packages/tailwind/select.mjs.

  While it moves, a stage lies over the text and only the ink of the text is gone, so it is still one
  text to select, to find and to hear. At rest there is no stage, and nothing runs.
*/
export interface RollOptions {
  /** Where the digits go. Without it they go up when the number grows, and down when it falls. */
  direction?: 'up' | 'down' | undefined;
  /** How long a digit takes, in milliseconds. Where nothing may move, it does not count. */
  time?: number | undefined;
  /** Only writes the text. What a key does is at once without being told. */
  atOnce?: boolean | undefined;
  /** Rolls all of it as one line, also with digits in it. A text without digits always does. */
  whole?: boolean | undefined;
  /** The text before, for a page that has written the next one itself. */
  from?: string | undefined;
}
interface Part {
  /** Its kind is the first letter. See partsOf(). */
  key: string;
  text: string;
  at: number;
}
interface Job extends RollOptions {
  old: string;
  next: string;
  node: Text;
}
interface Stage {
  root: HTMLElement;
  columns: Map<string, Column>;
  /** The last move. The end of an earlier one means nothing. */
  run?: object;
}
/** For how long something moves, and how. */
interface Pace {
  duration: number;
  easing: string;
}
type Column = ReturnType<typeof column>;
type Look = ReturnType<typeof look>;

const STAGGER = 28; // Each digit a little after its neighbor …
const LATEST = 112; // … but a long number does not trail behind.
const ROOM = 90; // What is new comes when its neighbors have begun to make room.
const FAINT = 0.3; // Where a digit fades in from, when nothing may move.

const stages = new Map<HTMLElement, Stage>();
const waiting = new Map<HTMLElement, Job>();
const digit = /\p{Nd}/u;

/** What a digit is worth. Every script has its ten in a row. */
function worth(text: string) {
  let at = 0;
  while (digit.test(String.fromCodePoint(text.codePointAt(0)! - at - 1))) at++;
  return at % 10;
}

/**
 * The parts of a text by their place, counted from the decimal point, so 999.50 and 1,000.50 share all
 * that they have in common: `i` the digits before the point, `f` those after it, `p` the point, `s` a
 * sign and what stands between digits, `h` and `t` the words before and after, `w` a whole line.
 * Words keep their letters together, because many scripts join them.
 */
export function partsOf(text: string, locale?: string, whole = false) {
  const first = text.search(digit);
  if (whole || first < 0) return [{ key: 'w' + text, text, at: 0 }];
  const last = text.search(/\p{Nd}\P{Nd}*$/u);
  const sign = (1.5).toLocaleString(locale).replace(/\p{Nd}/gu, '');
  let point = text.indexOf(sign, first);
  // Two of them are a date.
  if (point < 0 || point > last || point < text.lastIndexOf(sign, last)) point = last + 1;
  const parts: Part[] = [];
  for (const match of text.matchAll(/\p{Nd}|[\p{L}\p{M}\p{Sc}.]+|[^\s\p{Cf}]/gu)) {
    const [piece] = match;
    const at = match.index;
    const places = text.slice(at, point).match(/\p{Nd}/gu)?.length;
    let key = digit.test(piece) ? 'i' + places : 's' + places + piece;
    if (at > last) key = 't' + piece;
    else if (at === point) key = 'p';
    else if (at > point) key = 'f' + (at - point);
    else if (at < first) key = (/[-+−]/.test(piece) ? 's' : 'h') + piece;
    while (parts.some((one) => one.key === key)) key += '+';
    parts.push({ key, text: piece, at });
  }
  return parts;
}

/** The number in a text, to know if it grows. */
export function amountOf(parts: Part[]) {
  const all = (kind: string) =>
    parts.map(({ key, text }) => (key[0] === kind ? worth(text) : '')).join('');
  return Number(all('i') + '.' + all('f')) * (parts.some(({ key }) => /^s[-−]/.test(key)) ? -1 : 1);
}

/** A value on its way. Its animation knows where it is, so the page is not asked. */
function track(element: Element, frame: (value: number) => Keyframe, to = 0) {
  let from = to;
  let run: Animation | undefined;
  return {
    run: () => run,
    end: () => to,
    now: (still = to) =>
      run ? to + (from - to) * (1 - (run.effect!.getComputedTiming().progress ?? 1)) : still,
    go(start: number, end: number, pace: Pace, delay = 0) {
      if (!run && Math.abs(start - end) < 0.1) return;
      run?.cancel();
      [from, to] = [start, end];
      run = element.animate([frame(from), frame(to)], { ...pace, delay, fill: 'both' });
    },
  };
}

/** One digit, one word or one line on the stage. */
function column(root: HTMLElement, { key, text }: Part, size: number, isNew: boolean) {
  const add = (to: Element) => to.appendChild(root.ownerDocument.createElement('span'));
  const element = add(root);
  const reel = add(element);
  const isLine = key[0] === 'w';
  // How far two texts are apart: whole pixels, so one arrives exactly where the text itself stands.
  const step = Math.round(size * (isLine ? 1.5 : 1.12));
  // Three are enough: one that goes, one that comes and one between them.
  const faces: HTMLElement[] = [];
  element.dataset.at = key[0];
  const col = {
    element,
    isLine,
    // A comma or a sign has nowhere to roll to, so it fades.
    rolls: isLine || digit.test(text),
    leaves: false,
    text: '',
    x: 0,
    slide: track(element, (x) => ({ transform: `translateX(${x}px)` })),
    fade: track(element, (opacity) => ({ opacity }), isNew && !isLine ? 0 : 1),
    turns: track(reel, (at) => ({ transform: `translateY(${-at * step}px)` })),
    /** What is still on its way, or waits for it. */
    runs: () => [col.slide, col.fade, col.turns].flatMap((one) => one.run() ?? []),
    face: (at: number) => (faces[((at % 3) + 3) % 3] ??= add(reel)),
    put(at: number, next: string) {
      const { style, dataset } = col.face(at);
      style.top = at * step + 'px';
      dataset.text = col.text = next;
      if (at) element.dataset.rolls = '';
    },
    place(x: number, width?: number, middle?: number) {
      col.x = x;
      // Letters of another font can push the whole line down, and a digit alone would not know.
      if (middle && !isLine) reel.style.top = middle + 'px';
      element.style.left = x + 'px';
      // A little more, or a line that just fits would end in dots.
      if (width) element.style.width = width + 0.02 + 'px';
    },
  };
  if (!isNew || !col.rolls) col.put(0, text);
  return col;
}

function rest(element: HTMLElement) {
  waiting.delete(element);
  stages.get(element)?.root.remove();
  stages.delete(element);
  delete element.dataset.rolling;
}

/** Lays out each part of a text in a box of its own, exactly where the text itself has it. */
function lay(root: HTMLElement, text: string, parts: Part[]) {
  const lane = root.appendChild(part(root.ownerDocument, 'span', 'lane'));
  let end = 0;
  for (const { key, text: piece, at } of parts) {
    // A line has the box of the element.
    if (key[0] === 'w') return lane;
    const box = root.ownerDocument.createElement('span');
    box.textContent = piece;
    lane.append(text.slice(end, at), box);
    end = at + piece.length;
  }
  lane.append(text.slice(end));
  return lane;
}

/** Where the parts of a text stand, seen from the element. */
function look(element: HTMLElement, lane: HTMLElement, all: Part[]) {
  const box = element.getBoundingClientRect();
  // It can be drawn larger or smaller than it is, as by `scale`. Its own width comes in whole pixels.
  const wide = element.offsetWidth;
  const scale = Math.abs(box.width - wide) < 1 ? 1 : box.width / wide;
  const left = box.left / scale + element.clientLeft;
  const parts = all.map((one, i) => {
    const { left: x, width, top, bottom } = (lane.children[i] ?? lane).getBoundingClientRect();
    const middle = ((top + bottom) / 2 - box.top) / scale - element.clientTop;
    return { ...one, x: x / scale - left, width: width / scale, middle };
  });
  // One that is too long can be drawn smaller than it says, and is then only replaced.
  const fits = parts.every(({ x, width }) => x > -1 && x + width < box.width / scale + 1);
  return { box, left, parts, fits };
}

/*
  Looks at the page as it was, and as it is. All that changes together shares these two looks, so
  twenty numbers do not lay out the page forty times.
*/
function flush() {
  const jobs = [...waiting];
  waiting.clear();
  const [before, after] = [true, false].map((isOld) => {
    const lanes = jobs.map(([element, { old, next, node, whole }]) => {
      const text = (node.data = isOld ? old : next);
      let stage = stages.get(element);
      if (!stage) {
        const root = made(part(element.ownerDocument, 'span', 'roll'));
        root.setAttribute('aria-hidden', 'true');
        stages.set(element, (stage = { root, columns: new Map() }));
        element.dataset.rolling = '';
      }
      const { root } = stage;
      // Also when the page has replaced all that there was.
      if (root.parentNode !== element) element.append(root);
      const parts = partsOf(text, localeOf(element), whole);
      return [element, lay(root, text, parts), parts] as const;
    });
    const looks = lanes.map((one) => look(...one));
    for (const [, lane] of lanes) lane.remove();
    return looks;
  });
  // Before anything is drawn, or each of them would ask for the styles of the whole page again.
  const clocks = jobs.map(([element]) => clockOf(stages.get(element)!.root));
  jobs.forEach(([element, job], i) => move(element, job, before![i]!, after![i]!, clocks[i]!));
}

/** The times and the curves of a stage. */
function clockOf(root: HTMLElement) {
  const style = root.ownerDocument.defaultView!.getComputedStyle(root);
  const { transitionDuration } = style;
  return {
    time: (at: number) => timeOf(transitionDuration, at),
    ease: curveOf(style, 'ease'),
    settle: curveOf(style, 'ease-settle'),
    size: parseFloat(style.fontSize),
  };
}

function move(
  element: HTMLElement,
  job: Job,
  before: Look,
  after: Look,
  { time, ease, settle, size }: ReturnType<typeof clockOf>,
) {
  const stage = stages.get(element)!;
  const { root, columns } = stage;
  const { box, left, parts } = after;
  const win = element.ownerDocument.defaultView!;
  const fade = { duration: time(1), easing: ease };
  const pace = { duration: time(0) && (job.time ?? time(0)), easing: settle };
  const isSeen = box.width && box.bottom > 0 && box.top < win.innerHeight;
  if (!isSeen || !before.fits || !after.fits || !(pace.duration || fade.duration))
    return rest(element);

  const falls = amountOf(parts) < amountOf(before.parts);
  const way = (job.direction ? job.direction === 'down' : falls) ? -1 : 1;
  function make(one: Look['parts'][number], isNew = false) {
    const col = column(root, one, size, isNew);
    col.place(one.x, one.width, one.middle);
    columns.set(one.key, col);
    return col;
  }
  if (!columns.size) for (const one of before.parts) make(one);
  // What has left by now goes, or a line that never comes to rest would grow without an end.
  for (const [key, col] of columns) {
    if (!col.leaves || col.runs().some(({ playState }) => playState !== 'finished')) continue;
    col.element.remove();
    columns.delete(key);
  }

  /** How far each part that stays is from its new place. */
  const ways = new Map<string, number>();
  // The element has moved too, where it stands in the middle or at the end of its line.
  for (const col of columns.values()) col.place(col.x + before.left - left);
  for (const { key, x } of parts) {
    const col = columns.get(key);
    if (col && !col.leaves) ways.set(key, col.x + col.slide.now() - x);
  }
  /** What comes or leaves goes along with the next part toward the point that stays. */
  function along(all: Part[], i: number) {
    const side = /^[pft]/.test(all[i]!.key) ? -1 : 1;
    let far: number | undefined;
    while (far === undefined && all[(i += side)]) far = ways.get(all[i]!.key);
    return far ?? 0;
  }

  let turning = 0;
  /**
   * Turns a column to its next text from where it stands, also back, and says how far that is. What
   * nobody has seen yet is only replaced, so many changes in a row are one move and never a queue.
   */
  function turn(col: Column, next: string, room = 0, from = col.turns.now()) {
    if (!col.rolls || next === col.text) return 0;
    const end = col.turns.end();
    let at = way > 0 ? Math.ceil(from) : Math.floor(from);
    if (col.face(at).dataset.text !== next) at = (end - from) * way >= 1 ? end : at + way;
    col.put(at, next);
    if (at !== end) {
      const isWaiting = pace.duration && !col.isLine && from === end;
      const wait = isWaiting ? Math.max(room, Math.min(STAGGER * turning++, LATEST)) : 0;
      col.turns.go(from, at, pace, wait);
    }
    return at - from;
  }

  // A new line keeps its distance to the one before it, however far that has come.
  let ahead = way;
  before.parts.forEach(({ key }, i) => {
    const col = columns.get(key);
    if (!col || parts.some((one) => one.key === key)) return;
    const from = col.slide.now();
    col.leaves = true;
    col.slide.go(from, from - along(before.parts, i), pace);
    const far = turn(col, '');
    if (col.isLine) ahead = far;
    else col.fade.go(col.fade.now(), 0, { duration: time(2), easing: ease });
  });
  parts.forEach((one, i) => {
    const known = columns.get(one.key);
    const col = known ?? make(one, true);
    const isNew = !known || col.leaves;
    const room = isNew && pace.duration ? ROOM : 0;
    col.slide.go(known ? col.x + col.slide.now() - one.x : along(parts, i), 0, pace);
    col.place(one.x, one.width, one.middle);
    col.leaves = false;
    const turned = turn(col, one.text, room, known || !col.isLine ? undefined : way - ahead);
    if (isNew && !col.isLine) col.fade.go(col.fade.now(), 1, fade, room);
    else if (turned && !pace.duration) col.fade.go(col.fade.now(FAINT), 1, fade);
  });

  const run = (stage.run = {});
  const all = [...columns.values()].flatMap((col) => col.runs().map(({ finished }) => finished));
  void Promise.allSettled(all).then(() => {
    // The next change can come in the moment this one ends.
    if (stage.run === run && !waiting.has(element)) rest(element);
  });
}

/** Puts back the stage when the page has only written the same text again, and taken it away. */
export function keepRolling(element: HTMLElement) {
  const root = stages.get(element)?.root;
  if (root && root.parentNode !== element && !waiting.has(element)) element.append(root);
}

// A copy takes the styles along, and without its ink the text could not be seen where it is pasted.
globalThis.document?.addEventListener('copy', () => [...stages.keys()].forEach(rest), true);

export function roll(element: HTMLElement, text: string, options: RollOptions = {}) {
  const stop = () => rest(element);
  const doc = element.ownerDocument;
  // What changes twice in one task changes once.
  const old = waiting.get(element)?.old ?? options.from ?? element.textContent!;
  if (element.textContent !== text) element.textContent = text;
  waiting.delete(element);
  if (old === text) return stop;
  const node = [...element.childNodes].find((one) => one.nodeType === 3) as Text | undefined;
  if (
    options.atOnce ||
    byKey() ||
    doc.hidden ||
    // Where the system has its own colors, a text cannot give up its ink.
    doc.defaultView!.matchMedia('(forced-colors: active)').matches ||
    // It is in several pieces, or in elements of the page, which are not ours to change.
    node?.data !== text
  )
    stop();
  else {
    if (!waiting.size) queueMicrotask(flush);
    waiting.set(element, { ...options, old, next: text, node });
  }
  return stop;
}

// A highlight, so the text stays one for whoever reads or copies it.
const highlights = globalThis.CSS?.highlights;
const quiet = highlights && new Highlight();
// Where the system has its own colors, every highlight looks like selected text.
const forced = highlights && matchMedia('(forced-colors: active)');
const name = () =>
  forced.matches ? highlights.delete('fui-quiet') : highlights.set('fui-quiet', quiet);
if (highlights) {
  name();
  forced.addEventListener('change', name);
}

/**
 * Lets some parts of a rolling text step back, such as its currency or its unit. `kinds` finds them
 * by the names that partsOf() gives. Call what comes back again after each change of the text, and
 * with `false` to end it.
 */
export function quietParts(element: HTMLElement, kinds: RegExp) {
  let ranges: Range[] = [];
  return (isOn: boolean) => {
    for (const range of ranges.splice(0)) quiet.delete(range);
    const node = element.firstChild as Text;
    // On its way the stage shows them. When that has left, this is asked again.
    if (!quiet || !isOn || 'rolling' in element.dataset) return;
    if (!node || node.data !== element.textContent) return;
    for (const { key, text, at } of partsOf(node.data, localeOf(element))) {
      if (!kinds.test(key)) continue;
      const range = element.ownerDocument.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + text.length);
      quiet.add(range);
      ranges.push(range);
    }
  };
}
