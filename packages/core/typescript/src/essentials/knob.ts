import { emitChange, formScope, part, writeInput } from '../advanced-forms/shared.js';
import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import type { Detail } from '../events.js';
import { localeOf } from '../locale.js';
import { curveOf, play, timeOf } from '../motion.js';
import { quietParts, roll } from '../roll.js';
import { fill, word } from '../words.js';

/*
  A dial that is set by hand. The value lives in a native range, so forms, keys and screen readers
  work by themselves. This draws the dial around it and lets a finger turn it.

  Places on the ring are counted in marks: 0 is the first one, and 1 the next. In the face that is
  only a line, a mark is one degree.
*/

/** How strongly the needle rests on a long mark, from 0 to 1. */
const PULL = 0.55;
/** How far around the pointer the marks grow, in degrees. */
const REACH = 36;

type Format = Detail<'fui:format'>;
interface Mark {
  node: SVGElement;
  isLong: boolean;
  grow?: number;
}

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
const isWhole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;
/** A limit as the browser reads it: one that is no number counts as if it was not there. */
const numberOf = (text: string, other: number) =>
  text.trim() && Number.isFinite(Number(text)) ? Number(text) : other;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The first of 1, 2, 5, 10, 20 … steps that is at least so large. */
function roundStep(step: number, least: number) {
  for (let ten = step; ; ten *= 10)
    for (const times of [1, 2, 5]) if (ten * times > least - 1e-9) return ten * times;
}

