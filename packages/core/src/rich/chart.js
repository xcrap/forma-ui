import { localeOf } from '../locale.js';

const svgNs = 'http://www.w3.org/2000/svg';
let count = 0;

/** Round limits and about four steps that people can count in: 1, 2, 2.5 or 5. */
function scale(rows) {
  const values = rows.flatMap((row) => row.values).filter(Number.isFinite);
  const minimum = Math.min(0, ...values);
  const maximum = Math.max(0, ...values);
  const rough = (maximum - minimum || 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const interval = ([1, 2, 2.5, 5, 10].find((step) => step * unit >= rough) ?? 10) * unit;
  const first = Math.floor(minimum / interval);
  const last = Math.ceil(maximum / interval) || (first === 0 ? 1 : 0);
  return {
    minimum,
    maximum,
    ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * interval),
  };
}

/** A bar that is rounded only at the end that carries the value. */
function barPath(x, width, zero, value) {
  const height = Math.max(1, Math.abs(value - zero));
  const radius = Math.min(4, width / 2, height);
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
        const texts = Array.from(cells)
          .slice(1)
          .map((cell) => cell.textContent.trim());
        return {
          label: cells[0]?.textContent.trim(),
          texts,
          values: texts.map((text) => (text ? Number(text) : NaN)),
        };
      })
      .filter((row) => row.label && row.values.some(Number.isFinite));
    return { headers, rows };
  }

  function render() {
    const { headers, rows } = read();
    const legend = root.querySelector('[data-part="legend"]');
    legend?.replaceChildren(
      ...headers.map((label, index) => {
        const item = doc.createElement('li');
        item.dataset.series = String(index % 4);
        item.textContent = label;
        return item;
      }),
    );
    drawing = undefined;
    readout.hidden = true;
    if (!rows.length) {
      plot.replaceChildren();
      return;
    }
    // One unit is one CSS pixel, so type and hairlines keep their size at every width.
    const width = plot.clientWidth;
    const height = plot.clientHeight;
    if (!width || !height) return;

    const compact = root.dataset.density === 'compact';
    const variant = root.dataset.variant;
    const lines = variant === 'line' || variant === 'area';
    const seriesCount = headers.length || rows[0].values.length;
    const rtl = win.getComputedStyle(plot).direction === 'rtl';
    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    plot.replaceChildren(svg, readout);

    const { ticks, minimum, maximum } = scale(rows);
    // A line shows its shape without an axis. Bars and areas are lengths, so they start at zero.
    const smallest = Math.min(...rows.flatMap((row) => row.values).filter(Number.isFinite));
    const trend = compact && variant === 'line' && smallest < maximum;
    const low = trend ? smallest : compact ? minimum : ticks[0];
    const high = compact ? maximum || 1 : ticks.at(-1);
    const format = new Intl.NumberFormat(localeOf(root), {
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    const valueLabels = [];
    const rowLabels = [];
    if (!compact) {
      for (const tick of ticks)
        valueLabels.push(
          node('text', { 'text-anchor': 'end', 'data-axis': 'value' }, format.format(tick)),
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
    const top = compact ? (lines ? 5 : 0) : 8;
    const bottom = height - (compact ? (lines ? 5 : 0) : 26);
    const inner = width - left;
    const mirror = (x) => (rtl ? width - x : x);
    const y = (value) => bottom - ((bottom - top) * (value - low)) / (high - low);
    const zero = y(0);

    const band = inner / rows.length;
    const pad = Math.min(band / 2, compact ? 5 : Math.max(8, labelWidth / 2));
    const center = (index) =>
      lines && rows.length > 1
        ? left + pad + (index * (inner - 2 * pad)) / (rows.length - 1)
        : left + (index + 0.5) * band;

    const grid = ticks.map((tick, index) => {
      const level = Math.round(y(tick)) + 0.5;
      valueLabels[index]?.setAttribute('x', mirror(left - 12));
      valueLabels[index]?.setAttribute('y', level + 4);
      return node('line', {
        x1: mirror(left),
        x2: mirror(width),
        y1: level,
        y2: level,
        'data-mark': tick === 0 ? 'baseline' : 'grid',
      });
    });
    if (!compact) svg.prepend(...grid);
    const stride = Math.ceil(
      (labelWidth + 8) / (rows.length > 1 ? Math.abs(center(1) - center(0)) : inner),
    );
    rowLabels.forEach((label, index) => {
      if (index % stride) label.remove();
      label.setAttribute('x', mirror(center(index)));
      label.setAttribute('y', height - 4);
    });

    const guide = node('line', { y1: top, y2: bottom, 'data-mark': 'guide' });
    if (lines) svg.append(guide);

    const gap = 2;
    const share = compact ? band - Math.min(6, band * 0.2) : band * 0.72;
    const barWidth = Math.max(
      1,
      Math.min((share - gap * (seriesCount - 1)) / seriesCount, compact ? Infinity : 32),
    );
    const groupWidth = barWidth * seriesCount + gap * (seriesCount - 1);
    // Without axes the first and last bars meet the edges of the plot.
    const barStart = (index) =>
      compact && rows.length > 1
        ? (index * (width - groupWidth)) / (rows.length - 1)
        : center(index) - groupWidth / 2;

    const marks = rows.map(() => []);
    for (let series = 0; series < seriesCount; series++) {
      const group = node('g', { 'data-series': series % 4 });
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
            r: 4.5,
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
          group.append(bar);
          marks[index].push(bar);
        }
      });
      drawSegment();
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
      reach: lines ? 12 : groupWidth / 2 + 8,
      x: (index) => mirror(lines ? center(index) : barStart(index) + groupWidth / 2),
    };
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
    const { label, texts } = rows[index];
    const title = doc.createElement('div');
    title.textContent = label;
    readout.replaceChildren(
      title,
      ...texts.flatMap((text, series) => {
        if (!text) return [];
        const line = doc.createElement('span');
        line.dataset.series = String(series % 4);
        const value = doc.createElement('b');
        value.textContent = text;
        line.append(headers[series] ?? '', value);
        return line;
      }),
    );
    readout.hidden = false;
    const size = readout.offsetWidth;
    const after = position + reach;
    const left = after + size > width ? Math.max(0, position - reach - size) : after;
    readout.style.left = left + 'px';
  }

  function hide() {
    if (!drawing || drawing.active === undefined) return;
    drawing.active = undefined;
    readout.hidden = true;
    drawing.svg.removeAttribute('data-active');
    drawing.svg
      .querySelectorAll('[data-active]')
      .forEach((mark) => mark.removeAttribute('data-active'));
  }

  function track(event) {
    if (!drawing) return;
    const pointer = event.clientX - plot.getBoundingClientRect().left;
    let nearest = 0;
    drawing.rows.forEach((_, index) => {
      if (Math.abs(drawing.x(index) - pointer) < Math.abs(drawing.x(nearest) - pointer))
        nearest = index;
    });
    show(nearest);
  }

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
  observer.observe(table, { childList: true, subtree: true, characterData: true });
  observer.observe(root, {
    attributes: true,
    attributeFilter: ['data-variant', 'data-density', 'dir'],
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
