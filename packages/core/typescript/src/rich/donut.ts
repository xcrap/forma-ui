import type { Point, Row, Series } from './chart.js';
import { byKey, followInput } from '../by-key.js';
import { made } from '../enhance.js';
import { play, timeOf } from '../motion.js';
import { retry } from '../retry.js';
import { word } from '../words.js';

// Only a donut has a number that rolls. Until this is here, the next text is there at once.
let roll: typeof import('../roll.js').roll | undefined;
const loadRoll = /* @__PURE__ */ retry(() =>
  import('../on-demand/rolling-number.js').then((file) => (roll = file.roll)),
);

interface Ring {
  middle: number;
  outer: number;
  inner: number;
}
interface Arc extends Ring {
  from: number;
  to: number;
  gap: number;
  radius: number;
}
interface Geometry {
  size: number;
  width: number;
  gap: number;
  radius: number;
  /** How much thicker the part is that is read. */
  grow: number;
  /** How far the fine line is from the ring. */
  apart: number;
  /** The room that both have inside the plot. */
  inset: number;
}
interface ChartData {
  series: Series[];
  rows: Row[];
}
interface Tools {
  root: HTMLElement;
  plot: HTMLElement;
  prefix: string;
  signal: AbortSignal;
  node: <K extends keyof SVGElementTagNameMap>(
    name: K,
    attrs: Record<string, string | number>,
  ) => SVGElementTagNameMap[K];
  tell: (element: HTMLElement | SVGElement, part: { slot: number; color?: string }) => void;
  stripes: (id: string) => SVGElement;
  numbers: (options?: Intl.NumberFormatOptions) => Intl.NumberFormat;
  inFull: (value: number) => string;
  show: (index: number) => void;
  hide: () => void;
  /** The pointer has left, and may be on its way to another part. */
  away: () => void;
  press: (link: HTMLElement, event: MouseEvent | KeyboardEvent) => void;
}

const turn = Math.PI * 2;

/**
 * How far around each part goes. One that is too small to be seen gets as much as it needs for that,
 * and the others share the rest.
 */
function anglesOf(shares: number[], least: number) {
  const needed = Math.min(least, turn / shares.length / 2);
  const small = shares.map((share) => share * turn < needed);
  const taken = small.filter(Boolean).length * needed;
  const others = shares.reduce((sum, share, index) => sum + (small[index] ? 0 : share), 0);
  return shares.map((share, index) =>
    small[index] ? needed : ((turn - taken) * share) / (others || 1),
  );
}

/**
 * One part of the ring, clockwise from one angle to another. Its ends are straight and parallel to
 * the ends beside them, so the gap is as wide inside as outside, and their corners are a little round.
 */
function partPath({ middle, outer, inner, from, to, gap, radius }: Arc) {
  const half = Math.sin(Math.min((to - from) / 2, Math.PI / 2));
  const most = half < 1 ? (inner * half - gap / 2) / (1 - half) : Infinity;
  const round = Math.max(0, Math.min(radius, (outer - inner) / 2, most));
  const side = gap / 2 + round;
  /** The place at a distance along the end of the part, and so far beside its line. */
  const spot = (angle: number, along: number, beside: number) =>
    [
      middle + along * Math.sin(angle) + beside * Math.cos(angle),
      middle - along * Math.cos(angle) + beside * Math.sin(angle),
    ]
      .map((number) => Math.round(number * 1000) / 1000)
      .join(' ');
  // The corners are circles inside the part, and these say where they leave the arcs and the ends.
  const lean = (size: number) => Math.asin(Math.min(1, side / size));
  const reach = (size: number) => Math.sqrt(Math.max(0, size * size - side * side));
  const [far, near] = [outer - round, inner + round];
  const large = (size: number) => Number(to - from - 2 * lean(size) > Math.PI);
  const corner = (end: string) => `A${round} ${round} 0 0 1 ${end}`;
  return (
    `M${spot(from, reach(far), gap / 2)}${corner(spot(from + lean(far), outer, 0))}` +
    `A${outer} ${outer} 0 ${large(far)} 1 ${spot(to - lean(far), outer, 0)}` +
    `${corner(spot(to, reach(far), -gap / 2))}L${spot(to, reach(near), -gap / 2)}` +
    `${corner(spot(to - lean(near), inner, 0))}` +
    `A${inner} ${inner} 0 ${large(near)} 0 ${spot(from + lean(near), inner, 0)}` +
    `${corner(spot(from, reach(near), gap / 2))}Z`
  );
}

