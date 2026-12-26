import type { Box } from './overlay-origin.js';
import { made } from './enhance.js';
import { placeAround } from './overlay-origin.js';
import { word } from './words.js';

interface StepOptions {
  root: HTMLElement;
  vertical?: boolean;
  step: (way: 1 | -1) => void;
  signal: AbortSignal;
}

/** How far a hand may slip on a handle and still have clicked it. */
export const SLIP = 3;
/** The second press of a double click has a meaning of its own. */
const PATIENCE = 250;
let timer: number;

/**
 * A handle is dragged, or moved with the arrow keys. Who can do neither clicks it, and gets two
 * buttons beside it that move it by steps. `step` gets -1 for smaller and 1 for larger. The buttons
 * stay where they are while the handle moves, so the same place can be pressed again.
 */
export function offerSteps(
  event: MouseEvent,
  handle: HTMLElement,
  { root, vertical = false, step, signal }: StepOptions,
) {
  const win = handle.ownerDocument.defaultView!;
  win.clearTimeout(timer);
  if (event.detail > 1) return;
  const { left, right, top, bottom, width, height } = handle.getBoundingClientRect();
  // A click that comes from a screen reader has no place.
  const x = event.clientX || left + width / 2;
  const y = event.clientY || top + height / 2;
  const spot = vertical
    ? { left: x, right: x, width: 0, top, bottom, height }
    : { left, right, width, top: y, bottom: y, height: 0 };
  timer = win.setTimeout(() => {
    if (!signal.aborted && handle.isConnected) show(handle, spot, { root, vertical, step, signal });
  }, PATIENCE);
}

function show(handle: HTMLElement, spot: Box, { root, vertical, step, signal }: StepOptions) {
  const doc = handle.ownerDocument;
  const panel = made(doc.createElement('div'));
  panel.dataset.part = 'steps';
  panel.dataset.placement = 'floating';
  panel.popover = 'auto';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', handle.getAttribute('aria-label') ?? '');
  const ways: [1 | -1, string, string][] = [
    [-1, 'smallerLabel', vertical ? 'chevron-up' : 'chevron-left'],
    [1, 'largerLabel', vertical ? 'chevron-down' : 'chevron-right'],
  ];
  for (const [way, name, icon] of ways) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.fui = 'button';
    button.dataset.variant = 'ghost';
    button.dataset.size = 'sm';
    button.dataset.iconOnly = '';
    button.setAttribute('aria-label', word(root, name));
    const glyph = doc.createElement('span');
    glyph.dataset.fui = 'icon';
    glyph.dataset.icon = icon;
    glyph.setAttribute('aria-hidden', 'true');
    button.append(glyph);
    button.addEventListener('click', () => step(way));
    panel.append(button);
  }
  root.after(panel);
  // With its source, the panel comes right after the handle in the order of the Tab key.
  panel.showPopover({ source: handle });
  const rtl = doc.defaultView!.getComputedStyle(root).direction === 'rtl';
  placeAround(panel, spot, { align: 'center', gap: 12, rtl });
  panel.addEventListener('toggle', async ({ newState }) => {
    if (newState !== 'closed') return;
    await Promise.allSettled(panel.getAnimations().map(({ finished }) => finished));
    remove();
  });
  // A handle can be clicked many times before its component goes.
  function remove() {
    panel.remove();
    signal.removeEventListener('abort', remove);
  }
  signal.addEventListener('abort', remove);
}
