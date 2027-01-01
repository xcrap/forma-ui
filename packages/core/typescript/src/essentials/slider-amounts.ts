import type { BehaviorList } from '../enhance.js';
import { formScope, part, writeInput } from '../advanced-forms/shared.js';
import { byKey } from '../by-key.js';
import { made } from '../enhance.js';
import { curveOf, play, timeOf } from '../motion.js';
import { enhanceSliderInputs } from './slider-inputs.js';

/*
  How much there is at each place, drawn above the line of a Slider, as bars or as one curve. The
  values stay in its native ranges. This draws what stands over them and is the hand for them: a
  thumb is under the finger between two steps as well, and a pull between the two moves both.

  A place is a share of the way, from 0 at the first value to 1 at the last.
*/

/** How far beside a thumb a press still takes it, in pixels. A finger gets more. */
const NEAR = 18;
/** How much the bar at a held thumb grows, in pixels. */
const SWAY = 7;
/** The longest that a wave over the bars takes to set off, in milliseconds. */
const WAVE = 110;
/** How many points the curve has. */
const POINTS = 57;

interface Held {
  id: number;
  /** Where the pointer was first, and where it is. */
  first: number;
  now: number;
  /** The places and the values of the thumbs when it was pressed. */
  begun: number[];
  from: string[];
  /** Which thumb it is. Without one, both. */
  one: number | undefined;
  /** What to keep between the finger and the thumb, and how far one that runs to it has to go. */
  grip: number;
  slip: number;
  /** Between the thumbs it may still be a press, and two at one place wait for the direction. */
  waits: boolean;
  /** Where the thumbs are seen, which is also between two steps. */
  seen: number[];
  /** Measured once, or each move would make the browser lay out the page again. */
  box: { start: number; width: number; isRtl: boolean };
}

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
const paint = (node: HTMLElement, name: string, value: string | number) =>
  node.style.setProperty(name, String(value));

/** A smooth curve through heights from 0 to 1. */
function curveThrough(heights: number[]) {
  const third = 1 / 3 / (heights.length - 1);
  const tilts = heights.map((height, i) => {
    const [before, after] = [heights[i - 1] ?? height, heights[i + 1] ?? height];
    return (after - before) / 6;
  });
  const spot = (x: number, height: number) => x.toFixed(4) + ' ' + (1 - height).toFixed(4);
  return heights
    .map((height, i) => {
      const x = i / (heights.length - 1);
      if (!i) return 'M' + spot(0, height);
      const near = spot(x - 2 * third, heights[i - 1]! + tilts[i - 1]!);
      return `C${near} ${spot(x - third, height - tilts[i]!)} ${spot(x, height)}`;
    })
    .join('');
}

let count = 0;