/** A whole ring, for a part that is everything. */
function wholePath({ middle, outer, inner }: Ring) {
  const circle = (size: number, sweep: number) =>
    `M${middle} ${middle - size}` +
    `A${size} ${size} 0 1 ${sweep} ${middle} ${middle + size}` +
    `A${size} ${size} 0 1 ${sweep} ${middle} ${middle - size}Z`;
  return circle(outer, 1) + circle(inner, 0);
}

/**
 * A part between two borders, also on its way there. One that is nearly nothing or nearly everything
 * has no room for the whole gap.
 */
function shapeOf({ gap, radius, ...arc }: Arc) {
  const size = arc.to - arc.from;
  const others = (turn - size) * arc.inner;
  if (others < 0.01) return wholePath(arc);
  return partPath({
    ...arc,
    gap: Math.max(0, Math.min(gap, size * arc.inner - 2, others)),
    radius: Math.min(radius, others * 3),
  });
}

/** A number on its way to another one. Its run knows how far it has come, so the page is not asked. */
function way(start: number) {
  let [from, to] = [start, start];
  let run: Animation | undefined;
  const now = () => to + (from - to) * (1 - (run?.effect!.getComputedTiming().progress ?? 1));
  return {
    now,
    /** On from where it is, and without a run it is there at once. */
    go(goal: number, next?: Animation) {
      [from, to, run] = [now(), goal, next];
    },
  };
}
type Way = ReturnType<typeof way>;
interface Lane {
  mark?: SVGPathElement;
  from: Way;
  to: Way;
  thick: Way;
}

/**
 * Parts of a whole. Every row with an amount is a part of the ring, the middle says the total or the
 * part that is read, and the legend has them all with their amounts and shares.
 *
 * It starts at the top and goes clockwise, in every language. With new amounts its borders move, and
 * a fine line runs to the part that is read. A key has all of it there at once.
 */
