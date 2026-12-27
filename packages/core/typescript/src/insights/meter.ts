/** The browser colors a native bar by these rules. A ring is drawn in CSS and has to be told. */
export function levelOf({ value, low, high, optimum }: HTMLMeterElement) {
  if (optimum < low) return value <= low ? '' : value <= high ? 'warning' : 'danger';
  if (optimum > high) return value >= high ? '' : value >= low ? 'warning' : 'danger';
  return value < low || value > high ? 'warning' : '';
}

/** Keep a ring or an upright meter in step with the native one inside when a script changes it. */
export function enhanceMeterRing(root: HTMLElement) {
  const meter = root.querySelector('meter')!;
  if (!meter) return () => {};
  function update() {
    const { value, min, max } = meter;
    const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
    root.style.setProperty('--fui-meter-fill', String(Number(fill.toFixed(2))));
    const level = levelOf(meter);
    if (level) root.dataset.level = level;
    else delete root.dataset.level;
  }
  const observer = new MutationObserver(update);
  observer.observe(meter, {
    attributes: true,
    attributeFilter: ['value', 'min', 'max', 'low', 'high', 'optimum'],
  });
  update();
  return () => observer.disconnect();
}
