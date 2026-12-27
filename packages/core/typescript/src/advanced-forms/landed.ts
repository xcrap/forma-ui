import { word } from '../words.js';

/** A file is there: its bar runs to the end and fades, and then the tick is written in its row. */
export function land(
  root: HTMLElement,
  row: HTMLElement,
  meta: HTMLElement,
  bar: HTMLProgressElement,
) {
  meta.dataset.word = word(root, 'doneLabel');
  row.dataset.landed = '';
  bar.setAttribute('aria-hidden', 'true');
  bar.value = 1;
  const ways = bar.getAnimations().map(({ finished }) => finished);
  if (ways.length) void Promise.allSettled(ways).then(() => bar.remove());
  else bar.remove();
}