export function donutOf({
  root,
  plot,
  prefix,
  signal,
  node,
  tell,
  stripes,
  numbers,
  inFull,
  show,
  hide,
  away,
  press,
}: Tools) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  /** An element with a name to reach it by. */
  function piece<K extends keyof HTMLElementTagNameMap>(tag: K, part: string, text?: string) {
    const element = doc.createElement(tag);
    element.dataset.part = part;
    if (text) element.textContent = text;
    return element;
  }
  const middle = made(piece('div', 'middle'));
  const figure = piece('b', 'figure');
  const words = piece('span', 'figure-label');
  middle.append(figure, words);
  // What is drawn now, and nothing while the chart has another variant.
  let parts: (ReturnType<typeof partsOf>[number] & { share?: string })[] | undefined;
  let items: Element[] = [];
  let keys: string | undefined;
  let warned = false;
  // The label that the list of parts has got here, and whether its entries are read.
  let label: string | undefined;
  let pointed = false;
  // A finger is on a name, and its click is still to come.
  let pressed = false;

  // Where the parts begin and end and how thick they are, by name. It outlives the drawing, which is
  // another one after every change. One that has no amount any more closes before it goes.
  let lanes = new Map<string, Lane>();
  // Both ends of the fine line. They count on past the top, so it always takes the short way.
  const line = [way(0), way(turn)] as const;
  let runs: Animation[] = [];
  let frame = 0;
  let said: string | undefined;
  // The part that was shown last. Everything is -1, and nothing yet undefined.
  let last: number | undefined;
  let moves = false;
  let finish: (() => void) | undefined;
  let stripeCount = 0;
  let stops: (() => void)[] = [];
  const isGoing = () => runs.some(({ playState }) => /running|paused/.test(playState));
  /** One of the times that the styles give the plot: far, near and an answer. */
  function clock(at: number) {
    const style = win.getComputedStyle(plot);
    const time = byKey() ? 0 : timeOf(style.transitionDuration, at);
    if (!time) return;
    const run = play(middle, [], time, style.transitionTimingFunction);
    runs.push(run);
    return run;
  }
  function rest() {
    win.cancelAnimationFrame(frame);
    for (const run of runs.splice(0)) run.cancel();
    for (const stop of stops.splice(0)) stop();
    lanes.clear();
    last = undefined;
  }
  // Half way it would stand there for ever.
  signal.addEventListener('abort', () => {
    for (const run of runs) run.cancel();
    finish?.();
    rest();
  });

  /** The rows that have an amount. The others take no part, and neither does their color. */
  function partsOf({ series, rows }: ChartData) {
    const column = series.find(({ index }) =>
      rows.some(({ values }) => Number.isFinite(values[index])),
    );
    if (!column) return [];
    if (!warned && rows.some(({ values }) => values[column.index] < 0)) {
      warned = true;
      console.warn('A donut leaves out the rows with a value below zero:', root);
    }
    let slots = 0;
    // The color of the text, for all that have none of their own.
    const ink = 'ink' in root.dataset ? 'var(--_part-ink)' : undefined;
    const seen = new Map<string, number>();
    return rows
      .map((row, place) => {
        const own = /^[1-4]$/.test(row.color!);
        // The color belongs to the row, and stays when another one leaves the ring.
        const slot = own ? Number(row.color) - 1 : row.color || ink ? 0 : slots++;
        const value = row.values[column.index];
        // Two rows can have one label.
        const nth = (seen.get(row.label) ?? 0) + 1;
        seen.set(row.label, nth);
        const name = row.label + '\n' + nth;
        const color = own ? undefined : row.color || ink;
        return { ...row, name, place, column, value, slot, color };
      })
      .filter(({ value }) => value > 0)
      .map((part) => ({ ...part, text: part.texts[column.index] || inFull(part.value) }));
  }

  function drawLegend(total: string) {
    const legend = root.querySelector<HTMLElement>('[data-part="legend"]');
    if (!legend) return [];
    const wanted = JSON.stringify(
      parts!.map(({ label, text, share, slot, color, link }) => [
        label,
        text,
        share,
        slot,
        color,
        Boolean(link),
      ]),
    );
    if (wanted !== keys || legend.firstElementChild !== items[0]) {
      keys = wanted;
      legend.replaceChildren(
        ...parts!.map((part) => {
          const item = doc.createElement('li');
          tell(item, part);
          item.toggleAttribute('data-pressable', Boolean(part.link));
          item.append(piece('span', 'name', part.label), piece('b', 'value', part.text));
          // Amounts that are shares already are not said twice.
          if (parts!.some(({ text, share }) => text !== share))
            item.append(piece('small', 'share', part.share));
          return item;
        }),
      );
    }
    // The middle of the ring is a drawing, so a screen reader finds the total here.
    if (!legend.hasAttribute('aria-label') || legend.getAttribute('aria-label') === label) {
      label = total;
      legend.setAttribute('aria-label', label);
    }
    return Array.from(legend.children);
  }

  /** All that is measured. The figure in the middle takes its size from the length of its text. */
  function measure(): Geometry {
    const style = win.getComputedStyle(plot);
    const length = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    return {
      size: plot.clientWidth,
      width: length('--_ring-width'),
      gap: length('--_ring-gap'),
      radius: length('--_bar-radius'),
      grow: length('--_ring-grow'),
      apart: length('--_ring-apart'),
      inset: length('--_ring-inset'),
    };
  }

  /** Draw what the table says. Returns what the chart reads, or nothing when there are no parts. */
  function draw(data: ChartData, { size, width, gap, radius, grow, apart, inset }: Geometry) {
    win.cancelAnimationFrame(frame);
    parts = partsOf(data);
    const sum = Number(parts.reduce((sum, { value }) => sum + value, 0).toPrecision(12));
    const percent = numbers({
      style: 'percent',
      notation: 'standard',
      minimumSignificantDigits: undefined,
      maximumSignificantDigits: undefined,
      roundingIncrement: undefined,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    for (const part of parts) {
      const share = part.value / sum;
      // One that is there is not nothing, and one with others beside it is not everything.
      part.share =
        share < 0.005
          ? '<' + percent.format(0.01)
          : share >= 0.995 && share < 1
            ? '>' + percent.format(0.99)
            : percent.format(share);
    }
    const total = [inFull(sum), word(root, 'totalLabel')];
    items = drawLegend(total.toReversed().join(', '));
    root.toggleAttribute('data-no-data', !parts.length);
    if (!size) return;
    const svg = node('svg', { viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' });
    if (!parts.length) {
      rest();
      const round = { cx: size / 2, cy: size / 2, r: (size - width) / 2, 'stroke-width': width };
      svg.append(node('circle', { ...round, 'data-mark': 'track' }));
      const words = root.dataset.empty || word(root, 'emptyLabel');
      plot.replaceChildren(svg, piece('p', 'empty', words));
      return;
    }
    loadRoll().catch(() => {});
    const center = size / 2;
    const outer = center - inset;
    const inner = Math.max(0, outer - Math.min(width, outer * 0.6));
    const angles = anglesOf(
      parts.map(({ value }) => value / sum),
      (gap + 2) / Math.max(inner, 1),
    );
    let reached = 0;
    const ends = angles.map((angle) => (reached += angle));

    // The same parts with other amounts move their borders. Others are there at once, and so are
    // parts in another order: they would go through each other.
    const now = JSON.stringify(parts.map(({ name, value }) => [name, value]));
    const starts = parts.flatMap(({ name }) => lanes.get(name)?.from.now() ?? []);
    const isInOrder = starts.every((start, at) => !at || start > starts[at - 1] - 1e-6);
    moves = starts.length > 0 && isInOrder && (now !== said || isGoing());
    said = now;
    const run = moves ? clock(0) : undefined;
    const before = lanes;
    // A new part opens where the one before it ends.
    let edge = 0;
    lanes = new Map(
      parts.map(({ name }, index) => {
        const lane = before.get(name) ?? { from: way(edge), to: way(edge), thick: way(0) };
        edge = lane.to.now();
        lane.from.go(ends[index - 1] ?? 0, run);
        lane.to.go(ends[index], run);
        return [name, lane];
      }),
    );
    if (run) {
      let border = 0;
      // In the order in which they stand, as one can be closing already.
      const standing = [...before].sort(([, one], [, other]) => one.from.now() - other.from.now());
      for (const [name, lane] of standing) {
        const index = parts.findIndex((part) => part.name === name);
        if (index >= 0) border = ends[index];
        else {
          lanes.set(name, lane);
          for (const end of [lane.from, lane.to]) end.go(border, run);
          svg.append(lane.mark!.parentElement!);
        }
      }
    }

    const marks = parts.map((part) => {
      const group = node('g', {});
      tell(group, part);
      const path = node('path', { 'data-mark': 'part' });
      path.toggleAttribute('data-highlight', part.highlight);
      if (group.getAttribute('data-round') === '1') {
        // One that is closing keeps its own.
        const id = prefix + '-part-' + ++stripeCount;
        group.append(stripes(id));
        path.style.fill = `url(#${id})`;
      }
      group.append(path);
      svg.append(group);
      lanes.get(part.name)!.mark = path;
      return path;
    });
    const marked = parts.find(({ highlight }) => highlight);
    svg.toggleAttribute('data-highlighted', Boolean(marked));
    const r = outer + apart;
    const outline = node('circle', { cx: center, cy: center, r, 'data-mark': 'outline' });
    svg.append(outline);
    const old = plot.querySelector('svg');
    if (old && middle.parentElement === plot) old.replaceWith(svg);
    else plot.replaceChildren(svg, middle);
    // The figure is as large for every part, so the longest one sets its size.
    const longest = Math.max(...[total[0], ...parts.map(({ text }) => text)].map((s) => s.length));
    middle.style.setProperty('--_letters', String(longest));
    middle.style.setProperty('--_hole', inner * 2 + 'px');

    /** Everything where it is at this moment, and again in the next frame while it moves. */
    function paint() {
      const goes = isGoing();
      if (goes) frame = win.requestAnimationFrame(paint);
      else runs = [];
      for (const [name, { mark, from, to, thick }] of lanes) {
        if (!goes && !marks.includes(mark!)) {
          mark!.parentElement!.remove();
          lanes.delete(name);
          continue;
        }
        const more = (grow / 2) * thick.now();
        const arc = { middle: center, outer: outer + more, inner: inner - more, gap, radius };
        mark!.setAttribute('d', shapeOf({ ...arc, from: from.now(), to: to.now() }));
      }
      const [from, to] = line.map(({ now }) => now());
      // It is as long as its part, without the gap.
      const cut = Math.max(0, Math.min(gap / r, turn - (to - from)));
      const dash = Math.max(0, to - from - cut) * r;
      outline.setAttribute('stroke-dasharray', `${dash} ${turn * r - dash}`);
      // A circle begins on the right, and a ring at the top.
      outline.setAttribute('stroke-dashoffset', String((turn / 4 - from - cut / 2) * r));
    }

    /** Send the fine line to a part, or around everything. */
    function follow(index: number, far?: Animation, near?: Animation) {
      const [start, end] = line;
      const here = (start.now() + end.now()) / 2;
      if (index < 0) {
        start.go(here - turn / 2, far);
        return end.go(here + turn / 2, far);
      }
      const half = angles[index] / 2;
      let goal = ends[index] - half;
      if (end.now() - start.now() < turn - 0.01) goal += Math.round((here - goal) / turn) * turn;
      else {
        // A whole circle opens on the far side, so both of its ends run the same way.
        start.go(goal - turn / 2);
        end.go(goal + turn / 2);
        near = far;
      }
      // The end in front hurries, and the one behind follows.
      start.go(goal - half, goal > here ? far : near);
      end.go(goal + half, goal > here ? near : far);
    }
    /** Show one part in the middle, or what stands there when none is read. */
    function say(index: number) {
      const part = parts![index];
      items.forEach((item, at) => item.toggleAttribute('data-active', at === index));
      plot.toggleAttribute('data-pressable', Boolean(part?.link));
      followInput(plot);
      const isOther = last !== undefined && last !== index;
      const goes = moves || isOther;
      const own = part ?? marked;
      // Before anything is asked of the styles, or a new line would fade in.
      for (const name of ['style', 'data-series']) outline.removeAttribute(name);
      if (own) tell(outline, own);
      const shown = root.dataset.readout === 'none' ? marked : own;
      const texts = shown
        ? [shown.text, [shown.label, shown.note].filter(Boolean).join(', ')]
        : total;
      [figure, words].forEach((element, at) => {
        if (!roll) element.textContent = texts[at]!;
        else
          stops[at] = roll(element, texts[at]!, {
            // The way that the line goes. With new amounts the number says which way.
            direction: isOther ? (index > last! ? 'up' : 'down') : undefined,
            whole: element === words,
            atOnce: !goes,
          });
      });
      const at = own ? parts!.indexOf(own) : -1;
      const far = goes ? clock(0) : undefined;
      follow(at, far, isOther && !moves ? clock(1) : far);
      const quick = goes && grow ? clock(2) : undefined;
      for (const [name, { thick }] of lanes) thick.go(Number(name === own?.name), quick);
      last = index;
      moves = false;
      win.cancelAnimationFrame(frame);
      paint();
      finish = paint;
    }
    /** The part at a place in the plot, and -1 in the middle or outside. */
    function nearest({ x, y, type }: Point & { type: string }) {
      const slack = (type === 'touch' ? 16 : 8) + grow * 2;
      const [across, up] = [x - center, center - y];
      const distance = Math.hypot(across, up);
      if (distance < inner - slack || distance > outer + slack) return -1;
      const angle = (Math.atan2(across, up) + turn) % turn;
      const found = ends.findIndex((end) => angle < end);
      return found < 0 ? ends.length - 1 : found;
    }
    return {
      svg,
      marks: marks.map((mark) => [mark]),
      rows: parts,
      series: [parts[0].column],
      // The keys go through the parts as through the rows of the table.
      lying: true,
      nearest,
      say,
    };
  }

  /** The chart has become another one. */
  function leave() {
    if (!parts) return;
    rest();
    parts = undefined;
    items = [];
    pointed = false;
    const legend = root.querySelector<HTMLElement>('[data-part="legend"]');
    if (label && legend?.getAttribute('aria-label') === label) legend.removeAttribute('aria-label');
  }

  // An entry of the legend reads its part as the ring does, and a finger that presses it once more
  // means the row.
  const entry = ({ target }: Event) => {
    const item =
      parts && (target as HTMLElement).closest?.<HTMLLIElement>('[data-part="legend"] > li');
    return item ? items.indexOf(item) : -1;
  };
  let armed = false;
  let finger = false;
  root.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch') return;
      const index = entry(event);
      if (index >= 0) show(index);
      else if (pointed && !plot.contains(event.target as Node)) away();
      pointed = index >= 0;
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    ({ pointerType }) => {
      if (pointed && pointerType !== 'touch') away();
      pointed = false;
    },
    { signal },
  );
  root.addEventListener(
    'pointerdown',
    (event) => {
      finger = event.pointerType === 'touch';
      pressed = entry(event) >= 0;
      armed = !finger || items[entry(event)]?.hasAttribute('data-active');
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const index = entry(event);
      pressed = false;
      if (index < 0) return;
      if (armed && parts![index].link) press(parts![index].link, event);
      else if (armed && finger) hide();
      else show(index);
    },
    { signal },
  );
  return {
    measure,
    draw,
    leave,
    owns: (event: Event) => entry(event) >= 0,
    isPointed: () => pointed || pressed,
  };
}
