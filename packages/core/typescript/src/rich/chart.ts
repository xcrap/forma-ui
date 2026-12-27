import { byKey, followInput } from '../by-key.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { localeOf } from '../locale.js';
import { timeOf } from '../motion.js';
import { word } from '../words.js';
import { createChartTrip, type Box, type Marks } from './chart-trip.js';
import { donutOf } from './donut.js';
import { figuresOf } from './figures.js';

export type Point = { x: number; y: number };
type Pointer = Point & { type: string };
type Bar = {
  at: number;
  width: number;
  from: number;
  to: number;
  radius: number;
  lying: boolean;
  back: number;
};
type Span = [from: number, to: number];
type Tint = { slot: number; color?: string; previous?: boolean };
export type Series = Tint & { index: number; label: string };
export type Row = {
  color?: string;
  label: string;
  highlight: boolean;
  values: number[];
  texts: string[];
  link?: HTMLElement | null;
  note?: string;
  name?: string;
  place?: number;
  share?: string;
};
// DOM attributes and CSS properties stringify the chart's numeric coordinates and counts.
type Mark<T extends Element> = T & {
  setAttribute(name: string, value: string | number | boolean): void;
};
type Plot = Mark<HTMLElement> & {
  style: CSSStyleDeclaration & { setProperty(name: string, value: number): void };
};
type Label = Mark<SVGTextElement>;
type Axes = {
  guide?: Mark<SVGLineElement>;
  spans: Span[][];
  stacked: boolean;
  width: number;
  height: number;
  reach: number;
  half: number;
  x(index: number): number;
  place(index: number): number;
};
type Drawing = {
  svg: SVGSVGElement;
  rows: Row[];
  series: Series[];
  marks: SVGElement[][];
  lying: boolean;
  active?: number;
} & (
  | (Axes & { nearest?: never; say?: never })
  | ({ [K in keyof Axes]?: never } & {
      nearest(pointer: Pointer): number;
      say(index: number): void;
    })
);
type Steps = Generator<undefined, void>;

const svgNs = 'http://www.w3.org/2000/svg';
let count = 0;

/**
 * Round limits and about four steps that people can count in: 1, 2, 2.5 or 5. The axis starts at
 * zero unless it may fit the values.
 */
function scale(values: number[], fit: boolean) {
  const floor = fit ? Math.min(...values) : 0;
  const ceiling = fit ? Math.max(...values) : 0;
  const minimum = Math.min(floor, ...values);
  const maximum = Math.max(ceiling, ...values);
  const rough = (maximum - minimum || Math.abs(maximum) || 4) / 4;
  const power = Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5].find((size) => size * 10 ** power >= rough) ?? 10;
  const interval = step * 10 ** power;
  // Divided by a tenth or a hundredth, a whole number of steps can come out a hair above or below.
  const first = Math.floor(minimum / interval + 1e-9);
  const last = Math.max(Math.ceil(maximum / interval - 1e-9), first + 1);
  // For the same reason a line keeps the decimals of its step and no others.
  const decimals = Math.min(100, Math.max(0, (step === 2.5 ? 1 : 0) - power));
  return {
    minimum,
    maximum,
    ticks: Array.from({ length: last - first + 1 }, (_, i) =>
      Number(((first + i) * interval).toFixed(decimals)),
    ),
  };
}

/**
 * Four colors, and three ways to draw them: whole, then in dashes or stripes, then in dots or as an
 * outline. The legend and the values under the pointer show the same.
 */
function tell(element: Mark<HTMLElement | SVGElement>, { slot, color, previous }: Tint) {
  element.setAttribute('data-series', slot % 4);
  const round = Math.floor(slot / 4) % 3;
  if (round) element.setAttribute('data-round', round);
  if (previous) element.setAttribute('data-previous', '');
  if (color) element.style.setProperty('--_ink-of-series', color);
}

/** Where a bar ends that carries a value. The smallest one is still a line. */
function endOf({ from, to, back }: Bar) {
  const way = to === from ? back : Math.sign(to - from);
  return [way, from + way * Math.max(1, Math.abs(to - from))];
}
function boxOf(bar: Bar): Box {
  const { at, width, from, lying } = bar;
  const [, end] = endOf(bar);
  const [near, far] = [Math.min(from, end), Math.max(from, end)];
  return lying ? [near, at, far, at + width] : [at, near, at + width, far];
}

/** A bar from one value to another, rounded only at the end that carries the value. */
function barPath(bar: Bar) {
  const { at, width, from, radius, lying } = bar;
  const [way, end] = endOf(bar);
  const round = Math.min(radius, width / 2, Math.abs(end - from));
  const shoulder = end - way * round;
  const spot = (across: number, along: number) =>
    lying ? along + ' ' + across : across + ' ' + along;
  const sweep = way < 0 === lying ? 0 : 1;
  const arc = (across: number, along: number) =>
    `A${round} ${round} 0 0 ${sweep} ${spot(across, along)}`;
  return (
    `M${spot(at, from)}L${spot(at, shoulder)}${arc(at + round, end)}` +
    `L${spot(at + width - round, end)}${arc(at + width, shoulder)}L${spot(at + width, from)}Z`
  );
}

/**
 * A path through points. As a curve it goes through every point and never above or below its two
 * neighbors (Fritsch and Carlson), so it does not show a value that nobody measured.
 */
function linePath(points: Point[], straight?: boolean) {
  const [first, ...rest] = points;
  const start = first.x + ' ' + first.y;
  if (straight || points.length < 3) return start + rest.map(({ x, y }) => `L${x} ${y}`).join('');
  const steps = rest.map(({ x, y }, i) => {
    const width = x - points[i].x;
    return { width, slope: (y - points[i].y) / width };
  });
  const tilts = points.map((_, i) => {
    const before = steps[i - 1];
    const after = steps[i];
    if (!before || !after) return undefined;
    const mean =
      (before.slope * after.width + after.slope * before.width) / (before.width + after.width);
    const least = Math.min(Math.abs(before.slope), Math.abs(after.slope), Math.abs(mean) / 2);
    return (Math.sign(before.slope) + Math.sign(after.slope)) * least;
  });
  const end = tilts.length - 1;
  tilts[0] = (3 * steps[0].slope - tilts[1]!) / 2;
  tilts[end] = (3 * steps[end - 1].slope - tilts[end - 1]!) / 2;
  const round = (number: number) => Math.round(number * 100) / 100;
  return (
    start +
    steps
      .map(({ width }, i) => {
        const [from, to] = [points[i], points[i + 1]];
        const third = width / 3;
        const near = [from.x + third, from.y + third * tilts[i]!].map(round).join(' ');
        const far = [to.x - third, to.y - third * tilts[i + 1]!].map(round).join(' ');
        return `C${near} ${far} ${to.x} ${to.y}`;
      })
      .join('')
  );
}

/** The charts that will be drawn next. */
const waiting = new Set<Steps>();

/** What a legend has switched off. It belongs to the chart and not to one run of the script. */
const switched = new WeakMap<HTMLElement, Set<string>>();

/**
 * Charts that start together are drawn together, one step after the other. The browser lays the whole
 * page out whenever something is measured after a change, so this way it does that once for all of
 * them.
 */
