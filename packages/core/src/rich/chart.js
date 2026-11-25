const svgNs = 'http://www.w3.org/2000/svg';

export function enhanceChart(root) {
  const table = root.querySelector('table');
  const plot = root.querySelector('[data-part="plot"]');
  if (!table || !plot) return () => {};
  const doc = root.ownerDocument;
  function node(name, attrs, text) {
    const element = doc.createElementNS(svgNs, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (text != null) element.textContent = text;
    return element;
  }
  function render() {
    const headers = Array.from(table.tHead?.rows[0]?.cells ?? [])
      .slice(1)
      .map((cell) => cell.textContent.trim());
    const rows = Array.from(table.tBodies[0]?.rows ?? [])
      .map(({ cells }) => ({
        label: cells[0]?.textContent.trim(),
        values: Array.from(cells)
          .slice(1)
          .map((cell) => (cell.textContent.trim() ? Number(cell.textContent) : NaN)),
      }))
      .filter((row) => row.label && row.values.some(Number.isFinite));
    const seriesCount = headers.length || rows[0]?.values.length || 0;
    const legend = root.querySelector('[data-part="legend"]');
    if (legend)
      legend.replaceChildren(
        ...headers.map((label, index) => {
          const item = doc.createElement('li');
          item.dataset.series = String(index % 4);
          item.textContent = label;
          return item;
        }),
      );
    if (!rows.length) {
      plot.replaceChildren();
      return;
    }
    let minimum = 0,
      maximum = 0;
    for (const { values } of rows)
      for (const value of values)
        if (Number.isFinite(value)) {
          minimum = Math.min(minimum, value);
          maximum = Math.max(maximum, value);
        }
    const roughInterval = (maximum - minimum || 1) / 4;
    const unit = 10 ** Math.floor(Math.log10(roughInterval));
    const interval = ([1, 2, 2.5, 5, 10].find((step) => step * unit >= roughInterval) ?? 10) * unit;
    const firstTick = Math.floor(minimum / interval);
    const lastTick = Math.ceil(maximum / interval) || (firstTick === 0 ? 1 : 0);
    const low = firstTick * interval;
    const range = (lastTick - firstTick) * interval;
    const width = 440;
    const left = 48,
      top = 14,
      bottom = 145;
    const step = (width - left - 8) / rows.length;
    const x = (i) => left + (i + 0.5) * step;
    const y = (value) => bottom - ((bottom - top) * (value - low)) / range;
    const svg = node('svg', { viewBox: '0 0 440 172', 'aria-hidden': 'true' });
    const format = new Intl.NumberFormat(undefined, {
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    for (let tick = firstTick; tick <= lastTick; tick++) {
      const value = tick * interval;
      const level = y(value);
      svg.append(
        node('line', {
          x1: left,
          x2: width - 8,
          y1: level,
          y2: level,
          'data-mark': tick === 0 ? 'baseline' : 'grid',
        }),
        node('text', { x: left - 8, y: level + 3, 'text-anchor': 'end' }, format.format(value)),
      );
    }
    const lines = root.dataset.variant === 'line' || root.dataset.variant === 'area';
    for (let series = 0; series < seriesCount; series++) {
      const group = node('g', { 'data-series': series % 4 });
      const barWidth = (step * 0.72) / seriesCount;
      let segment = [];
      function drawSegment() {
        if (!segment.length) return;
        const points = segment.map(([x, y]) => x + ',' + y).join(' ');
        if (root.dataset.variant === 'area')
          group.prepend(
            node('polygon', {
              points:
                segment[0][0] + ',' + y(0) + ' ' + points + ' ' + segment.at(-1)[0] + ',' + y(0),
              'data-mark': 'area',
            }),
          );
        group.prepend(node('polyline', { points, 'data-mark': 'line' }));
        segment = [];
      }
      rows.forEach((row, i) => {
        const value = row.values[series];
        if (!Number.isFinite(value)) {
          drawSegment();
          return;
        }
        if (lines) segment.push([x(i), y(value)]);
        const point = lines
          ? node('circle', { cx: x(i), cy: y(value), r: 3.5 })
          : node('rect', {
              x: x(i) - step * 0.36 + series * barWidth,
              y: Math.min(y(value), y(0)),
              width: Math.max(0.3, barWidth * 0.9),
              height: Math.max(1, Math.abs(y(value) - y(0))),
              rx: 2,
            });
        point.append(
          node(
            'title',
            {},
            [row.label, headers[series], value].filter((value) => value != null).join(' · '),
          ),
        );
        group.append(point);
      });
      drawSegment();
      svg.append(group);
    }
    rows.forEach((row, i) => {
      if (i % Math.ceil(rows.length / 7) === 0)
        svg.append(node('text', { x: x(i), y: 165, 'text-anchor': 'middle' }, row.label));
    });
    plot.replaceChildren(svg);
  }
  const observer = new MutationObserver(render);
  observer.observe(table, { childList: true, subtree: true, characterData: true });
  observer.observe(root, { attributes: true, attributeFilter: ['data-variant'] });
  render();
  return () => observer.disconnect();
}
