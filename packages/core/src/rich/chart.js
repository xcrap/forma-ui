import { localeOf } from '../locale.js';

const svgNs = 'http://www.w3.org/2000/svg';
let count = 0;

/**
 * Round limits and about four steps that people can count in: 1, 2, 2.5 or 5. The axis starts at
 * zero unless it may fit the values.
 */
function scale(rows, fit) {
  const values = rows.flatMap((row) => row.values).filter(Number.isFinite);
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
function tell(element, series) {
  element.setAttribute('data-series', series % 4);
  const round = Math.floor(series / 4) % 3;
  if (round) element.setAttribute('data-round', round);
}

/** A bar that is rounded only at the end that carries the value. */
function barPath(x, width, zero, value) {
  const height = Math.max(1, Math.abs(value - zero));
  const radius = Math.min(4, width / 4, height);
  const up = value <= zero ? -1 : 1;
  const end = zero + up * height;
  const shoulder = end - up * radius;
  const sweep = up < 0 ? 1 : 0;
  const arc = (toX, toY) => `A${radius} ${radius} 0 0 ${sweep} ${toX} ${toY}`;
  return (
    `M${x} ${zero}V${shoulder}${arc(x + radius, end)}` +
    `H${x + width - radius}${arc(x + width, shoulder)}V${zero}Z`
  );
}

export function enhanceChart(root) {
  const table = root.querySelector('table');
  const plot = root.querySelector('[data-part="plot"]');
  if (!table || !plot) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const prefix = 'ui-chart-' + ++count;
  const readout = doc.createElement('div');
  readout.dataset.part = 'readout';
  readout.hidden = true;
  let drawing;
  // Where the pointer rests in the plot, while it reads values.
  let pointer;

  function node(name, attrs, text) {
    const element = doc.createElementNS(svgNs, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (text != null) element.textContent = text;
    return element;
  }

  function read() {
    const headers = Array.from(table.tHead?.rows[0]?.cells ?? [])
      .slice(1)
      .map((cell) => cell.textContent.trim());
    const rows = Array.from(table.tBodies[0]?.rows ?? [])
      .map(({ cells }) => {
        // A cell can state its number apart from the text that people read.
        const data = Array.from(cells).slice(1);
        const texts = data.map((cell) => cell.textContent.trim());
        return {
          label: cells[0]?.textContent.trim(),
          texts,
          stated: data.map((cell) => 'value' in cell.dataset),
          values: texts.map((text, index) => {
            const source = data[index].dataset.value ?? text;
            return source ? Number(source) : NaN;
          }),
        };
      })
      .filter((row) => row.label);
    // A row without a number keeps its place, as a gap. When there are no numbers there is no plot.
    const known = rows.some((row) => row.values.some(Number.isFinite));
    return { headers, rows: known ? rows : [] };
  }

  /** Numbers in the reader's language and the format of the chart. */
  function numbers(options) {
    try {
      const own = JSON.parse(root.dataset.format || '{}');
      return new Intl.NumberFormat(localeOf(root), { ...own, ...options });
    } catch (error) {
      reportError(error);
      return new Intl.NumberFormat(localeOf(root), options);
    }
  }
  /** Printed with a true minus sign. */
  const print = (format, value) => format.format(value).replace('-', '\u2212');

  /**
   * One notation for the whole axis, in which every label says exactly where its line is. The
   * formatter is asked for that, because percentages and short notations move the decimal point.
   */
  function axisFormat(ticks) {
    const round = {
      minimumSignificantDigits: undefined,
      maximumSignificantDigits: undefined,
      roundingIncrement: undefined,
      minimumFractionDigits: 0,
    };
    const upTo = (maximumFractionDigits, options) =>
      numbers({ ...round, ...options, maximumFractionDigits });
    const same = (one, other) => ticks.every((tick) => one.format(tick) === other.format(tick));
    // Short from 10,000, unless the lines are too close together for that.
    if (Math.max(...ticks.map(Math.abs)) >= 10000) {
      const short = upTo(2, { notation: 'compact' });
      if (same(short, upTo(20, { notation: 'compact' }))) return short;
    }
    const exact = upTo(20);
    if (same(exact, upTo(0))) return exact;
    // With decimals, money has the two it always has.
    const { minimumFractionDigits } = numbers().resolvedOptions();
    return upTo(20, { minimumFractionDigits });
  }

  /** A value in full. One that is too small for the usual decimals keeps its first digits. */
  function inFull(value) {
    const usual = numbers();
    const { style, maximumFractionDigits } = usual.resolvedOptions();
    const size = Math.abs(value) * (style === 'percent' ? 100 : 1);
    if (!size || size >= 1 || /"maximum/.test(root.dataset.format)) return print(usual, value);
    const wanted = (style === 'currency' ? 1 : 2) - Math.floor(Math.log10(size));
    if (wanted <= maximumFractionDigits) return print(usual, value);
    return print(numbers({ maximumFractionDigits: Math.min(wanted, 20) }), value);
  }

  /** Cut a label to the room it has. Its full text is in the table and beside the pointer. */
  function shorten(label, room) {
    const text = label.textContent;
    let length = Math.floor((text.length * room) / label.getComputedTextLength());
    do label.textContent = text.slice(0, length--).trimEnd() + '…';
    while (length > 0 && label.getComputedTextLength() > room);
  }

  /** The frame stays, so the page keeps its shape until there is something to show. */
  function renderEmpty() {
    const { clientWidth: width, clientHeight: height } = plot;
    const note = doc.createElement('p');
    note.dataset.part = 'empty';
    note.textContent = root.dataset.empty || 'No data yet';
    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    if (root.dataset.density !== 'compact')
      for (let line = 0; line < 4; line++) {
        const level = Math.round(8 + ((height - 34) * line) / 3) + 0.5;
        const mark = line === 3 ? 'baseline' : 'grid';
        svg.append(node('line', { x1: 0, x2: width, y1: level, y2: level, 'data-mark': mark }));
      }
    plot.replaceChildren(svg, note);
  }

  function render() {
    const { headers, rows } = read();
    const legend = root.querySelector('[data-part="legend"]');
    legend?.replaceChildren(
      ...headers.map((label, index) => {
        const item = doc.createElement('li');
        tell(item, index);
        item.textContent = label;
        return item;
      }),
    );
    drawing = undefined;
    // One unit is one CSS pixel, so type and hairlines keep their size at every width.
    const width = plot.clientWidth;
    const height = plot.clientHeight;
    if (!width || !height) return;
    root.toggleAttribute('data-no-data', !rows.length);
    if (!rows.length) {
      readout.hidden = true;
      return renderEmpty();
    }

    const compact = root.dataset.density === 'compact';
    const variant = root.dataset.variant;
    const lines = variant === 'line' || variant === 'area';
    const seriesCount = headers.length || rows[0].values.length;
    const rtl = win.getComputedStyle(plot).direction === 'rtl';
    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    // The card stays in the page, or it would fade in again with every change of the data.
    const last = plot.querySelector('svg');
    if (last && readout.parentElement === plot) last.replaceWith(svg);
    else plot.replaceChildren(svg, readout);

    // A line shows its shape without an axis. Bars and areas are lengths, so they start at zero.
    const fit = variant === 'line' && (compact || root.dataset.scale === 'fit');
    const { ticks, minimum, maximum } = scale(rows, fit);
    const low = compact ? (minimum < maximum ? minimum : Math.min(0, minimum)) : ticks[0];
    const high = compact ? (low < maximum ? maximum : low + 1) : ticks.at(-1);
    const valueLabels = [];
    const rowLabels = [];
    if (!compact) {
      const onAxis = axisFormat(ticks);
      for (const tick of ticks)
        valueLabels.push(
          node('text', { 'text-anchor': 'end', 'data-axis': 'value' }, print(onAxis, tick)),
        );
      for (const row of rows)
        rowLabels.push(node('text', { 'text-anchor': 'middle', 'data-axis': 'row' }, row.label));
      svg.append(...valueLabels, ...rowLabels);
    }
    const widest = (labels) =>
      Math.max(0, ...labels.map((label) => Math.ceil(label.getComputedTextLength())));
    const labelWidth = widest(rowLabels);
    const left = compact ? 0 : widest(valueLabels) + 12;
    // The dot of a line needs room at the edge; text needs half its height above the top line.
    const top = compact ? (lines ? 6 : 0) : 8;
    const bottom = height - (compact ? (lines ? 6 : 0) : 26);
    const y = (value) => bottom - ((bottom - top) * (value - low)) / (high - low);
    const zero = y(Math.max(low, 0));

    // Lines end in their latest value, unless two of them would run into each other.
    const ends = [];
    if (lines && !compact)
      for (let series = 0; series < seriesCount; series++) {
        const value = rows.at(-1).values[series];
        if (!Number.isFinite(value)) continue;
        const short = { notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 };
        const brief = Math.abs(value) >= 1e6 ? print(numbers(short), value) : inFull(value);
        const text = rows.at(-1).stated[series] ? rows.at(-1).texts[series] : brief;
        ends.push({ level: y(value), label: node('text', { 'data-mark': 'end' }, text) });
      }
    const apart = ends.every((one) =>
      ends.every((other) => one === other || Math.abs(one.level - other.level) >= 16),
    );
    if (!apart) ends.length = 0;
    svg.append(...ends.map(({ label }) => label));
    let right = ends.length ? widest(ends.map(({ label }) => label)) + 10 : 0;
    // In a narrow chart the line needs the room more.
    if (right > (width - left) * 0.24) {
      for (const { label } of ends) label.remove();
      ends.length = 0;
      right = 0;
    }

    const inner = width - left - right;
    const mirror = (x) => (rtl ? width - x : x);
    const band = inner / rows.length;
    const pad = Math.min(band / 2, compact ? 6 : Math.max(8, labelWidth / 2));
    // The last value already has room beside it.
    const lead = Math.max(right ? 5 : pad, pad - right);
    const center = (index) =>
      lines && rows.length > 1
        ? left + pad + (index * (inner - pad - lead)) / (rows.length - 1)
        : left + (index + 0.5) * band;

    const grid = ticks.map((tick, index) => {
      const level = Math.round(y(tick)) + 0.5;
      valueLabels[index]?.setAttribute('x', mirror(left - 12));
      valueLabels[index]?.setAttribute('y', level + 4);
      return node('line', {
        x1: mirror(left),
        x2: mirror(width - right),
        y1: level,
        y2: level,
        'data-mark': tick === 0 ? 'baseline' : 'grid',
      });
    });
    if (!compact) svg.prepend(...grid);
    // Categories are cut before they are left out. Dates and other steps can be counted.
    const room = rows.length > 1 ? Math.abs(center(1) - center(0)) - 8 : width - left;
    const cut = !lines && labelWidth > room && room > 32;
    // A name longer than a date is cut as well, or it would keep all the others away.
    const longest = Math.min(labelWidth, 136);
    const stride = cut ? 1 : Math.ceil((longest + 8) / (room + 8));
    const share = rows.length > 1 ? stride * (room + 8) - 8 : room;
    rowLabels.forEach((label, index) => {
      const at = center(index);
      // A label is centered on its point, so the nearest edge of the chart limits both its halves.
      const most = Math.min(share, 2 * at, 2 * (width - at));
      if (index % stride) label.remove();
      else if (label.getComputedTextLength() > most) shorten(label, most);
      label.setAttribute('x', mirror(at));
      label.setAttribute('y', height - 4);
    });
    for (const { label, level } of ends) {
      label.setAttribute('x', mirror(center(rows.length - 1) + 10));
      label.setAttribute('y', level + 4);
    }

    const guide = node('line', { y1: top, y2: bottom, 'data-mark': 'guide' });
    if (lines) svg.append(guide);

    const gap = 2;
    const part = compact ? band - Math.min(6, band * 0.2) : band * 0.72;
    const thickest = compact ? Infinity : seriesCount > 1 ? 22 : 28;
    const barWidth = Math.max(
      1,
      Math.min((part - gap * (seriesCount - 1)) / seriesCount, thickest),
    );
    const groupWidth = barWidth * seriesCount + gap * (seriesCount - 1);
    // Without axes the first and last bars meet the edges of the plot.
    const barStart = (index) =>
      compact && rows.length > 1
        ? (index * (width - groupWidth)) / (rows.length - 1)
        : center(index) - groupWidth / 2;

    const marks = rows.map((_, index) =>
      index % stride ? [] : [rowLabels[index]].filter(Boolean),
    );
    for (let series = 0; series < seriesCount; series++) {
      const group = node('g', {});
      tell(group, series);
      const striped = !lines && group.getAttribute('data-round') === '1';
      if (striped) {
        const size = { width: 5, height: 5, patternUnits: 'userSpaceOnUse' };
        const stripes = node('pattern', { id: `${prefix}-${series}`, ...size });
        stripes.setAttribute('patternTransform', 'rotate(45)');
        stripes.append(
          node('rect', { width: 5, height: 5, 'data-mark': 'tint' }),
          node('rect', { width: 2.5, height: 5 }),
        );
        group.append(stripes);
      }
      const dots = [];
      let segment = [];
      function drawSegment() {
        if (!segment.length) return;
        const points = segment.map(({ x, y }) => x + ',' + y).join(' ');
        if (variant === 'area') {
          const area = node('polygon', {
            points: `${segment[0].x},${zero} ${points} ${segment.at(-1).x},${zero}`,
            'data-mark': 'area',
          });
          area.style.fill = `url(#${prefix}-${series})`;
          group.append(area);
        }
        group.append(node('polyline', { points, 'data-mark': 'line' }));
        // A point between two gaps has no line to belong to.
        if (segment.length === 1) segment[0].dot.setAttribute('data-lone', '');
        segment = [];
      }
      if (variant === 'area') {
        const wash = node('linearGradient', { id: `${prefix}-${series}`, x2: 0, y2: 1 });
        wash.append(node('stop', { offset: 0 }), node('stop', { offset: 1 }));
        group.append(wash);
      }
      rows.forEach((row, index) => {
        const value = row.values[series];
        if (!Number.isFinite(value)) {
          drawSegment();
          return;
        }
        if (lines) {
          const dot = node('circle', {
            cx: mirror(center(index)),
            cy: y(value),
            r: compact ? 4 : 5,
            'data-mark': 'dot',
          });
          segment.push({ x: mirror(center(index)), y: y(value), dot });
          dots.push(dot);
          marks[index].push(dot);
        } else {
          const start = barStart(index) + series * (barWidth + gap);
          const bar = node('path', {
            d: barPath(rtl ? width - start - barWidth : start, barWidth, zero, y(value)),
            'data-mark': 'bar',
          });
          if (striped) bar.style.fill = `url(#${prefix}-${series})`;
          group.append(bar);
          marks[index].push(bar);
        }
      });
      drawSegment();
      dots.at(-1)?.setAttribute('data-last', '');
      group.append(...dots);
      svg.append(group);
    }
    drawing = {
      svg,
      guide,
      marks,
      rows,
      headers,
      width,
      // Clears the marks it describes.
      reach: lines ? 14 : groupWidth / 2 + 8,
      x: (index) => mirror(lines ? center(index) : barStart(index) + groupWidth / 2),
    };
    // The data can change under a pointer that rests on it.
    if (pointer !== undefined) show(nearest());
  }

  function nearest() {
    let best = 0;
    drawing.rows.forEach((_, index) => {
      if (Math.abs(drawing.x(index) - pointer) < Math.abs(drawing.x(best) - pointer)) best = index;
    });
    return best;
  }

  /** Name every series at one position, so the reader never has to hit a thin mark. */
  function show(index) {
    const { svg, guide, marks, rows, headers, width, reach, x } = drawing;
    if (drawing.active === index) return;
    drawing.active = index;
    svg.querySelectorAll('[data-active]').forEach((mark) => mark.removeAttribute('data-active'));
    svg.setAttribute('data-active', '');
    for (const mark of [guide, ...marks[index]]) mark.setAttribute('data-active', '');
    const position = x(index);
    guide.setAttribute('x1', position);
    guide.setAttribute('x2', position);
    const { label, texts, values, stated } = rows[index];
    const title = doc.createElement('div');
    title.textContent = label;
    readout.replaceChildren(
      title,
      ...texts.flatMap((text, series) => {
        if (!text) return [];
        const line = doc.createElement('span');
        tell(line, series);
        const value = doc.createElement('b');
        value.textContent = stated[series] ? text : inFull(values[series]);
        const name = doc.createElement('i');
        name.textContent = headers[series] ?? '';
        line.append(name, value);
        return line;
      }),
    );
    // The card appears beside its first point, and from there it slides to the next.
    readout.toggleAttribute('data-moving', !readout.hidden);
    readout.hidden = false;
    const size = readout.offsetWidth;
    const after = position + reach;
    const left = after + size > width ? Math.max(0, position - reach - size) : after;
    readout.style.translate = left + 'px';
  }

  function hide() {
    pointer = undefined;
    if (!drawing || drawing.active === undefined) return;
    drawing.active = undefined;
    readout.hidden = true;
    drawing.svg.removeAttribute('data-active');
    drawing.svg
      .querySelectorAll('[data-active]')
      .forEach((mark) => mark.removeAttribute('data-active'));
  }

  function track(event) {
    pointer = event.clientX - plot.getBoundingClientRect().left;
    if (drawing) show(nearest());
  }

  // Pointing at a name in the legend leaves its series alone in the plot.
  root.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType === 'touch') return;
      const item = event.target.closest('[data-part="legend"] > li');
      const series = item && Array.from(item.parentElement.children).indexOf(item);
      drawing?.svg.querySelectorAll('g[data-series]').forEach((group, index) => {
        group.toggleAttribute('data-quiet', Boolean(item) && index !== series);
      });
    },
    { signal },
  );
  root.addEventListener(
    'pointerleave',
    () =>
      drawing?.svg
        .querySelectorAll('[data-quiet]')
        .forEach((group) => group.removeAttribute('data-quiet')),
    { signal },
  );
  plot.addEventListener('pointermove', track, { signal });
  plot.addEventListener('pointerdown', track, { signal });
  plot.addEventListener(
    'pointerleave',
    (event) => {
      // A lifted finger also leaves, and should not take the values with it.
      if (event.pointerType !== 'touch') hide();
    },
    { signal },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.composedPath().includes(plot)) hide();
    },
    { signal },
  );
  const observer = new MutationObserver(render);
  observer.observe(table, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['data-value'],
  });
  observer.observe(root, {
    attributes: true,
    attributeFilter: [
      'data-variant',
      'data-density',
      'data-scale',
      'data-format',
      'data-empty',
      'dir',
      'lang',
    ],
  });
  // Text anchors flip as soon as the page changes direction, so the drawing has to follow.
  observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['dir'] });
  const resize = new win.ResizeObserver(() => {
    const { width, height } = plot.querySelector('svg')?.viewBox.baseVal ?? {};
    if (plot.clientWidth !== width || plot.clientHeight !== height) render();
  });
  render();
  resize.observe(plot);
  return () => {
    life.abort();
    observer.disconnect();
    resize.disconnect();
  };
}
