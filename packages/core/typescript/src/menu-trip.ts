import { byKey } from './by-key.js';
import { curveOf, play, timeOf } from './motion.js';

/*
  The menus of one navbar are neighbors. Somebody who opens the next one sees a single panel that
  goes there and becomes that menu, instead of two that fade through each other.
*/
interface Trip {
  panel: HTMLElement;
  moves: Animation[];
  life: AbortController;
}
interface Bar {
  trip?: Trip;
  /** Where the open panel stood at the press that may close it. */
  rest?: DOMRect;
  /** The panel that this press has closed. */
  left?: { panel: HTMLElement; box: DOMRect; at: number };
}
const bars = new WeakMap<Element, Bar>();
/** The browser closes the old menu for a press, and the click that opens the next comes right after. */
const SAME_PRESS = 100;
/** A menu with more in it than this changes at once. */
const MOST = 40;

const boxOf = (panel: Element) => panel.getBoundingClientRect();
const isOpen = (panel: Element) => panel.matches(':popover-open');

/** The trip is over, or something else happens now. */
function land(bar: Bar) {
  const { trip } = bar;
  if (!trip) return;
  bar.trip = undefined;
  trip.life.abort();
  trip.panel.removeAttribute('data-moving');
  for (const move of trip.moves) move.cancel();
}

function travel(bar: Bar, old: HTMLElement, panel: HTMLElement, from: DOMRect) {
  // One panel seems to stay open, so neither of the two fades.
  for (const part of [old, panel]) for (const fade of part.getAnimations()) fade.cancel();
  const win = panel.ownerDocument.defaultView!;
  const style = win.getComputedStyle(panel);
  const time = timeOf(style.animationDuration);
  const rows = Array.from(panel.children) as HTMLElement[];
  if (!time || rows.length > MOST) return;
  const easing = style.animationTimingFunction;
  const fade = timeOf(style.transitionDuration);
  const ease = curveOf(style, 'ease');
  const to = boxOf(panel);
  // The words keep their lines, and slide along.
  const widths = rows.map((row) => row.offsetWidth + 'px');
  // Its size too, because a scale would bend the corners and the words.
  const shape = (box: DOMRect) => ({
    inset: `${to.top}px auto auto ${to.left}px`,
    translate: `${box.left - to.left}px ${box.top - to.top}px`,
    inlineSize: box.width + 'px',
    blockSize: box.height + 'px',
  });
  panel.setAttribute('data-moving', '');
  const moves = [play(panel, [shape(from), shape(to)], time, easing, { fill: 'both' })];
  rows.forEach((row, at) =>
    moves.push(
      play(row, { minInlineSize: [widths[at], widths[at]] }, time, easing, { fill: 'both' }),
      play(row, { opacity: ['0.3', '1'] }, fade, ease),
    ),
  );
  const trip = { panel, moves, life: new AbortController() };
  bar.trip = trip;
  // On its way it is at a fixed place, which a page that scrolls would leave behind.
  const { signal } = trip.life;
  win.addEventListener('scroll', () => land(bar), { capture: true, passive: true, signal });
  void Promise.allSettled(moves.map(({ finished }) => finished)).then(() => {
    if (bar.trip === trip) land(bar);
  });
}

/**
 * For the `beforetoggle` of a menu in a navbar. `ready` runs once the panel stands where it belongs
 * and before it goes on its way, so the script can measure it.
 */
export function followNeighbors(
  root: HTMLElement,
  panel: HTMLElement,
  ready: () => void,
  signal: AbortSignal,
) {
  const home = root.closest('[data-fui="navbar"]');
  if (!home) return () => {};
  const bar = bars.get(home) ?? {};
  bars.set(home, bar);
  // Safari has let go of the button by the time that it says the panel closes, and reports a wrong
  // place from then on.
  home.addEventListener(
    'pointerdown',
    () => {
      if (isOpen(panel)) bar.rest = boxOf(panel);
    },
    { capture: true, signal },
  );
  signal.addEventListener('abort', () => bar.trip?.panel === panel && land(bar));
  return ({ newState }: ToggleEvent) => {
    const now = performance.now();
    if (newState === 'closed') {
      const moves = bar.trip?.panel === panel;
      bar.left = { panel, box: moves ? boxOf(panel) : (bar.rest ?? boxOf(panel)), at: now };
      bar.rest = undefined;
      if (byKey()) land(bar);
      return;
    }
    // A script opens the next one first, and then the browser closes the old one.
    const open = Array.from(home.querySelectorAll<HTMLElement>('[data-part="panel"]')).find(isOpen);
    const old = open
      ? { panel: open, box: boxOf(open) }
      : bar.left && now - bar.left.at < SAME_PRESS && bar.left;
    land(bar);
    if (!old || old.panel === panel || byKey()) return;
    // Before the first frame, but not before there is something to measure.
    panel.ownerDocument.defaultView!.requestAnimationFrame(() => {
      if (!isOpen(panel)) return;
      ready();
      travel(bar, old.panel, panel, old.box);
    });
  };
}
