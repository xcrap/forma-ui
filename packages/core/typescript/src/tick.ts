import { made } from './enhance.js';
import { part } from './part.js';
import { hostFor } from './tips.js';
import { word } from './words.js';

/** How long the answer stays, in milliseconds. Words to read stay longer than a tick. */
const SHOWN = 1400;
export const HINT = 4000;
const FADE = 300;

const ticks = new WeakMap<HTMLElement, number>();

export function clearTick(button: HTMLElement) {
  if (!ticks.has(button)) return;
  clearTimeout(ticks.get(button));
  ticks.delete(button);
  for (const name of ['tick', 'done', 'instant']) delete button.dataset[name];
  for (const side of ['left', 'top', 'size']) button.style.removeProperty('--_tick-' + side);
}

/**
 * A tick in the place of the icon, or of the words where there is none. Nothing changes its size.
 * After work that is `done` it stands where the ring was, in the middle. `atOnce` is for a key.
 */
export function showTick(
  button: HTMLElement,
  { done = false, atOnce = false }: { done?: boolean; atOnce?: boolean } = {},
) {
  clearTimeout(ticks.get(button));
  // Pressed again while the tick is there, the icon is smaller than it is, and its place is known.
  const icon =
    !done && !ticks.has(button) && button.querySelector(':scope > :is([data-fui="icon"], svg)');
  if (icon) {
    const frame = button.getBoundingClientRect();
    const box = icon.getBoundingClientRect();
    // The button can still be on its way back from the press, a little smaller than it is.
    const scale = frame.width / button.offsetWidth;
    const place = {
      left: (box.left - frame.left) / scale - button.clientLeft,
      top: (box.top - frame.top) / scale - button.clientTop,
      size: box.width / scale,
    };
    for (const [side, value] of Object.entries(place))
      button.style.setProperty('--_tick-' + side, value + 'px');
  }
  button.toggleAttribute('data-instant', atOnce);
  button.toggleAttribute('data-done', done);
  // Drawn once without the tick, so there is something to start from.
  button.dataset.tick ??= 'off';
  void button.offsetWidth;
  button.dataset.tick = 'on';
  const leave = () => {
    button.dataset.tick = 'off';
    ticks.set(button, setTimeout(clearTick, FADE, button));
  };
  ticks.set(button, setTimeout(leave, SHOWN));
}

let last: string | undefined;
/** Says it to who listens. What changes inside of a button is not always read out. */
export function say(button: HTMLElement, words: string) {
  const host = hostFor(button);
  let voice = host.querySelector<HTMLElement>(
    ':scope > [data-part="announcement"][data-for="copy"]',
  );
  if (!voice) {
    voice = made(part(button.ownerDocument, 'div', 'announcement'));
    voice.dataset.for = 'copy';
    voice.setAttribute('role', 'status');
    host.append(voice);
  }
  // The same words a second time are only read out when something about them is new.
  last = words === last ? words + '\u00a0' : words;
  const said = last;
  voice.textContent = '';
  setTimeout(() => (voice.textContent = said), 50);
  setTimeout(() => voice.textContent === said && (voice.textContent = ''), HINT);
}

/**
 * The tick of a button after its work went well. `words` is what it said when it was pressed: other
 * words by now, a button that is off, and a dialog that has closed are an answer of their own.
 */
export function finish(button: HTMLElement, words: string | null | undefined, atOnce: boolean) {
  const isOff = (button as HTMLButtonElement).disabled;
  const panel = button.closest('[popover]');
  if (!button.isConnected || isOff || button.textContent !== words) return;
  if (button.closest('dialog:not([open])') || (panel && !panel.matches(':popover-open'))) return;
  showTick(button, { done: true, atOnce });
  say(button, word(button, 'doneLabel'));
}