function together(steps: Steps) {
  if (!waiting.size)
    queueMicrotask(() => {
      let going = [...waiting];
      waiting.clear();
      while (going.length)
        going = going.filter((each) => {
          try {
            return !each.next().done;
          } catch (error) {
            // One that fails does not keep the others from being drawn.
            reportError(error);
            return false;
          }
        });
    });
  waiting.add(steps);
}

export function enhanceChart(root: HTMLElement) {
  const table = root.querySelector('table')!;
  const plot = root.querySelector<Plot>('[data-part="plot"]')!;
  if (!table || !plot) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const prefix = 'fui-chart-' + ++count;
  const readout = made(doc.createElement('div'));
  readout.dataset.part = 'readout';
  readout.hidden = true;
  let drawing: Drawing | undefined;
  // Where the pointer rests in the plot, while it reads values.
  let pointer: Pointer | undefined;
  // The row that the arrow keys have come to.
  let cursor: number | undefined;
  // The series that the legend has switched off, by name, so new data keeps the choice.
  if (!switched.has(root)) switched.set(root, new Set());
  const off = switched.get(root)!;
  let keys: string | undefined;
  const trip = createChartTrip();

  function node<K extends keyof SVGElementTagNameMap>(
    name: K,
    attrs: Record<string, string | number>,
    text?: string,
  ) {
    const element: Mark<SVGElementTagNameMap[K]> = doc.createElementNS(svgNs, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (text != null) element.textContent = text;
    return element;
  }

  /** What fills a bar or a part in the second round of colors, in the color of its group. */
  function stripes(id: string) {
    const size = { width: 5, height: 5, patternUnits: 'userSpaceOnUse' };
    const pattern = node('pattern', { id, ...size, patternTransform: 'rotate(45)' });
    pattern.append(
      node('rect', { width: 5, height: 5, 'data-mark': 'tint' }),
      node('rect', { width: 2.5, height: 5 }),
    );
    return pattern;
  }

  /** What a heading says, without the note that stands in it. */
  function nameOf(cell: HTMLElement | null | undefined) {
    const note = cell?.querySelector<HTMLElement>('[data-part="note"]');
    const text = cell?.textContent.trim() ?? '';
    return note ? text.replace(note.textContent, '').trim() : text;
  }
  /** Its number, which a cell can state apart from the text that people read. */
  const numberOf = (cell: HTMLTableCellElement | null | undefined) => {
    const source = cell?.dataset.value ?? cell?.textContent.trim();
    return source ? Number(source) : NaN;
  };

  function read() {
    const rows = Array.from(table.tBodies[0]?.rows ?? [])
      .map((row) => {
        const [heading, ...data] = row.cells;
        return {
          label: nameOf(heading),
          note: heading?.querySelector<HTMLElement>('[data-part="note"]')?.textContent.trim(),
          link: heading?.querySelector<HTMLAnchorElement | HTMLButtonElement>('a[href], button'),
          highlight: 'highlight' in row.dataset,
          color: row.dataset.color,
          values: data.map(numberOf),
          // What the author wrote for a number that is stated apart, unless it is the number again.
          texts: data.map((cell) => {
            const text = 'value' in cell.dataset ? cell.textContent.trim() : '';
            return text === inFull(numberOf(cell)) ? '' : text;
          }),
        };
      })
      .filter((row) => row.label);
    const headings = Array.from(table.tHead?.rows[0]?.cells ?? []).slice(1);
    const count = headings.length || rows[0]?.values.length || 0;
    let slots = 0;
    const series = Array.from({ length: count }, (_, index) => {
      const { color, previous } = headings[index]?.dataset ?? {};
      const own = /^[1-4]$/.test(color!);
      return {
        index,
        label: nameOf(headings[index]),
        previous: previous !== undefined,
        // Its place in the palette follows from its place in the table, whatever else is shown.
        slot: own ? Number(color) - 1 : previous !== undefined ? 0 : slots++,
        color: own ? undefined : color,
      };
    });
    const targets = Array.from(table.tFoot?.rows ?? [])
      .filter((row) => 'target' in row.dataset)
      .map(({ cells: [heading, cell] }) => ({
        label: nameOf(heading),
        value: numberOf(cell),
        text: cell && 'value' in cell.dataset ? cell.textContent.trim() : undefined,
      }))
      .filter(({ value }) => Number.isFinite(value));
    // A row without a number keeps its place, as a gap. When there are no numbers there is no plot.
    const known = rows.some((row) => row.values.some(Number.isFinite));
    return { series, targets, rows: known ? rows : [] };
  }

  /** The names of the series. With `data-legend="filter"` each one is a switch. */
  function drawLegend(series: Series[]) {
    const legend = root.querySelector<HTMLElement>('[data-part="legend"]');
    const filter = Boolean(legend) && root.dataset.legend === 'filter' && series.length > 1;
    const wanted = JSON.stringify([filter, series]);
    // The switches stay in the page while they say the same, and with them the focus.
    if (legend && (wanted !== keys || legend.childElementCount !== series.length)) {
      keys = wanted;
      legend.replaceChildren(
        ...series.map((one) => {
          const item = doc.createElement('li');
          tell(item, one);
          const name = filter ? doc.createElement('button') : item;
          name.textContent = one.label;
          if (filter) {
            name.type = 'button';
            item.append(name);
          }
          return item;
        }),
      );
    }
    if (!filter || series.every(({ label }) => off.has(label))) off.clear();
    for (const { index, label } of series) {
      const hidden = off.has(label);
      if (filter)
        (legend!.children[index].firstChild as HTMLButtonElement).setAttribute(
          'aria-pressed',
          String(!hidden),
        );
      // The table is what a screen reader has of the chart, so the switch works there too.
      for (const row of table.rows) {
        const cell = row.cells[index + 1];
        if (cell && cell.hidden !== hidden && !('target' in row.dataset)) cell.hidden = hidden;
      }
    }
    return series.filter(({ label }) => !off.has(label));
  }

  /** Numbers in the reader's language and the format of the chart. */
  function numbers(options?: Intl.NumberFormatOptions) {
    try {
      const own: Intl.NumberFormatOptions = JSON.parse(root.dataset.format || '{}');
      return new Intl.NumberFormat(localeOf(root), { ...own, ...options });
    } catch (error) {
      reportError(error);
      return new Intl.NumberFormat(localeOf(root), options);
    }
  }
  /** Printed with a true minus sign. */
  const print = (format: Intl.NumberFormat, value: number) => {
    // Without the mark, a page that runs right to left puts the sign after the number.
    const rtl = value < 0 && win.getComputedStyle(plot).direction === 'rtl';
    return format.format(value).replace('-', (rtl ? '\u200e' : '') + '\u2212');
  };

  /**
   * One notation for the whole axis, in which every label says exactly where its line is. The
   * formatter is asked for that, because percentages and short notations move the decimal point.
   */
  function axisFormat(ticks: number[]) {
    const round = {
      minimumSignificantDigits: undefined,
      maximumSignificantDigits: undefined,
      roundingIncrement: undefined,
      minimumFractionDigits: 0,
    };
    const upTo = (maximumFractionDigits: number, options?: Intl.NumberFormatOptions) =>
      numbers({ ...round, ...options, maximumFractionDigits });
    const same = (one: Intl.NumberFormat, other: Intl.NumberFormat) =>
      ticks.every((tick) => one.format(tick) === other.format(tick));
    // Short from 10,000, unless the lines are too close together for that.
    if (Math.max(...ticks.map(Math.abs)) >= 10000) {
      const short = upTo(2, { notation: 'compact' });
      if (same(short, upTo(20, { notation: 'compact' }))) return short;
    }
    const exact = upTo(20);
    if (same(exact, upTo(0))) return exact;
    // Every number has as many decimals as the longest, and money the two it always has.
    const digits = (part: Intl.NumberFormatPart) =>
      part.type === 'fraction' ? part.value.length : 0;
    const most = Math.max(
      ...ticks.map((tick) => Math.max(...exact.formatToParts(tick).map(digits))),
      numbers().resolvedOptions().minimumFractionDigits!,
    );
    return upTo(20, { minimumFractionDigits: most });
  }

  /** A value in full. One that is too small for the usual decimals keeps its first digits. */
  function inFull(value: number) {
    const usual = numbers();
    const { style, maximumFractionDigits } = usual.resolvedOptions();
    const size = Math.abs(value) * (style === 'percent' ? 100 : 1);
    if (!size || size >= 1 || /"maximum/.test(root.dataset.format!)) return print(usual, value);
    const wanted = (style === 'currency' ? 1 : 2) - Math.floor(Math.log10(size));
    if (wanted <= maximumFractionDigits!) return print(usual, value);
    return print(numbers({ maximumFractionDigits: Math.min(wanted, 20) }), value);
  }

  /** Cut a label to the room it has. Its full text is in the table and beside the pointer. */
  function shorten(label: SVGTextElement, room: number, size: number) {
    const text = label.textContent;
    let length = Math.floor((text.length * room) / size);
    do label.textContent = text.slice(0, length--).trimEnd() + '…';
    while (length > 0 && label.getComputedTextLength() > room);
  }

  /** The frame stays, so the page keeps its shape until there is something to show. */
  function renderEmpty() {
    const { clientWidth: width, clientHeight: height } = plot;
    const note = doc.createElement('p');
    note.dataset.part = 'empty';
    note.textContent = root.dataset.empty || word(root, 'emptyLabel');
    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    if (root.dataset.density !== 'compact')
      for (let line = 0; line < 4; line++) {
        const level = Math.round(8 + ((height - 34) * line) / 3) + 0.5;
        svg.append(node('line', { x1: 0, x2: width, y1: level, y2: level, 'data-mark': 'grid' }));
      }
    plot.replaceChildren(svg, note);
  }

  /** A length that a variable sets, in pixels. */
  const length = (style: CSSStyleDeclaration, name: string) =>
    parseFloat(style.getPropertyValue(name)) || 0;

  const donut = donutOf({
    root,
    plot,
    prefix,
    signal,
    node,
    tell,
    stripes,
    numbers,
    inFull,
    // While the plot is out of sight there is nothing drawn, and the legend can still be pressed.
    show: (index: number) => drawing && show(index),
    hide,
    away,
    press,
  });
  /** In the same steps as the others: it measures once, and everything after that is a change. */
  function* drawDonut() {
    const data = read();
    yield;
    const sizes = donut.measure();
    yield;
    const held = drawing?.rows[drawing.active!];
    const kept = drawing?.rows[cursor!];
    const reading = drawing?.active !== undefined;
    readout.hidden = true;
    // The legend of another variant can have switched a column off.
    if (off.size)
      for (const cell of table.querySelectorAll<HTMLTableCellElement>('th, td'))
        cell.hidden = false;
    off.clear();
    keys = undefined;
    drawing = donut.draw(data, sizes);
    /** Where a row stands now. One with another name is known by its place in the table. */
    const find = (row?: Row) => {
      const rows = (row && drawing?.rows) || [];
      const at = rows.findIndex(({ name }) => name === row!.name);
      return at < 0 ? rows.findIndex(({ place }) => place === row!.place) : at;
    };
    const at = find(kept);
    if (at >= 0) cursor = at;
    drawFocus();
    // The part that is read stays the same one, unless the pointer rests on another now.
    const next = !drawing || !reading || leaving ? -1 : pointer ? nearest() : find(held);
    if (next >= 0) return show(next);
    drawing?.say!(-1);
    if (reading) tellPoint(-1);
  }

  function render() {
    for (const _ of draw());
  }

  /** Stops before each place where something is measured. */
  function* draw() {
    if (signal.aborted) return;
    if (root.dataset.variant === 'donut') {
      trip.forget();
      return yield* drawDonut();
    }
    donut.leave();
    const { series: all, rows, targets } = read();
    const series = drawLegend(all);
    const reading = drawing?.active !== undefined;
    drawing = undefined;
    const compact = root.dataset.density === 'compact';
    const variant = root.dataset.variant;
    const lines = variant === 'line' || variant === 'area';
    // Bars that lie down, with a name of any length before each.
    const lying = !lines && root.dataset.orientation === 'horizontal';
    const stacked = variant !== 'line' && 'stacked' in root.dataset;
    const straight = root.dataset.curve === 'straight';
    // The one place to look at, such as now. Without it that is the latest value.
    const marked = rows.some(({ highlight }) => highlight);
    if (lying && rows.length) plot.style.setProperty('--_rows', rows.length);
    yield;
    // One unit is one CSS pixel, so type and hairlines keep their size at every width.
    const width = plot.clientWidth;
    const height = plot.clientHeight;
    if (!width || !height) return;
    // These are read as well before the first change, so the browser works them out only once.
    const style = win.getComputedStyle(plot);
    const rtl = style.direction === 'rtl';
    const ownWidth = length(style, '--_bar-width');
    const corner = length(style, '--_bar-radius');
    const ownRadius = style.getPropertyValue('--fui-chart-bar-radius');
    const time = timeOf(style.transitionDuration);
    const easing = style.transitionTimingFunction;
    yield;
    root.toggleAttribute('data-no-data', !rows.length);
    plot.toggleAttribute(
      'data-pressable',
      rows.some(({ link }) => link),
    );
    if (!rows.length) {
      readout.hidden = true;
      if (reading) tellPoint(-1);
      dropFocus();
      trip.forget();
      return renderEmpty();
    }

    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    // The card stays in the page, or it would fade in again with every change of the data.
    const last = plot.querySelector('svg');
    if (last && readout.parentElement === plot) last.replaceWith(svg);
    else plot.replaceChildren(svg, readout);

    // Where each value starts and ends. In a stack it starts where the one before it ended.
    const spans = rows.map((row) => {
      const reached = { up: 0, down: 0 };
      return series.map<Span>(({ index }) => {
        const value = row.values[index];
        if (!stacked || !Number.isFinite(value)) return [0, value];
        const way = value < 0 ? 'down' : 'up';
        const from = reached[way];
        return [from, (reached[way] += value)];
      });
    });
    // The axis reaches the targets, and the limits that make two charts comparable.
    const limits = ['min', 'max'].filter((name) => name in root.dataset);
    const known = [
      ...spans.flatMap((row) => row.map(([, to]) => to)),
      ...targets.map(({ value }) => value),
      ...limits.map((name) => Number(root.dataset[name])),
    ].filter(Number.isFinite);
    // A line shows its shape without an axis. Bars and areas are lengths, so they start at zero.
    const fit = variant === 'line' && (compact || root.dataset.scale === 'fit');
    const { ticks, minimum, maximum } = scale(known, fit);
    const low = compact ? (minimum < maximum ? minimum : Math.min(0, minimum)) : ticks[0];
    const high = compact ? (low < maximum ? maximum : low + 1) : ticks.at(-1)!;
    const valueLabels: Label[] = [];
    const rowLabels: Label[] = [];
    if (!compact) {
      const onAxis = axisFormat(ticks);
      const anchor = lying ? 'middle' : 'end';
      for (const tick of ticks)
        valueLabels.push(
          node('text', { 'text-anchor': anchor, 'data-axis': 'value' }, print(onAxis, tick)),
        );
    }
    if (!compact || lying)
      for (const { label, highlight } of rows) {
        const anchor = lying ? 'end' : 'middle';
        const text = node('text', { 'text-anchor': anchor, 'data-axis': 'row' }, label);
        if (highlight) text.setAttribute('data-highlight', '');
        rowLabels.push(text);
      }
    svg.append(...valueLabels, ...rowLabels);
    // The browser lays the whole page out for a length that is read after a change, so each is read
    // once, and all of them together.
    const sizes = new Map<SVGTextElement, number>();
    const measure = (label: SVGTextElement) => {
      if (!sizes.has(label)) sizes.set(label, label.getComputedTextLength());
      return sizes.get(label)!;
    };
    const widest = (labels: SVGTextElement[]) =>
      Math.max(0, ...labels.map((label) => Math.ceil(measure(label))));

    // Values on the bars, or over the points of a single line, when all of them fit.
    const wanted = compact && !lying ? 'none' : root.dataset.values;
    const short: Intl.NumberFormatOptions = {
      notation: 'compact',
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    };
    const brief = (value: number) =>
      Math.abs(value) >= 1e6 ? print(numbers(short), value) : inFull(value);
    const every: { at: number; one: number; value: number; label: Label }[] = [];
    if (wanted === 'all' && (!lines || series.length === 1))
      rows.forEach((row, at) => {
        const totals = stacked
          ? [spans[at].reduce((sum, [from, to]) => sum + (to - from || 0), 0)]
          : series.map(({ index }) => row.values[index]);
        totals.forEach((value, one) => {
          if (!Number.isFinite(value)) return;
          const { index } = series[one];
          const text = (!stacked && row.texts[index]) || brief(value);
          every.push({ at, one, value, label: node('text', { 'data-mark': 'value' }, text) });
        });
      });
    svg.append(...every.map(({ label }) => label));

    const noted = !compact && !lying && rows.some(({ note }) => note);
    // The dot of a line needs room at the edge; text needs half its height above the top line.
    let top = compact ? (lines ? 6 : 0) : lying ? 0 : 8;
    if (noted) top += 16;
    if (every.length && !lying) top += 12;
    if (lying && targets.length) top += 20;
    const bottom = height - (compact ? (lines ? 6 : 0) : 26);

    // Lines end in their latest value. Several say their name as well, so that nobody has to tell
    // them apart by color, and labels that are too close move apart.
    const level = (value: number) => bottom - ((bottom - top) * (value - low)) / (high - low);
    const several = lines && !stacked && series.filter(({ previous }) => !previous).length > 1;
    let ends: { level: number; label: Label }[] = [];
    if (lines && !compact && !stacked && !marked && !every.length && wanted !== 'none')
      for (const { index, previous, label: name } of series) {
        const value = rows.at(-1)!.values[index];
        if (!Number.isFinite(value) || previous) continue;
        const label = node(
          'text',
          { 'data-mark': 'end' },
          rows.at(-1)!.texts[index] || brief(value),
        );
        if (several) label.append(node('tspan', {}, '\u2002' + name));
        ends.push({ level: level(value), label });
      }
    if (ends.length * 16 > bottom - top) ends = [];
    ends.sort((one, other) => one.level - other.level);
    for (let pass = 0; pass < 20; pass++)
      ends.forEach((one, index) => {
        const next = ends[index + 1];
        const close = next ? 16 - (next.level - one.level) : 0;
        if (close > 0) {
          one.level = Math.max(top + index * 16, one.level - close / 2);
          next.level = Math.min(bottom - (ends.length - index - 2) * 16, next.level + close / 2);
        }
      });
    svg.append(...ends.map(({ label }) => label));

    // A target says its name there as well, when nothing else is said at that height.
    const goals: { value: number; title: Label }[] & { crowded?: boolean } = targets.map(
      ({ label, value, text }) => ({
        value,
        title: node(
          'text',
          { 'data-mark': 'target-label' },
          [label, text ?? inFull(value)].filter(Boolean).join(' '),
        ),
      }),
    );
    if (!compact) svg.append(...goals.map(({ title }) => title));

    yield;
    svg.querySelectorAll('text').forEach(measure);
    yield;
    const labelWidth = widest(rowLabels);
    const names = Math.min(labelWidth, Math.round(width * 0.4));
    const left = lying ? names + 12 : compact ? 0 : widest(valueLabels) + 12;
    const margin = () => (ends.length ? widest(ends.map(({ label }) => label)) + 10 : 0);
    let right = margin();
    let named = several && ends.length > 0 && right <= (width - left) * 0.36;
    if (several && !named) {
      for (const { label } of ends) {
        label.querySelector('tspan')!.remove();
        sizes.delete(label);
      }
      right = margin();
    }
    const beside =
      goals.length > 0 &&
      !lying &&
      !compact &&
      [...ends, ...goals.map(({ value }) => ({ level: level(value) }))].every((one, _index, all) =>
        all.every((other) => one === other || Math.abs(one.level - other.level) >= 16),
      );
    if (beside) {
      const wide = Math.max(right, widest(goals.map(({ title }) => title)) + 10);
      if (wide <= (width - left) * 0.24) right = wide;
      else goals.crowded = true;
    }
    // In a narrow chart the line needs the room more.
    if (right > (width - left) * (named ? 0.36 : 0.24)) {
      for (const { label } of ends) label.remove();
      ends = [];
      right = 0;
      named = false;
    }
    const compared = lines && !stacked && series.some(({ previous }) => previous);
    root.toggleAttribute('data-dashed', compared || (several && !named));
    // Half of the last number under the axis, or the values after the bars.
    if (lying)
      right = Math.max(
        widest(valueLabels.slice(-1)) / 2,
        every.length ? widest(every.map(({ label }) => label)) + 8 : 0,
      );

    const inner = width - left - right;
    const mirror = (x: number) => (rtl ? width - x : x);
    /** Where a value lies: up the plot, or along it when the bars lie down. */
    const along = (value: number) =>
      lying ? mirror(left + (inner * (value - low)) / (high - low)) : level(value);
    const zero = along(Math.max(low, 0));
    const band = (lying ? bottom - top : inner) / rows.length;
    // A line runs from edge to edge, as the grid does. A small one leaves room for its dot.
    const pad = compact ? 6 : 0;
    const center = (index: number) =>
      lines && rows.length > 1
        ? left + pad + (index * (inner - pad * 2)) / (rows.length - 1)
        : (lying ? top : left) + (index + 0.5) * band;

    /** A line across the plot at one value. */
    const across = (value: number, mark: string, over: number = 0) => {
      const place = Math.round(along(value)) + 0.5;
      return node('line', {
        ...(lying
          ? { x1: place, x2: place, y1: top - over, y2: bottom }
          : { x1: mirror(left), x2: mirror(width - right), y1: place, y2: place }),
        'data-mark': mark,
      });
    };
    const tickRoom = lying ? inner / Math.max(1, ticks.length - 1) : Infinity;
    const everyOther = widest(valueLabels) + 8 > tickRoom ? 2 : 1;
    ticks.forEach((tick, index) => {
      const label = valueLabels[index];
      if (!label) return;
      const place = Math.round(along(tick)) + 0.5;
      label.setAttribute('x', lying ? place : mirror(left - 12));
      label.setAttribute('y', lying ? height - 4 : place + 4);
      if (index % everyOther) label.remove();
    });
    if (!compact)
      svg.prepend(
        ...ticks.map((tick) => across(tick, tick === 0 && low < 0 ? 'baseline' : 'grid')),
      );

    // Categories are cut before they are left out. Dates and other steps can be counted.
    const room = rows.length > 1 ? Math.abs(center(1) - center(0)) - 8 : width - left;
    const cut = !lines && labelWidth > room && room > 32;
    // A name longer than a date is cut as well, or it would keep all the others away.
    const longest = Math.min(labelWidth, 136);
    // A line starts and ends at its edges. A label with no room for its half stays inside them, and
    // the next one needs that half more.
    const edge = lines && rows.length > 1;
    const starts = edge && longest / 2 > center(0);
    const stops = edge && longest / 2 > width - center(rows.length - 1);
    const needed = Math.ceil((longest * (starts || stops ? 1.5 : 1) + 8) / (room + 8));
    const nth = Math.max(1, Math.round(Number(root.dataset.labelEvery)) || 1);
    const stride = lying || cut ? 1 : Math.ceil(needed / nth) * nth;
    const share = rows.length > 1 ? stride * (room + 8) - 8 : room;
    rowLabels.forEach((label, index) => {
      const at = center(index);
      // A label is centered on its point, so the nearest edge of the chart limits both its halves.
      const first = starts && index === 0;
      const last = stops && index === rows.length - 1;
      const most = lying
        ? names
        : first || last
          ? share
          : Math.min(share, 2 * at, 2 * (width - at));
      if (index % stride) label.remove();
      else if (measure(label) > most) shorten(label, most, measure(label));
      if (first || last) label.setAttribute('text-anchor', first ? 'start' : 'end');
      label.setAttribute('x', mirror(lying ? left - 12 : at));
      label.setAttribute('y', lying ? at + 4 : height - 4);
    });
    for (const { label, level } of ends) {
      label.setAttribute('x', mirror(center(rows.length - 1) + 10));
      label.setAttribute('y', level + 4);
    }

    const guide = node('line', { y1: top, y2: bottom, 'data-mark': 'guide' });
    if (lines) svg.append(guide);
    if (lines && !compact)
      rows.forEach(({ highlight }, index) => {
        const tops = spans[index].map(([, to]) => along(to)).filter(Number.isFinite);
        if (!highlight || !tops.length) return;
        const x = mirror(center(index));
        const y1 = Math.min(bottom, Math.min(...tops) + 9);
        svg.append(node('line', { x1: x, x2: x, y1, y2: bottom, 'data-mark': 'now' }));
      });

    const gap = 2;
    const columns = stacked ? 1 : series.length;
    const part = compact ? band - Math.min(6, band * 0.2) : band * 0.6;
    const thickest = ownWidth || (lying ? 20 : columns > 1 ? 18 : 28);
    const barWidth = Math.max(1, Math.min((part - gap * (columns - 1)) / columns, thickest));
    const groupWidth = barWidth * columns + gap * (columns - 1);
    // Thin bars stay bars: without a radius of their own they get less of one.
    const radius = ownRadius ? corner : Math.min(corner, barWidth / 4);
    // Without axes the first and last bars meet the edges of the plot.
    const barStart = (index: number) =>
      compact && !lying && rows.length > 1
        ? (index * (width - groupWidth)) / (rows.length - 1)
        : center(index) - groupWidth / 2;
    const back = lying ? (rtl ? -1 : 1) : -1;

    const marks: SVGElement[][] = rows.map((_, index) =>
      index % stride ? [] : [rowLabels[index]].filter(Boolean),
    );
    // What goes to a new place with new numbers. Two rows can have one name, such as the M of
    // Monday in two weeks, and a series that is alone is the same one whatever it is called.
    const moving: Marks = new Map();
    const seen = new Map<string, number>();
    const rowNames = rows.map(({ label }) => {
      seen.set(label, (seen.get(label) ?? 0) + 1);
      return label + '\n' + seen.get(label);
    });
    const nameOfBar = (index: number, { label }: Series) =>
      rowNames[index] + (series.length > 1 ? '\n' + label : '');
    const groups = series.map((one, place) => {
      const group = node('g', { 'data-index': one.index });
      tell(group, one);
      const id = prefix + '-' + one.index;
      const striped = !lines && group.getAttribute('data-round') === '1';
      if (striped) group.append(stripes(id));
      const washed = variant === 'area' && !one.previous;
      const dots: SVGCircleElement[] = [];
      let segment: (Point & { base: number; dot: SVGCircleElement })[] = [];
      function drawSegment() {
        if (!segment.length) return;
        const path = 'M' + linePath(segment, straight);
        if (washed) {
          const under = segment.map(({ x, base }) => ({ x, y: stacked ? base : zero })).reverse();
          const area = node('path', {
            d: path + 'L' + linePath(under, straight || !stacked) + 'Z',
            'data-mark': 'area',
          });
          if (!stacked) area.style.fill = `url(#${id})`;
          group.append(area);
        }
        group.append(node('path', { d: path, 'data-mark': 'line' }));
        // A point between two gaps has no line to belong to.
        if (segment.length === 1) segment[0].dot.setAttribute('data-lone', '');
        segment = [];
      }
      if (washed && !stacked) {
        const wash = node('linearGradient', { id, x2: 0, y2: 1 });
        wash.append(node('stop', { offset: 0 }), node('stop', { offset: 1 }));
        group.append(wash);
      }
      rows.forEach((row, index) => {
        const value = row.values[one.index];
        if (!Number.isFinite(value)) {
          drawSegment();
          return;
        }
        const [from, to] = spans[index][place];
        if (lines) {
          const x = mirror(center(index));
          const dot = node('circle', {
            cx: x,
            cy: along(to),
            r: compact ? 3 : 3.5,
            'data-mark': 'dot',
          });
          if (row.highlight) dot.setAttribute('data-highlight', '');
          segment.push({ x, y: along(to), base: along(from), dot });
          dots.push(dot);
          marks[index].push(dot);
        } else {
          const start = barStart(index) + (stacked ? 0 : place * (barWidth + gap));
          // Only the last bar of a stack ends it. The others keep a gap to the next one.
          const outer =
            !stacked ||
            spans[index]
              .slice(place + 1)
              .every(([base, next]) => !(value < 0 ? next < base : next > base));
          const way = Math.sign(along(to) - along(from)) || back;
          const shape = {
            at: rtl && !lying ? width - start - barWidth : start,
            width: barWidth,
            from: from ? along(from) + way * gap : zero,
            to: along(to),
            radius: outer ? radius : 0,
            lying,
            back,
          };
          const bar = node('path', { d: barPath(shape), 'data-mark': 'bar' });
          moving.set(nameOfBar(index, one), { element: bar, box: boxOf(shape) });
          if (striped) bar.style.fill = `url(#${id})`;
          if (row.highlight) bar.setAttribute('data-highlight', '');
          group.append(bar);
          marks[index].push(bar);
        }
      });
      drawSegment();
      if (!marked) dots.at(-1)?.setAttribute('data-last', '');
      group.append(...dots);
      return group;
    });
    // What happened before lies under what happens now.
    svg.append(
      ...groups.filter((_, index) => series[index].previous),
      ...groups.filter((_, index) => !series[index].previous),
    );
    svg.toggleAttribute('data-highlighted', marked);

    // Values on every bar: all of them, shorter ones, or none. Never some.
    const spare = lying ? barWidth + 6 : columns > 1 ? barWidth + gap : lines ? room + 4 : band - 4;
    if (every.length && !lying && widest(every.map(({ label }) => label)) > spare)
      for (const { label, value } of every) label.textContent = print(numbers(short), value);
    const fits = lying ? spare >= 12 : widest(every.map(({ label }) => label)) <= spare;
    const crest = rows.map((_, index) =>
      Math.min(...spans[index].map(([from, to]) => Math.min(along(from), along(to) || Infinity))),
    );
    for (const { at, one, value, label } of every) {
      if (!fits) {
        label.remove();
        continue;
      }
      const middle = lines ? center(at) : barStart(at) + one * (barWidth + gap) + barWidth / 2;
      const end = along(stacked ? Math.max(...spans[at].map(([, to]) => to || 0)) : value);
      const over = value >= 0 || stacked;
      // Over the ends of a line the number stays within the plot.
      const side =
        lines && rows.length > 1 && (at === 0 ? 'start' : at === rows.length - 1 && 'end');
      const x = lying ? end + (over === !rtl ? 6 : -6) : mirror(middle);
      const y = lying ? middle + 4 : over ? end - (lines ? 10 : 6) : end + 14;
      label.setAttribute('text-anchor', lying ? (over ? 'start' : 'end') : side || 'middle');
      label.setAttribute('x', x);
      label.setAttribute('y', y);
      // A number keeps its size, so its box is a point.
      const name = (stacked ? rowNames[at] : nameOfBar(at, series[one])) + '\n#';
      if (!lines) moving.set(name, { element: label, box: [x, y, x + 1, y + 1] });
      marks[at].push(label);
      svg.append(label);
    }

    // What should have been reached, over the marks, so that it shows on them as well.
    for (const { value, title } of goals) {
      const over = lying ? 4 : 0;
      // Its dashes are dark between light ones, so they show on the marks too.
      svg.append(across(value, 'target-gap', over), across(value, 'target', over));
      if (compact) continue;
      svg.append(title);
      const half = measure(title) / 2;
      const place = along(value);
      if (lying) {
        title.setAttribute('text-anchor', 'middle');
        title.setAttribute('x', Math.min(Math.max(place, half), width - half));
        title.setAttribute('y', 11);
      } else if (beside && !goals.crowded) {
        title.setAttribute('x', mirror(width - right + 10));
        title.setAttribute('y', place + 4);
      } else {
        title.setAttribute('text-anchor', 'end');
        title.setAttribute('x', mirror(width - right));
        title.setAttribute('y', place - 6 < 10 ? place + 15 : place - 6);
      }
    }

    // A goal that runs through the number of a lying bar, or close to it, leaves it room.
    for (const { label } of lying && fits ? every : []) {
      const { x, width: wide } = label.getBBox();
      const near = (place: number) => place > x - 7 && place < x + wide + 7;
      if (!goals.some(({ value }) => near(along(value)))) continue;
      // Its outline is a second text below it. Firefox paints each figure with its own outline, which
      // would cover the figure before.
      const outline = label.cloneNode(true) as SVGTextElement;
      outline.setAttribute('data-crossed', '');
      svg.append(outline, label);
      for (const [name, { element, box }] of moving)
        if (element === label) moving.set(name + '#', { element: outline, box });
    }

    // Notes stand in a row over the plot, each on a thin line up from what it is about.
    if (noted) {
      let taken = 0;
      rows.forEach(({ note }, index) => {
        if (!note) return;
        const at = center(index);
        const peak = Math.min(crest[index], bottom) - (fits && every.length ? 20 : lines ? 9 : 5);
        const x = mirror(at);
        svg.append(
          node('line', { x1: x, x2: x, y1: 0, y2: Math.max(14, peak), 'data-mark': 'note' }),
        );
        const text = node('text', { y: 10, 'data-mark': 'note-label' }, note);
        svg.append(text);
        const size = text.getComputedTextLength();
        // After its line, or before it where the plot ends. A long one is cut, and stands in full
        // beside the pointer.
        const after = width - at - 6;
        const before = at - 6 - taken;
        const follows = size <= after || after >= before;
        const space = follows ? after : before;
        if (space < 40 || (follows && at + 6 < taken)) return text.remove();
        if (size > space) shorten(text, space, size);
        taken = follows ? at + 6 + Math.min(size, space) + 12 : at + 8;
        text.setAttribute('text-anchor', follows ? 'start' : 'end');
        text.setAttribute('x', mirror(follows ? at + 6 : at - 6));
      });
    }

    drawing = {
      svg,
      guide: lines ? guide : undefined,
      marks,
      rows,
      series,
      spans,
      stacked,
      lying,
      width,
      height,
      // Clears the marks it describes.
      reach: lines ? 14 : lying ? 12 : groupWidth / 2 + 8,
      half: groupWidth / 2 + 6,
      x: (index: number) =>
        lying
          ? along(Math.max(0, ...spans[index].map(([, to]) => to || 0)))
          : mirror(lines ? center(index) : barStart(index) + groupWidth / 2),
      /** Where a row is, in the direction in which the rows follow each other. */
      place: (index: number) =>
        lying ? center(index) : mirror(lines ? center(index) : barStart(index) + groupWidth / 2),
    };
    if (lines) trip.forget();
    else
      trip.go(moving, {
        kind: [width, height, lying, compact].join(),
        said: JSON.stringify([rowNames, series, rows.map(({ values }) => values)]),
        time,
        easing,
      });
    drawFocus();
    // The data can change under a pointer that rests on it, or while the keys read it.
    if (pointer) show(nearest());
    else if (reading && focusedIn(plot) === plot)
      show(Math.min(cursor ?? latest(), rows.length - 1));
    else if (reading) tellPoint(-1);
  }

  // Called only over a drawn plot, with a pointer position from track().
  function nearest() {
    if (drawing!.nearest) return drawing!.nearest(pointer!);
    const { rows, lying, place } = drawing!;
    const at = lying ? pointer!.y : pointer!.x;
    let best = 0;
    rows.forEach((_, index) => {
      if (Math.abs(place(index) - at) < Math.abs(place(best) - at)) best = index;
    });
    return best;
  }

  /** What a point says of each series that is shown. */
  function valuesAt(index: number) {
    const { rows, series } = drawing!;
    const { texts, values } = rows[index];
    return series.flatMap((one) => {
      const value = values[one.index];
      const text = texts[one.index] || (Number.isFinite(value) && inFull(value));
      return text ? { series: one, label: one.label, value, text } : [];
    });
  }

  const figures = figuresOf(root);
  /** Tell the page which point is read, and with -1 that none is any more. */
  function tellPoint(index: number) {
    if (index < 0) figures.restore();
    else
      figures.fill(drawing!.rows[index].label, (name) => {
        const [first] = drawing!.series;
        const wanted = ({ series, label }: { series: Series; label: string }) =>
          name ? label === name || String(series.index + 1) === name : series === first;
        return valuesAt(index).find(wanted)?.text;
      });
    const detail =
      index < 0
        ? { index, label: '', values: [] }
        : {
            // A donut leaves out rows, so a part knows which one it is.
            index: drawing!.rows[index].place ?? index,
            label: drawing!.rows[index].label,
            values: valuesAt(index).map(({ label, value, text }) => ({ label, value, text })),
          };
    root.dispatchEvent(new win.CustomEvent('fui:point-change', { bubbles: true, detail }));
  }

  /** Name every series at one position, so the reader never has to hit a thin mark. */
  function show(index: number) {
    const { svg, guide, marks, rows, spans, stacked, lying, width, height, reach } = drawing!;
    stay();
    if (drawing!.active === index) return;
    drawing!.active = index;
    tellPoint(index);
    svg
      .querySelectorAll<SVGElement>('[data-active]')
      .forEach((mark) => mark.removeAttribute('data-active'));
    svg.setAttribute('data-active', '');
    for (const mark of marks[index]) mark.setAttribute('data-active', '');
    if (drawing!.say) return drawing!.say(index);
    const position = drawing!.x(index);
    if (guide) {
      guide.setAttribute('data-active', '');
      guide.setAttribute('x1', position);
      guide.setAttribute('x2', position);
    }
    // The page shows the values in its own place.
    if (root.dataset.readout === 'none') return;
    const { label, note } = rows[index];
    const title = doc.createElement('div');
    title.textContent = label;
    const line = (words: string, text: string) => {
      const row = doc.createElement('span');
      const name = doc.createElement('i');
      name.textContent = words;
      const value = doc.createElement('b');
      value.textContent = text;
      row.append(name, value);
      return row;
    };
    const lines = valuesAt(index).map(({ series: one, text }) => {
      const row = line(one.label, text);
      tell(row, one);
      return row;
    });
    if (stacked && lines.length > 1) {
      const sum = spans[index].reduce((total, [from, to]) => total + (to - from || 0), 0);
      const total = line(word(root, 'totalLabel'), inFull(Number(sum.toPrecision(12))));
      total.dataset.part = 'total';
      lines.push(total);
    }
    if (note) {
      const words = doc.createElement('p');
      words.textContent = note;
      lines.push(words);
    }
    readout.replaceChildren(title, ...lines);
    // The card appears beside its first point, and from there it slides to the next.
    readout.toggleAttribute('data-moving', !readout.hidden);
    followInput(plot);
    readout.hidden = false;
    const { offsetWidth, offsetHeight } = readout;
    // Bars that lie down grow the way people read, so the card stays on that side of them.
    // Donuts return from say() above. Only plots with axes reach this point.
    const before = position - reach! - offsetWidth;
    const after = position + reach!;
    const flip = lying && win.getComputedStyle(plot).direction === 'rtl';
    const left = flip
      ? before >= 0
        ? before
        : Math.min(after, width! - offsetWidth)
      : after + offsetWidth > width!
        ? before
        : after;
    // Where it does not fit past the end of a lying bar, it goes under the bar, or over it.
    const beside = flip ? before >= 0 : after + offsetWidth <= width!;
    const row = drawing!.place(index);
    const under = row + drawing!.half;
    const over = row - drawing!.half - offsetHeight;
    const spot = beside
      ? row - offsetHeight / 2
      : under + offsetHeight > height! && over >= 0
        ? over
        : under;
    const top = lying ? Math.max(0, Math.min(spot, height! - offsetHeight)) : 0;
    readout.style.translate = `${Math.max(0, left)}px ${top}px`;
  }

  let leaving: ReturnType<typeof setTimeout> | undefined;
  function stay() {
    clearTimeout(leaving);
    leaving = undefined;
  }
  /** From a part of a ring to another one, or to its name, is a short way over nothing. */
  function away() {
    pointer = undefined;
    if (drawing?.say) leaving ??= setTimeout(hide, 90);
    else hide();
  }
  // A finger that comes down in the meantime reads anew.
  root.addEventListener('pointerdown', () => leaving && hide(), { signal, capture: true });

  function hide() {
    stay();
    pointer = undefined;
    if (!drawing || drawing.active === undefined) return;
    drawing.active = undefined;
    drawing.say?.(-1);
    followInput(plot);
    readout.hidden = true;
    tellPoint(-1);
    drawing.svg.removeAttribute('data-active');
    drawing.svg
      .querySelectorAll<SVGElement>('[data-active]')
      .forEach((mark) => mark.removeAttribute('data-active'));
  }

  function track(event: PointerEvent) {
    const { left, top } = plot.getBoundingClientRect();
    pointer = { x: event.clientX - left, y: event.clientY - top, type: event.pointerType };
    // A finger first reads the values. When it presses the same place again, it means the row.
    const { active } = drawing ?? {};
    const index = drawing ? nearest() : -1;
    if (index < 0) away();
    else show(index);
    if (event.type === 'pointerdown')
      armed = event.pointerType !== 'touch' || (drawing && active === drawing.active);
  }
  let armed: boolean | undefined = false;

  /**
   * With `data-focusable` the plot is one stop for Tab, and the arrow keys go from point to point.
   * It is a slider that changes nothing, so a screen reader says each point as the keys reach it.
   */
  function drawFocus() {
    if (!drawing || !('focusable' in root.dataset)) return dropFocus();
    const { rows, lying } = drawing;
    const label = root.getAttribute('aria-label') ?? nameOf(root.querySelector('figcaption'));
    const words = {
      tabindex: 0,
      role: 'slider',
      'aria-label': label,
      'aria-readonly': true,
      'aria-orientation': lying ? 'vertical' : 'horizontal',
      'aria-valuemin': 1,
      'aria-valuemax': rows.length,
    };
    for (const [name, value] of Object.entries(words)) plot.setAttribute(name, value);
    plot.removeAttribute('aria-hidden');
    readout.setAttribute('aria-hidden', 'true');
    sayPoint(Math.min(cursor ?? latest(), rows.length - 1));
  }
  function dropFocus() {
    if (!plot.hasAttribute('tabindex')) return;
    for (const name of ['tabindex', 'role'] as const) plot.removeAttribute(name);
    for (const name of [
      'label',
      'readonly',
      'orientation',
      'valuemin',
      'valuemax',
      'valuenow',
      'valuetext',
    ])
      plot.removeAttribute('aria-' + name);
    plot.setAttribute('aria-hidden', 'true');
  }
  /** Where reading starts: at the point the author marked, or the last one with a number. */
  function latest() {
    const marked = drawing!.rows.findIndex(({ highlight }) => highlight);
    if (marked >= 0) return marked;
    // A donut begins at the top.
    if (drawing!.say) return 0;
    return drawing!.rows.findLastIndex(({ values }) => values.some(Number.isFinite));
  }
  function sayPoint(index: number) {
    const { label, share, note } = drawing!.rows[index];
    const several = drawing!.series.length > 1;
    const values = valuesAt(index).map((one) => (several ? one.label + ' ' : '') + one.text);
    plot.setAttribute('aria-valuenow', index + 1);
    plot.setAttribute('aria-valuetext', [label, ...values, share, note].filter(Boolean).join(', '));
  }
  function readBy(event: KeyboardEvent) {
    if (event.target !== plot || !drawing) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      if (drawing.active === undefined) return;
      // The next one is for the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      return hide();
    }
    const last = drawing.rows.length - 1;
    const { link } = drawing.rows[drawing.active!] ?? {};
    if (event.key === 'Enter' && link) return link.click();
    // A donut goes clockwise in every language.
    const rtl = !drawing.say && win.getComputedStyle(plot).direction === 'rtl';
    // In a chart that lies down the next row is the one below.
    const down = drawing.lying ? 1 : -1;
    const steps: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: down,
      ArrowUp: -down,
      PageDown: -Math.ceil(last / 10),
      PageUp: Math.ceil(last / 10),
      Home: -Infinity,
      End: Infinity,
    };
    if (!(event.key in steps)) return;
    event.preventDefault();
    pointer = undefined;
    // The first press after a pointer goes on from where that was.
    const from = drawing.active ?? cursor ?? latest();
    cursor = Math.min(last, Math.max(0, from + steps[event.key]));
    show(cursor);
    sayPoint(cursor);
  }
  plot.addEventListener('keydown', readBy, { signal });
  plot.addEventListener(
    'focus',
    () => {
      // A press focuses the plot as well, and has a point of its own.
      if (!drawing || !plot.matches(':focus-visible')) return;
      cursor = Math.min(cursor ?? latest(), drawing.rows.length - 1);
      show(cursor);
    },
    { signal },
  );
  // A press on a name takes the focus from the plot, and goes on reading its part.
  plot.addEventListener('blur', () => (byKey() || !donut.isPointed()) && hide(), { signal });

  // A row whose name is a link or a button works in the plot as well.
  function press(link: HTMLElement, { metaKey, ctrlKey, shiftKey }: MouseEvent | KeyboardEvent) {
    const keys = { metaKey, ctrlKey, shiftKey };
    link.dispatchEvent(
      new win.MouseEvent('click', { bubbles: true, cancelable: true, view: win, ...keys }),
    );
  }
  plot.addEventListener(
    'click',
    (event) => {
      const link = armed && drawing?.rows[drawing.active!]?.link;
      if (link) press(link, event);
    },
    { signal },
  );
  root.addEventListener(
    'click',
    ({ target }) => {
      const button = (target as Element).closest<HTMLButtonElement>('[data-part="legend"] button');
      if (!button) return;
      const name = button.textContent;
      if (!off.delete(name)) off.add(name);
      render();
    },
    { signal },
  );

  // Pointing at a name in the legend leaves its series alone in the plot.
  root.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch') return;
      const item = (event.target as Element).closest<HTMLLIElement>('[data-part="legend"] > li');
      const index = item && Array.from(item.parentElement!.children).indexOf(item);
      const groups = Array.from(drawing?.svg.querySelectorAll<SVGGElement>('g[data-series]') ?? []);
      // One that is switched off has nothing to show among the others.
      const own = groups.find((group) => Number(group.dataset.index) === index);
      for (const group of groups)
        group.toggleAttribute('data-quiet', own !== undefined && group !== own);
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    () =>
      drawing?.svg
        .querySelectorAll<SVGElement>('[data-quiet]')
        .forEach((group) => group.removeAttribute('data-quiet')),
    { signal },
  );
  plot.addEventListener('pointermove', track, { signal });
  plot.addEventListener('pointerdown', track, { signal });
  plot.addEventListener(
    'pointerleave',
    (event) => {
      // A lifted finger also leaves, and should not take the values with it. Values that the page
      // shows were never under the finger, so there they go back when it lifts.
      if (event.pointerType !== 'touch' || root.dataset.readout === 'none') away();
    },
    { signal },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.composedPath().includes(plot) && !donut.owns(event)) hide();
    },
    { signal },
  );
  const observer = new MutationObserver((changes) => {
    // A page may write a value that is there already, such as the theme when it opens.
    const other = ({ type, target, attributeName, oldValue }: MutationRecord) =>
      type !== 'attributes' || (target as Element).getAttribute(attributeName!) !== oldValue;
    if (changes.some(other)) together(draw());
  });
  observer.observe(table, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['data-value', 'data-color', 'data-previous', 'data-highlight', 'data-target'],
  });
  observer.observe(root, {
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      'data-variant',
      'data-density',
      'data-thickness',
      'data-ink',
      'data-size',
      'data-orientation',
      'data-curve',
      'data-label-every',
      'data-stacked',
      'data-values',
      'data-legend',
      'data-scale',
      'data-min',
      'data-max',
      'data-format',
      'data-locale',
      'data-empty',
      'data-total-label',
      'data-readout',
      'data-focusable',
      'style',
      'dir',
      'lang',
    ],
  });
  // Text anchors flip as soon as the page changes direction, so the drawing has to follow.
  // A theme can change the letters and the shape of the bars.
  const page = ['dir', 'style', 'class', 'data-theme', 'data-look'];
  observer.observe(doc.documentElement, {
    attributes: true,
    attributeOldValue: true,
    attributeFilter: page,
  });
  const resize = new win.ResizeObserver(() => {
    const { width, height } = plot.querySelector('svg')?.viewBox.baseVal ?? {};
    // One that was out of sight comes back with the size that it had, and has nothing to read.
    if (!drawing || plot.clientWidth !== width || plot.clientHeight !== height) render();
  });
  resize.observe(plot);
  const letters = () =>
    Array.from(plot.querySelectorAll<SVGTextElement>('svg text'), (text) =>
      text.getComputedTextLength(),
    ).join();
  function* start() {
    yield* draw();
    // Labels are measured, so the chart is drawn again when they end up in other letters.
    if (signal.aborted || doc.fonts?.status !== 'loading') return;
    yield;
    const drawn = letters();
    doc.fonts.ready.then(() => signal.aborted || letters() === drawn || together(draw()));
  }
  together(start());
  return () => {
    life.abort();
    stay();
    observer.disconnect();
    resize.disconnect();
    figures.restore();
    dropFocus();
  };
}
