import { updateInput } from '../advanced-forms/shared.js';
import { travel } from '../hand-trip.js';

/** Moves the divider with the native range input that covers both images. */
export function enhanceCompare(root: HTMLElement) {
  const range = root.querySelector<HTMLInputElement>('input[type="range"]')!;
  const frame = root.querySelector<HTMLElement>('[data-part="frame"]');
  if (!range || !frame) return () => {};
  const vertical = () => root.dataset.orientation === 'vertical';
  function update() {
    frame!.style.setProperty('--fui-compare-position', range.value + '%');
    range.setAttribute('aria-valuetext', Math.round(+range.value) + '%');
  }
  // A vertical range counts upwards. Here the first image grows downwards, so keys follow the line.
  function step(event: KeyboardEvent) {
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[event.key];
    if (!by || !vertical() || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    updateInput(range, String(Math.max(0, Math.min(100, range.valueAsNumber + by))));
  }
  const life = new AbortController();
  const options = { signal: life.signal };
  travel(root, range, options, {
    carrier: frame,
    lag: '--_compare-lag',
    room: () => (vertical() ? frame.clientHeight : frame.clientWidth),
  });
  range.addEventListener('input', update, options);
  range.addEventListener('keydown', step, options);
  root.addEventListener('fui:refresh', update, options);
  // The input only has its first value back after the event, and after its microtasks too.
  root.getRootNode().addEventListener(
    'reset',
    (event) => {
      if (event.target === range.form) setTimeout(update);
    },
    { ...options, capture: true },
  );
  root.dataset.ready = '';
  update();
  return () => {
    life.abort();
    delete root.dataset.ready;
  };
}
