import type { Point, Row, Series } from './chart.js';
import { made } from '../enhance.js';
import { word } from '../words.js';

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
 * The parts of a ring that starts at the top and goes clockwise, in every language. `at` finds the
 * part at a place in the plot, and -1 in the middle or outside.
 */
function ringOf({ size, width, gap, radius, shares }: Geometry & { shares: number[] }) {
  const middle = size / 2;
  const outer = middle;
  const inner = Math.max(0, outer - Math.min(width, outer * 0.6));
  const angles = anglesOf(shares, (gap + 2) / Math.max(inner, 1));
  let start = 0;
  const ends = angles.map((angle) => (start += angle));
  const paths = ends.map((to, index) =>
    shares.length === 1
      ? wholePath({ middle, outer, inner })
      : partPath({ middle, outer, inner, from: ends[index - 1] ?? 0, to, gap, radius }),
  );
  function at({ x, y }: Point, slack: number) {
    const [across, up] = [x - middle, middle - y];
    const distance = Math.hypot(across, up);
    if (distance < inner - slack || distance > outer + slack) return -1;
    const angle = (Math.atan2(across, up) + turn) % turn;
    const found = ends.findIndex((end) => angle < end);
    return found < 0 ? ends.length - 1 : found;
  }
  return { paths, at, hole: inner * 2 };
}

/**
 * Parts of a whole. Every row with an amount is a part of the ring, the middle says the total or the
 * part that is read, and the legend has them all with their amounts and shares.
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
    return rows
      .map((row, place) => {
        const own = /^[1-4]$/.test(row.color!);
        // The color belongs to the row, and stays when another one leaves the ring.
        const slot = own ? Number(row.color) - 1 : row.color ? 0 : slots++;
        const value = row.values[column.index];
        return { ...row, place, column, value, slot, color: own ? undefined : row.color };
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
  function measure() {
    const style = win.getComputedStyle(plot);
    const length = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    return {
      size: plot.clientWidth,
      width: length('--_ring-width'),
      gap: length('--_ring-gap'),
      radius: length('--_bar-radius'),
    };
  }

  /** Draw what the table says. Returns what the chart reads, or nothing when there are no parts. */
  function draw(data: ChartData, { size, width, gap, radius }: Geometry) {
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
      const round = { cx: size / 2, cy: size / 2, r: (size - width) / 2, 'stroke-width': width };
      svg.append(node('circle', { ...round, 'data-mark': 'track' }));
      const words = root.dataset.empty || word(root, 'emptyLabel');
      plot.replaceChildren(svg, piece('p', 'empty', words));
      return;
    }
    const ring = ringOf({
      size,
      width,
      gap,
      radius,
      shares: parts.map(({ value }) => value / sum),
    });
    const marks = parts.map((part, index) => {
      const group = node('g', {});
      tell(group, part);
      const path = node('path', { d: ring.paths[index], 'data-mark': 'part' });
      path.toggleAttribute('data-highlight', part.highlight);
      if (group.getAttribute('data-round') === '1') {
        const id = prefix + '-part-' + index;
        group.append(stripes(id));
        path.style.fill = `url(#${id})`;
      }
      group.append(path);
      svg.append(group);
      return path;
    });
    const marked = parts.find(({ highlight }) => highlight);
    svg.toggleAttribute('data-highlighted', Boolean(marked));
    const last = plot.querySelector('svg');
    if (last && middle.parentElement === plot) last.replaceWith(svg);
    else plot.replaceChildren(svg, middle);
    // The figure is as large for every part, so the longest one sets its size.
    const longest = Math.max(...[total[0], ...parts.map(({ text }) => text)].map((s) => s.length));
    middle.style.setProperty('--_letters', String(longest));
    middle.style.setProperty('--_hole', ring.hole + 'px');
    const rest = marked ? [marked.text, marked.label] : total;
    /** Show one part in the middle, or what stands there when none is read. */
    function say(index: number) {
      const part = parts![index];
      items.forEach((item, at) => item.toggleAttribute('data-active', at === index));
      plot.toggleAttribute('data-pressable', Boolean(part?.link));
      const [amount, name] =
        part && root.dataset.readout !== 'none' ? [part.text, part.label] : rest;
      figure.textContent = amount;
      words.textContent = name;
    }
    say(-1);
    const slack: Record<string, number> = { mouse: 8, pen: 8, touch: 16 };
    return {
      svg,
      marks: marks.map((mark) => [mark]),
      rows: parts,
      series: [parts[0].column],
      // The keys go through the parts as through the rows of the table.
      lying: true,
      nearest: (pointer: Point & { type: string }) => ring.at(pointer, slack[pointer.type] ?? 8),
      say,
    };
  }

  /** The chart has become another one. */
  function leave() {
    if (!parts) return;
    parts = undefined;
    items = [];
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
      else if (pointed && !plot.contains(event.target as Node)) hide();
      pointed = index >= 0;
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    ({ pointerType }) => {
      if (pointed && pointerType !== 'touch') hide();
      pointed = false;
    },
    { signal },
  );
  root.addEventListener(
    'pointerdown',
    (event) => {
      finger = event.pointerType === 'touch';
      armed = !finger || items[entry(event)]?.hasAttribute('data-active');
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (event) => {
      const index = entry(event);
      if (index < 0) return;
      if (armed && parts![index].link) press(parts![index].link, event);
      else if (armed && finger) hide();
      else show(index);
    },
    { signal },
  );
  return { measure, draw, leave, owns: (event: Event) => entry(event) >= 0 };
}