function enhanceAmounts(root: HTMLElement) {
  const ranges = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="range"]')).slice(
    0,
    2,
  );
  const [low] = ranges;
  if (!low || root.dataset.orientation === 'vertical') return () => {};
  const isPair = ranges.length > 1;
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  /** What carries the thumbs, and the lengths that they still have to go. */
  const line = low.closest<HTMLElement>('[data-part="control"]') ?? low;
  const lags = isPair ? ['--_slider-low-lag', '--_slider-lag'] : ['--_slider-lag'];
  const box = made(part(doc, 'div', 'amounts'));
  box.ariaHidden = 'true';
  const plot = part(doc, 'div', 'plot');
  box.append(plot);
  line.before(box);

  const style = win.getComputedStyle(root);
  const lag = win.getComputedStyle(line);
  // The styles say how long a move takes: an answer, a short way and a long one.
  const pace = win.getComputedStyle(box);
  const time = (at: 0 | 1 | 2) => (byKey() ? 0 : timeOf(pace.transitionDuration, at));
  const width = () => plot.clientWidth;

  function scale() {
    const min = Number(low!.min || 0);
    const size = Number(low!.max || 100) - min || 1;
    // With `any` there are none, and this is not a number.
    const step = Number(low!.step || 1);
    // The last step can be short of the greatest value.
    return { min, size, step, end: step ? (Math.floor(size / step + 1e-6) * step) / size : 1 };
  }
  function placeOf(value: number) {
    const { min, size } = scale();
    return (value - min) / size;
  }
  const places = () => ranges.map((range) => placeOf(range.valueAsNumber));
  /** From where to where it is chosen. With one thumb that is from the start. */
  const chosen = (at: number[]) => (isPair ? (at as [number, number]) : ([0, at[0]!] as const));
  const lagOf = (i: number) => parseFloat(lag.getPropertyValue(lags[i]!)) || 0;
  /** Written only where it is read, or every bar would have to hear of each move. */
  const carriers = () => (curves ? [line, plot] : [line]);

  // ---- What is drawn.
  let held: Held | undefined;
  let sizes: number[] = [];
  /** Where each amount stands. */
  let spots: number[] = [];
  let bars: (HTMLElement & { grow?: number })[] = [];
  let curves: NodeListOf<SVGPathElement> | undefined;
  let heights: number[] = [];
  let points: HTMLElement[] = [];
  let last: readonly number[] | undefined;
  let calming: number | undefined;
  let frame = 0;

  /** What the amounts come to around a place, so the curve shows the shape and not each bump. */
  function soften(place: number) {
    let [sum, all] = [0, 0];
    for (const [i, size] of sizes.entries()) {
      const weight = Math.exp(-(((spots[i]! - place) * 23) ** 2) / 2);
      sum += weight * size;
      all += weight;
    }
    return all && sum / all;
  }

  function build() {
    const old = sizes;
    const amounts = (root.dataset.amounts ?? '')
      .split(/[\s,]+/)
      .filter(Boolean)
      // What is no number counts as nothing, and so does one that was divided by zero.
      .map((text) => (Number.isFinite(Number(text)) ? Math.max(0, Number(text)) : 0));
    const most = Math.max(...amounts) || 1;
    const many = amounts.length;
    // One more than there are steps, and each stands on a value, such as a year.
    const isOn = many > 1 && many === Math.round(scale().size / (Number(low!.step) || 1)) + 1;
    sizes = amounts.map((amount) => (amount ? Math.max(amount / most, 0.03) : 0));
    spots = amounts.map((_, i) => (isOn ? i / (many - 1) : (i + 0.5) / many));
    const wasCurve = curves;
    const moves = old.length && time(0) > 0;
    win.cancelAnimationFrame(frame);
    calm();
    if (root.dataset.face === 'curve') {
      if (!curves) {
        const drawing =
          '<svg data-part="curve" viewBox="0 0 1 1" preserveAspectRatio="none"><path data-part="area"/><path data-part="edge"/></svg>';
        plot.innerHTML = `${drawing}<div data-part="chosen">${drawing}</div>`;
        bars = [];
        points = ranges.map(() => plot.appendChild(part(doc, 'i', 'point')));
        curves = plot.querySelectorAll<SVGPathElement>('path');
      }
      const soft = Array.from({ length: POINTS }, (_, i) => soften(i / (POINTS - 1)));
      const top = Math.max(...soft) || 1;
      const goal = soft.map((height) => height / top);
      if (moves && wasCurve) bend(goal);
      else draw(goal);
    } else {
      curves = undefined;
      points = [];
      last = undefined;
      // New amounts grow out of the old ones.
      const grows = moves && !wasCurve;
      bars = sizes.map((size, i) => {
        const bar = part(doc, 'i', 'bar');
        paint(bar, '--_at', spots[i]!);
        paint(bar, '--_size', grows ? old[Math.floor(((i + 0.5) / many) * old.length)]! : size);
        return bar;
      });
      paint(plot, '--_count', many);
      plot.replaceChildren(...bars);
      color(places());
      if (grows) {
        plot.getBoundingClientRect();
        for (const [i, bar] of bars.entries()) {
          paint(bar, '--_wait', Math.round(spots[i]! * WAVE) + 'ms');
          paint(bar, '--_size', sizes[i]!);
        }
        calmSoon();
      }
    }
    if (moves && Boolean(wasCurve) !== Boolean(curves))
      play(plot, { opacity: [0, 1] }, time(1), curveOf(style, 'ease'));
  }

  function draw(next: number[]) {
    heights = next;
    const path = curveThrough(next);
    for (const curve of curves!)
      curve.setAttribute('d', curve.dataset.part === 'area' ? path + 'V1H0Z' : path);
    ride(held?.seen ?? places());
  }
  /** The curve goes from its old shape to the new one. */
  function bend(goal: number[]) {
    const from = heights;
    const begin = win.performance.now();
    const lasts = time(2);
    const step = (now: number) => {
      const way = 1 - (1 - clamp((now - begin) / lasts, 0, 1)) ** 4;
      draw(goal.map((height, i) => from[i]! + (height - from[i]!) * way));
      if (way < 1) frame = win.requestAnimationFrame(step);
    };
    frame = win.requestAnimationFrame(step);
  }
  /** What is between the thumbs is lit, and a point rides on the curve over each of them. */
  function ride(at: number[]) {
    const [from, to] = chosen(at);
    paint(plot, '--_from', from);
    paint(plot, '--_to', to);
    for (const [i, point] of points.entries()) {
      const where = clamp(at[i]!, 0, 1) * (POINTS - 1);
      const left = Math.min(Math.floor(where), POINTS - 2);
      const height = heights[left]! + (heights[left + 1]! - heights[left]!) * (where - left);
      paint(point, '--_at', at[i]!);
      paint(point, '--_size', height);
    }
  }

  /** Once a wave is off its delays go, or the next answer to a hand would be late. */
  function calm() {
    win.clearTimeout(calming);
    for (const bar of bars) bar.style.removeProperty('--_wait');
  }
  function calmSoon() {
    win.clearTimeout(calming);
    calming = win.setTimeout(calm, WAVE + 40);
  }
  /** Lights the bars between the thumbs. Many at once go as a wave from where the thumb was. */
  function color(at: number[]) {
    const [from, to] = chosen(at);
    const jumps = !held && last && time(0) > 0;
    for (const [i, bar] of bars.entries()) {
      const spot = spots[i]!;
      const isIn = spot >= from - 1e-6 && spot <= to + 1e-6;
      if (isIn === bar.hasAttribute('data-in')) continue;
      if (jumps) {
        const way = Math.min(...last!.map((one) => Math.abs(one - spot)));
        paint(bar, '--_wait', Math.round(Math.min(1, way * 2) * WAVE) + 'ms');
      }
      bar.toggleAttribute('data-in', isIn);
    }
    last = [from, to];
    if (jumps) calmSoon();
  }
  /** The bars at a held thumb rise a little, like reeds. Only those that change are touched. */
  function sway(at: number[] = []) {
    for (const [i, bar] of bars.entries()) {
      const away = Math.min(...at.map((one) => Math.abs(one - spots[i]!))) * bars.length;
      const grow =
        sizes[i] && away < 6 ? Math.round(SWAY * Math.exp(-(away * away) / 7) * 10) / 10 : 0;
      if (grow !== (bar.grow ?? 0)) paint(bar, '--_grow', (bar.grow = grow) + 'px');
    }
  }
  const look = (at: number[]) => (curves ? ride(at) : color(at));

  // ---- The page, a key or a form sets a value: the thumbs glide there, and a key has it at once.
  let seen = places();
  const trips: Animation[][] = ranges.map(() => []);
  function travel(i: number, from: number, lasts: number) {
    for (const trip of trips[i]!) trip.cancel();
    for (const node of carriers()) paint(node, lags[i]!, '0px');
    if (!lasts || Math.abs(from) < 0.5) return;
    trips[i] = carriers().map((node) => {
      const frames = { [lags[i]!]: [from + 'px', '0px'] };
      const trip = play(node, frames, lasts, curveOf(style, 'ease-settle'));
      // Safari would show one frame of the end before the first.
      trip.startTime = doc.timeline.currentTime;
      return trip;
    });
  }
  function show() {
    const now = places();
    root.toggleAttribute('data-instant', byKey());
    if (!held) {
      for (const [i, place] of now.entries()) {
        if (seen[i] === place) continue;
        const gap = (seen[i]! - place) * width() + lagOf(i);
        travel(i, gap, time(Math.abs(gap) > 120 ? 2 : 1));
      }
      look(now);
    }
    seen = now;
  }

  // ---- The hand.
  function put(values: (string | number)[]) {
    const before = ranges.map(({ value }) => value);
    // Both first, so nobody sees them pass each other.
    for (const [i, range] of ranges.entries()) writeInput(range, String(values[i]));
    for (const [i, range] of ranges.entries())
      if (range.value !== before[i]) range.dispatchEvent(new Event('input', { bubbles: true }));
  }
  /** Says that the values are chosen now, where they are others than before. */
  function settle(before: string[]) {
    for (const [i, range] of ranges.entries())
      if (range.value !== before[i]) range.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function measure() {
    const { left, right, width } = plot.getBoundingClientRect();
    const isRtl = style.direction === 'rtl';
    return { start: isRtl ? right : left, width, isRtl };
  }
  const placeAt = (x: number, { start, width, isRtl }: Held['box']) =>
    (isRtl ? start - x : x - start) / width;
  const free = (i: number) => !ranges[i]!.matches(':disabled');
  /** The thumb that is nearest. Of two at one place, the one that can go there. */
  function nearest(at: number, now: number[]) {
    if (!isPair || !free(1)) return 0;
    if (!free(0)) return 1;
    const way = now.map((place) => Math.abs(place - at));
    return way[0] === way[1] ? Number(at > now[0]!) : Number(way[1]! < way[0]!);
  }
  /** The thumb has the focus, and it and its point show that they are held. */
  function hold() {
    const { one } = held!;
    ranges[one ?? 0]!.focus({ preventScroll: true });
    for (const list of [ranges, points])
      for (const [i, node] of list.entries())
        node.toggleAttribute('data-held', one === undefined || one === i);
  }

  function move() {
    const mine = held!;
    const { now, one, grip, slip, begun, from, box } = mine;
    const finger = placeAt(now, box) - grip;
    // At an end it gives way a little, and holds.
    const give = (over: number) => {
      const far = over * box.width;
      return (8 * far) / (Math.abs(far) + 40) / box.width;
    };
    const at = [...begun];
    // The page can have moved the other one meanwhile.
    const values: (string | number)[] = ranges.map(({ value }) => value);
    const { min, size, step, end } = scale();
    if (one === undefined) {
      const [low, high] = from.map((value) => placeOf(Number(value))) as [number, number];
      const by = clamp(finger, -low, end - high);
      // By whole steps, so the two keep what is between them.
      const whole = step || size / 1000;
      const much = Math.round((by * size) / whole) * whole;
      for (const i of [0, 1]) {
        at[i]! += by + give(finger - by);
        values[i] = Number(from[i]) + much;
      }
      put(values);
    } else {
      const now = places();
      const inside = clamp(finger, one ? now[0]! : 0, isPair && !one ? now[1]! : end);
      values[one] = min + inside * size;
      put(values);
      for (const [i, place] of places().entries())
        if (i === one) {
          // Where the page holds it back is an end too, such as next to the other one.
          const most = Math.abs(place - inside) * size > (step || 0) ? place : inside;
          at[i] = most + give(finger - most) + slip;
        } else if (ranges[i]!.value !== from[i]) at[i] = place;
    }
    mine.seen = at;
    // The page can take all of it away when it hears of a value.
    if (held !== mine) return;
    // The value is right at once, and what is seen is where the finger is.
    for (const [i, real] of places().entries())
      for (const node of carriers())
        paint(node, lags[i]!, ((at[i]! - real) * box.width).toFixed(2) + 'px');
    look(at);
    if (time(0)) sway(one === undefined ? at : [at[one]!]);
  }
  /** A press beside the thumbs: the nearest one runs to the finger, and is with it from then on. */
  function reach(mine: Held) {
    const begin = win.performance.now();
    const lasts = time(0);
    const far = lasts && mine.begun[mine.one!]! - placeAt(mine.now, mine.box);
    const step = (now: number) => {
      if (held !== mine) return;
      const left = lasts && 1 - clamp((now - begin) / lasts, 0, 1);
      mine.slip = far * left ** 3;
      move();
      if (left) win.requestAnimationFrame(step);
    };
    step(begin);
  }
  function letGo(isCancelled: boolean) {
    const { from, waits, now, begun, box, one, seen: left } = held!;
    const isOther = (i: number) => one !== undefined && one !== i;
    for (const node of [...ranges, ...points]) node.removeAttribute('data-held');
    delete root.dataset.held;
    // The finger scrolls the page instead.
    if (isCancelled) put(from.map((value, i) => (isOther(i) ? ranges[i]!.value : value)));
    held = undefined;
    const real = places();
    for (const [i, place] of left.entries())
      travel(i, (place - real[i]!) * box.width, waits ? 0 : time(1));
    seen = real;
    look(real);
    sway();
    if (waits && one === undefined && !isCancelled) {
      // It was a press between the two, and no pull. The nearest one comes.
      const values: (string | number)[] = [...from];
      const at = placeAt(now, box);
      const near = nearest(at, begun);
      const { min, size } = scale();
      values[near] = min + at * size;
      ranges[near]!.focus({ preventScroll: true });
      put(values);
    }
    settle(from);
  }

  const scope = formScope(root, low, show, ranges);
  const { options } = scope;
  box.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button || !event.isPrimary || !ranges.some((_, i) => free(i))) return;
      // The last one was let go where nobody could hear of it, or is another hand.
      if (held) letGo(false);
      event.preventDefault();
      const frame = measure();
      const at = placeAt(event.clientX, frame);
      const begun = places().map((place, i) => place + lagOf(i) / frame.width);
      const most = event.pointerType === 'touch' ? NEAR + 6 : NEAR;
      const isAt = (place: number) => Math.abs(place - at) * frame.width <= most;
      const meet = isPair && isAt(begun[0]!) && (begun[1]! - begun[0]!) * frame.width < 2;
      // Of two at one place it is the one with the more room, until a pull says which.
      const near = nearest(meet ? Number(begun[0]! <= 0.5) : at, begun);
      const isThumb = isAt(begun[near]!);
      const isMiddle = isPair && !isThumb && at > begun[0]! && at < begun[1]! && free(0) && free(1);
      for (const trip of trips.flat()) trip.cancel();
      calm();
      // A script that moves the focus would show the frame for the keys.
      root.toggleAttribute('data-pressed', true);
      root.removeAttribute('data-instant');
      held = {
        id: event.pointerId,
        first: event.clientX,
        now: event.clientX,
        begun,
        from: ranges.map(({ value }) => value),
        one: isMiddle ? undefined : near,
        grip: isMiddle ? at : isThumb ? at - begun[near]! : 0,
        slip: 0,
        waits: isMiddle || meet,
        seen: begun,
        box: frame,
      };
      root.dataset.held = isMiddle ? 'both' : 'one';
      hold();
      box.setPointerCapture(event.pointerId);
      if (!isMiddle && !isThumb) reach(held);
      else move();
    },
    options,
  );
  box.addEventListener(
    'pointermove',
    (event) => {
      if (!held) {
        if (event.pointerType === 'touch') return;
        const frame = measure();
        const at = placeAt(event.clientX, frame);
        const now = places();
        const isThumb = now.some((place) => Math.abs(place - at) * frame.width <= NEAR);
        const isMiddle = isPair && at > now[0]! && at < now[1]!;
        root.dataset.over = isThumb ? 'thumb' : isMiddle ? 'middle' : 'line';
        return;
      }
      if (event.pointerId !== held.id) return;
      // It was let go where this could not hear of it.
      if (!event.buttons) return letGo(false);
      held.now = event.clientX;
      if (held.waits) {
        const way = held.now - held.first;
        if (Math.abs(way) < 4) return;
        held.waits = false;
        if (held.one !== undefined) {
          // Of two at one place, the one that goes that way.
          const up = Number(held.box.isRtl ? way < 0 : way > 0);
          if (free(up)) held.one = up;
          hold();
        }
      }
      move();
    },
    options,
  );
  for (const type of ['pointerup', 'pointercancel'] as const)
    box.addEventListener(
      type,
      ({ pointerId }) => held?.id === pointerId && letGo(type === 'pointercancel'),
      options,
    );
  box.addEventListener('pointerleave', () => held || delete root.dataset.over, options);

  // With Shift the arrows move both, as the middle does for a hand.
  root.addEventListener(
    'keydown',
    (event) => {
      root.removeAttribute('data-pressed');
      if (!isPair || !event.shiftKey || !ranges.includes(event.target as HTMLInputElement)) return;
      const more = style.direction === 'rtl' ? -1 : 1;
      const way = { ArrowUp: 1, ArrowDown: -1, ArrowRight: more, ArrowLeft: -more }[event.key];
      if (!way || !free(0) || !free(1)) return;
      event.preventDefault();
      const { min, size, step, end } = scale();
      const from = ranges.map(({ value }) => value);
      const [a, b] = from.map(Number) as [number, number];
      const by = clamp(way * (step || size / 100), min - a, min + end * size - b);
      put([a + by, b + by]);
      settle(from);
    },
    options,
  );
  line.addEventListener('focusout', () => held || root.removeAttribute('data-pressed'), options);
  root.addEventListener('input', show, options);

  // ---- What the page says about the shape, for who cannot see it.
  const note = part(doc, 'span', 'note');
  note.id = 'fui-amounts-' + ++count;
  note.hidden = true;
  box.append(note);
  /** The ids that the page has written there, which a message of a form can change at any time. */
  const others = () =>
    (low!.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== note.id);
  function describe(isOn = true) {
    const words = isOn ? (root.dataset.amountsLabel ?? '') : '';
    if (note.textContent !== words) note.textContent = words;
    const ids = [...others(), ...(words ? [note.id] : [])].join(' ');
    if (ids === (low!.getAttribute('aria-describedby') ?? '')) return;
    if (ids) low!.setAttribute('aria-describedby', ids);
    else low!.removeAttribute('aria-describedby');
  }

  const observer = new MutationObserver((records) => {
    const isWords = ({ attributeName }: MutationRecord) =>
      attributeName === 'data-amounts-label' || attributeName === 'aria-describedby';
    if (records.some(isWords)) describe();
    if (records.every(isWords)) return;
    build();
    show();
  });
  observer.observe(root, { attributeFilter: ['data-amounts', 'data-face', 'data-amounts-label'] });
  for (const range of ranges)
    observer.observe(range, { attributeFilter: ['min', 'max', 'step', 'aria-describedby'] });
  describe();
  build();
  return () => {
    observer.disconnect();
    scope.dispose();
    held = undefined;
    win.cancelAnimationFrame(frame);
    win.clearTimeout(calming);
    for (const trip of trips.flat()) trip.cancel();
    for (const name of lags) line.style.removeProperty(name);
    for (const node of ranges) node.removeAttribute('data-held');
    for (const name of ['held', 'over', 'pressed', 'instant']) delete root.dataset[name];
    describe(false);
    box.remove();
  };
}

/** What a Slider loads only when it asks for it. */
export const sliderMoreBehaviors: BehaviorList = [
  ['[data-fui="slider"][data-amounts]', enhanceAmounts],
  ['[data-fui="slider"][data-input-target]', enhanceSliderInputs],
];