/** About how wide a text is, in the size of its font. */
const widthOf = (text: string) =>
  Array.from(text, (sign) =>
    /[\s.,:'’°]/.test(sign) ? 0.3 : /[\u2e80-\uffff]/.test(sign) ? 1 : 0.62,
  ).reduce((a, b) => a + b, 0);

let count = 0;

export function enhanceKnob(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('input[type="range"]')!;
  const output = root.querySelector<HTMLOutputElement>(':scope > output');
  const line = root.querySelector<HTMLElement>(':scope > [data-part="line"]');
  if (!input) return () => {};
  const doc = root.ownerDocument;
  const id = 'fui-knob-' + ++count;
  const paint = (node: ElementCSSInlineStyle, name: string, value: string | number) =>
    node.style.setProperty(name, String(value));

  function draw(to: Element, name: string, given: Record<string, string | number>, kind?: string) {
    const node = doc.createElementNS('http://www.w3.org/2000/svg', name) as SVGElement;
    for (const [key, value] of Object.entries(given)) node.setAttribute(key, String(value));
    if (kind) node.dataset.part = kind;
    return to.appendChild(node);
  }
  const dial = made(
    draw(root, 'svg', { 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMin slice' }, 'dial'),
  );
  const hand = draw(dial, 'g', {}, 'hand');
  const add = (name: string) => root.appendChild(made(part(doc, 'span', name)));
  // How it is now, for the eye and for a screen reader. The ring is the place to turn it.
  const figure = add('now');
  const note = add('note');
  const ring = add('ring');
  figure.ariaHidden = 'true';
  note.id = id + '-now';
  if (line) line.id ||= id + '-line';

  const style = getComputedStyle(root);
  // The styles say how long a move takes: a short way, a long one, and a fade.
  const pace = getComputedStyle(dial);
  const moving = getComputedStyle(hand);
  const time = (at: 0 | 1 | 2) => (byKey() ? 0 : timeOf(pace.transitionDuration, at));

  // ---- The scale, and the ring that is drawn for it.
  let min: number;
  let max: number;
  let step: number;
  /** How far the long marks are apart, and a value that has one. */
  let detent: number;
  let origin: number;
  let numbers: [short: Intl.NumberFormat, full: Intl.NumberFormat];
  let sweep = 270;
  let marks: Mark[] = [];
  /** How much of the value one mark is, and how many degrees. */
  let unit = 1;
  let each = 1;
  let drawn: string;
  // Without the last crumbs of a division, or a whole mark would not be one.
  const at = (value: number) => Math.round(((value - min) / unit) * 1e4) / 1e4;
  const isLongAt = (value: number) => isWhole((value - origin) / detent);
  const size = () => style.inlineSize + style.getPropertyValue('--fui-knob-sweep');

  function read() {
    min = numberOf(input.min, 0);
    max = Math.max(numberOf(input.max, 100), min + 1e-6);
    // Without steps of its own, it shows about a hundredth of the way.
    step = input.step === 'any' ? 10 ** Math.floor(Math.log10((max - min) / 100)) : 0;
    step ||= Math.max(0, numberOf(input.step, 1)) || 1;
    const places = Math.max(
      ...[String(step), input.min].map((at) => at.split('.')[1]?.length ?? 0),
    );
    numbers = [0, places].map(
      (least) =>
        new Intl.NumberFormat(localeOf(root), {
          minimumFractionDigits: least,
          maximumFractionDigits: places,
        }),
    ) as typeof numbers;
    // The size of the number fits the widest text, so it stays while somebody turns.
    widest = 0;
    for (const value of [min, max]) {
      const text = write(value);
      const said = say({ value, text });
      measure(said === text ? write(value, true) : said);
    }
  }
  const write = (value: number, isFull = false) =>
    numbers[Number(isFull)]!.format(value).replace('-', '\u2212') + (root.dataset.unit ?? '');
  function measure(text: string) {
    const wide = widthOf(text);
    if (wide > widest) paint(root, '--_wide', (widest = wide));
  }

  function build() {
    drawn = size();
    detent = Number(root.dataset.detent) || roundStep(step, (max - min) / 14);
    origin = isWhole(min / step) ? 0 : min;
    const width = parseFloat(drawn);
    // Nothing yet while it is hidden.
    if (!width) return;
    const { face } = root.dataset;
    const isLine = face === 'line';
    const isDots = face === 'dots';
    sweep = clamp(Number(style.getPropertyValue('--fui-knob-sweep')) || 270, 60, 340);
    // In a small dial the marks get shorter, but not as much, and their strokes stay.
    const long = 5 + 0.034 * width;
    const inner = width / 2 - 1.97 * long;
    const middle = inner + 0.36 * long;

    unit = (max - min) / sweep;
    if (!isLine) {
      const pixels = (radians(sweep) * middle) / (max - min);
      const least = isDots ? 7 + 0.3 * long : 4.2 + 0.18 * long;
      // Long marks stand apart, with as many short ones between them as there is room for.
      detent *= [1, 2, 5, 10].find((times) => detent * times * pixels >= 30) ?? 1;
      const steps = detent / step;
      const fits = (n: number) => isWhole(steps / n) || (isWhole(n / steps) && 120 % n === 0);
      let fine = clamp(Math.floor((detent * pixels) / least), 1, 60);
      while (fine > 1 && !fits(fine)) fine--;
      // One for each step may stand a little closer.
      if (steps > fine && isWhole(steps) && step * pixels > 0.85 * least) fine = Math.round(steps);
      unit = detent / fine;
      // Only where the value can stand on it, too.
      if (!isWhole(min / unit)) origin = min;
    }
    const total = at(max);
    each = sweep / total;

    dial.setAttribute('viewBox', [-width / 2, -width / 2, width, width].join(' '));
    dial.replaceChildren(hand);
    hand.replaceChildren();
    // Each mark has a piece of the ring for itself, so the two at the ends need half a piece more.
    const past = isLine ? 0 : 0.5;
    const end = radians(sweep / 2 + past * each);
    const [x, y] = [Math.sin(end) * middle, -Math.cos(end) * middle];
    const arc = {
      d: `M${-x} ${y}A${middle} ${middle} 0 ${Number(y > 0)} 1 ${x} ${y}`,
      pathLength: total + 2 * past,
    };
    const ink = draw(hand, 'g', isLine ? {} : { mask: `url(#${id})` });
    for (const name of ['rail', 'way']) draw(ink, 'path', arc, name);
    marks = [];
    if (!isLine) {
      const box = { x: -width, y: -width, width: 2 * width, height: 2 * width };
      const stencil = draw(dial, 'mask', { id, maskUnits: 'userSpaceOnUse', ...box });
      for (let i = 0; i <= total + 1e-6; i++) {
        const isLong = isLongAt(min + i * unit);
        const node = isDots
          ? draw(stencil, 'circle', { r: long * (isLong ? 0.17 : 0.106) }, 'mark')
          : draw(stencil, 'path', { d: 'M0 0V' + -long * (isLong ? 1 : 0.64) }, 'mark');
        paint(node, '--_turn', i * each - sweep / 2 + 'deg');
        marks.push({ node, isLong });
      }
    }
    const bar = (to: Element, name: string, w: number, h: number, more = 0) =>
      draw(
        to,
        'rect',
        { x: -w - more, y: -h - more, width: 2 * (w + more), height: 2 * (h + more), rx: w + more },
        name,
      );
    // Between dots, a dot for how it is now would be one more of them.
    if (isDots) bar(hand, 'here', 1, 0.26 * long);
    else draw(hand, 'circle', { r: 0.16 * long }, 'here');
    // The needle, and the frame around it for the focus: half its width, half its height.
    const wide = isDots ? 0.46 * long : isLine ? 0.14 * long : Math.max(1.25, 0.107 * long);
    const high = isDots ? wide : long * (isLine ? 0.78 : 0.887);
    const needle = draw(hand, 'g', {}, 'needle');
    bar(needle, 'grip', wide, high);
    bar(needle, 'focus', wide, high, 4);

    paint(root, '--_inner', inner + 'px');
    paint(root, '--_long', long + 'px');
    for (const node of [hand, figure]) paint(node, '--_each', each);
    paint(root, '--_middle', middle + 'px');
    paint(hand, '--_past', past);
    // The room that the ring leaves around the needle.
    const air = isDots ? wide + 0.5 : wide + (isLine ? 3 : 2.6);
    paint(hand, '--_air', air / (radians(each) * middle));
    // 44 pixels of ring to press. What lies inside it scrolls the page, and so does the opening.
    const far = width / 2 + 6;
    const edge = radians(Math.min(179.9, sweep / 2 + 14));
    const corner = (radius: number, turn: number) =>
      `${far + Math.sin(turn) * radius} ${far - Math.cos(turn) * radius}`;
    const bow = (radius: number, turn: number) =>
      `A${radius} ${radius} 0 ${Number(edge > Math.PI / 2)} ${Number(turn > 0)} ${corner(radius, turn)}`;
    const near = Math.max(far - 44, 8);
    ring.style.clipPath = `path("M${corner(far, -edge)}${bow(far, edge)}L${corner(near, edge)}${bow(near, -edge)}Z")`;
    trip?.cancel();
    paint(hand, '--_knob-set', (goal = at(input.valueAsNumber)));
  }

  // ---- How it moves. The needle has its goal at once, and runs out what is left of the way.
  let goal = 0;
  let trip: Animation | undefined;
  let lasts = 0;
  const isMoving = () => trip?.playState === 'running';
  function go(to: number, ease: 'ease-settle' | 'ease-spring' = 'ease-settle') {
    if (goal === to && isMoving() && !byKey()) return;
    const left = goal + Number(moving.getPropertyValue('--_knob-lag')) - to;
    const way = Math.abs(left) * each;
    trip?.cancel();
    paint(hand, '--_knob-set', (goal = to));
    lasts = time(way > sweep / 8 ? 1 : 0);
    if (lasts && way > 0.1) {
      trip = play(hand, { '--_knob-lag': [left, 0] }, lasts, curveOf(pace, ease));
      // Safari would show one frame of the end before the first.
      trip.startTime = doc.timeline.currentTime;
      // With less motion a short fade says that it has changed.
    } else if (way > 1 && time(2))
      play(hand.lastElementChild!, { opacity: [0.3, 1] }, time(2), 'ease');
  }
  /** The marks around the pointer grow, like reeds. Only those that change are touched. */
  function sway(to?: number, much = 0) {
    for (const [i, mark] of marks.entries()) {
      const away = to === undefined ? 1 : Math.min(1, (Math.abs(i - to) * each) / REACH);
      const grow = Math.round(much * (1 - away * away) ** 2 * 100) / 100;
      if (grow !== (mark.grow ?? 0)) paint(mark.node, '--_grow', (mark.grow = grow));
    }
  }

  // ---- What it says.
  const written = output?.textContent.trim() ?? '';
  // A bare number is written here, in the language of the page.
  const isOwn = /[^\p{Nd}\s.,'’+\-\u2212]/u.test(written);
  const start = input.value === input.defaultValue ? input.valueAsNumber : NaN;
  const quiet = output && quietParts(output, /^t/);
  const units = new MutationObserver(() => quiet?.(Boolean(root.dataset.unit)));
  // Also when the digits have come to rest.
  if (output) units.observe(output, { childList: true });
  const stops: Record<string, () => void> = {};
  let widest = 0;
  let last: { value: number; state: string; text: string; words: string } | undefined;

  /** A page that knows the value as a time or a price puts its own words in `detail.text`. */
  function say(detail: Format) {
    root.dispatchEvent(new CustomEvent('fui:format', { bubbles: true, detail }));
    return String(detail.text);
  }
  function show(isNew = false) {
    const value = input.valueAsNumber;
    const now = root.dataset.now ? Number(root.dataset.now) : undefined;
    const gap = now === undefined || Math.abs(value - now) < step / 2 ? 0 : value - now;
    const isOff = input.matches(':disabled');
    const state = isOff ? 'off' : gap > 0 ? 'above' : gap < 0 ? 'below' : 'same';
    if (isOff) letGo();
    root.dataset.state = state;
    root.toggleAttribute('data-instant', isNew || byKey());
    if (!isNew && value !== last?.value && !held) go(at(value));

    const nowText = now === undefined ? '' : say({ value: now, text: write(now) });
    const short = write(value);
    const detail: Format = { value, text: short, now, state, line: line?.dataset[state] };
    let text = say(detail);
    // The page may listen only later, and has written the first value itself until then.
    if (text === short && value === start && isOwn && !root.dataset.unit) text = written;
    const full = text === short ? write(value, true) : text;
    const words = fill(detail.line, { value: text, now: nowText }) ?? '';

    input.setAttribute('aria-valuetext', text);
    figure.textContent = nowText;
    note.textContent = nowText && word(root, 'nowLabel', { value: nowText })!;
    // Without it the ring is lit from its start, or from zero when that is somewhere on it.
    const zero = min < 0 && max > 0 ? 0 : min;
    const from = now === undefined ? zero : clamp(now, min, max);
    for (const node of [hand, figure]) paint(node, '--_knob-now', at(from));

    measure(full);
    const options = {
      direction: last && value < last.value ? 'down' : 'up',
      time: isMoving() ? lasts : time(0),
      atOnce: isNew,
    } as const;
    if (output) stops.output = roll(output, full, { ...options, from: last?.text });
    if (line && (words || last?.words))
      stops.line = roll(line, words, { ...options, whole: state !== last?.state });
    last = { value, state, text: full, words };
  }
  function redraw() {
    read();
    build();
    show(true);
  }

  // ---- The hand.
  let held: { id: number; turn: number; last: number; from: string; passed: number } | undefined;
  /** Where a pointer is: degrees from the top, and how far out, from 0 to 1. */
  function place({ clientX, clientY }: PointerEvent) {
    const { left, top, width } = ring.getBoundingClientRect();
    const [x, y] = [clientX - left - width / 2, clientY - top - width / 2];
    return { turn: (Math.atan2(x, -y) * 180) / Math.PI, far: (2 * Math.hypot(x, y)) / width };
  }
  const valueAt = (turn: number) => min + (turn / sweep + 0.5) * (max - min);
  function put(value: number) {
    const before = input.value;
    writeInput(input, String(value));
    if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function turnTo(turn: number) {
    const { transitionDuration } = pace;
    const raw = valueAt(turn);
    const inside = clamp(raw, min, max);
    const passed = Math.round((inside - origin) / detent);
    if (timeOf(transitionDuration)) {
      sway(at(inside), 1);
      // A long mark jumps a little when the needle passes it.
      const mark =
        Math.abs(passed - held!.passed) === 1 && marks[Math.round(at(origin + passed * detent))];
      if (mark)
        play(
          mark.node,
          { scale: [1.03, 1] },
          timeOf(transitionDuration),
          curveOf(pace, 'ease-spring'),
        );
    }
    held!.passed = passed;
    put(inside);
    // Slow on a long mark and quick between two, but never away from the finger.
    const wave = (2 * Math.PI) / detent;
    const rest = (PULL / wave) * Math.sin(wave * (inside - origin));
    // Past an end it gives way a little and holds.
    const over = Math.abs(raw - inside);
    const most = (max - min) / 40;
    return at(inside - rest + (Math.sign(raw - inside) * most * over) / (over + 3 * most));
  }
  function letGo() {
    if (!held) return;
    const { from } = held;
    held = undefined;
    root.removeAttribute('data-held');
    sway();
    // It falls into its place. A needle that is still on a long way just goes on.
    go(at(input.valueAsNumber), isMoving() ? 'ease-settle' : 'ease-spring');
    if (input.value !== from) input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const scope = formScope(root, input, () => {
    read();
    show();
  });
  const { options } = scope;
  ring.addEventListener(
    'pointerdown',
    (event) => {
      if (held || event.button || !event.isPrimary || input.matches(':disabled')) return;
      event.preventDefault();
      // A script that moves the focus would show the frame for the keys.
      root.toggleAttribute('data-pressed', true);
      input.focus({ preventScroll: true });
      ring.setPointerCapture(event.pointerId);
      const turn = clamp(place(event).turn, -sweep / 2, sweep / 2);
      root.toggleAttribute('data-held', true);
      held = { id: event.pointerId, turn, last: turn, from: input.value, passed: NaN };
      go(turnTo(turn));
    },
    options,
  );
  ring.addEventListener(
    'pointermove',
    (event) => {
      const { turn, far } = place(event);
      if (held?.id === event.pointerId) {
        // In the very middle a finger has no direction.
        if (far < 0.12) return;
        // Counted on from the last place, so the open part never leads from one end to the other.
        held.turn += ((((turn - held.last + 180) % 360) + 360) % 360) - 180;
        held.last = turn;
        paint(hand, '--_knob-set', (goal = turnTo(held.turn)));
      } else if (!held && event.pointerType === 'mouse' && !input.matches(':disabled'))
        sway(at(valueAt(turn)), timeOf(pace.transitionDuration) ? 0.6 : 0);
    },
    options,
  );
  ring.addEventListener('pointerleave', () => held || sway(), options);
  for (const type of ['pointerup', 'pointercancel'] as const)
    ring.addEventListener(type, ({ pointerId }) => held?.id === pointerId && letGo(), options);
  // The other keys belong to the range. These two go to the next long mark.
  input.addEventListener(
    'keydown',
    (event) => {
      root.removeAttribute('data-pressed');
      const way = { PageUp: 1, PageDown: -1 }[event.key];
      if (!way) return;
      event.preventDefault();
      const from = (input.valueAsNumber - origin) / detent;
      let next = way > 0 ? Math.floor(from + 1e-6) : Math.ceil(from - 1e-6);
      let to: number;
      const { value } = input;
      // A long mark between two steps can lead back to the value it had, so take the one after it.
      do {
        next += way;
        to = clamp(origin + next * detent, min, max);
        writeInput(input, String(to));
      } while (input.value === value && to > min && to < max);
      if (input.value !== value) emitChange(input);
    },
    options,
  );
  input.addEventListener('input', () => show(), options);
  input.addEventListener('blur', () => root.removeAttribute('data-pressed'), options);

  // ---- What the page changes.
  const scales = ['data-unit', 'data-detent', 'data-face', 'min', 'max', 'step'];
  const observer = new MutationObserver((records) => {
    if (records.some(({ attributeName }) => scales.includes(attributeName!))) redraw();
    else show();
  });
  observer.observe(root, {
    attributeFilter: ['data-now', 'data-unit', 'data-detent', 'data-face'],
  });
  observer.observe(input, { attributeFilter: ['min', 'max', 'step', 'value'] });
  if (line)
    observer.observe(line, {
      attributeFilter: ['above', 'same', 'below', 'off'].map((name) => 'data-' + name),
    });
  const sizes = new ResizeObserver(() => size() !== drawn && redraw());

  const hadText = input.getAttribute('aria-valuetext');
  const mine = [note.id, ...(line ? [line.id] : [])];
  const described = () => (input.getAttribute('aria-describedby') ?? '').split(' ');
  const others = () => described().filter((id) => id && !mine.includes(id));
  const describe = (ids: string[]) =>
    ids.length
      ? input.setAttribute('aria-describedby', ids.join(' '))
      : input.removeAttribute('aria-describedby');
  describe([...others(), ...mine]);
  root.dataset.ready = '';
  redraw();
  quiet?.(Boolean(root.dataset.unit));
  sizes.observe(dial);
  return () => {
    observer.disconnect();
    sizes.disconnect();
    scope.dispose();
    trip?.cancel();
    units.disconnect();
    quiet?.(false);
    for (const stop of Object.values(stops)) stop();
    for (const node of [dial, figure, note, ring]) node.remove();
    describe(others());
    if (hadText === null) input.removeAttribute('aria-valuetext');
    else input.setAttribute('aria-valuetext', hadText);
    for (const name of ['ready', 'held', 'pressed', 'instant', 'state']) delete root.dataset[name];
  };
}
