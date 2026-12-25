import { composing } from './composing.js';
import { focusedIn } from './focus.js';
import { firstControl } from './overlay-state.js';

/** The key that desktop programs use to go from one part of the window to the next. */
export const KEY = 'F6';
const rounds = new WeakMap();

/**
 * F6 goes to what the Tab key only reaches after everything else, and then back to where the focus
 * was. The order is fixed: the messages first, because they leave by themselves, then the action
 * bars that are open, in the order of the page. What is closed, or behind an open dialog, is passed
 * over. `holder` is the element of a stop, or returns it, and `target` returns what in it takes the
 * focus. The first control does otherwise.
 */
export function addStop(doc, { holder, target, first = false }, signal) {
  let round = rounds.get(doc);
  if (!round) rounds.set(doc, (round = goRound(doc)));
  const box = () => (typeof holder === 'function' ? holder() : holder);
  const stop = { box, target: target ?? (() => firstControl(box())), first };
  round.stops.add(stop);
  signal.addEventListener('abort', () => {
    if (!round.stops.delete(stop) || round.stops.size) return;
    round.life.abort();
    rounds.delete(doc);
  });
}

function goRound(doc) {
  const stops = new Set();
  const life = new AbortController();
  let back;
  const holds = (node) => [...stops].some(({ box }) => box()?.contains(node));
  doc.addEventListener(
    'focusin',
    ({ target, relatedTarget }) => {
      if (relatedTarget && holds(target) && !holds(relatedTarget)) back = relatedTarget;
    },
    { signal: life.signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== KEY || event.defaultPrevented || composing(event)) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const there = [...stops].filter(({ box }) => box()?.isConnected);
      const all = there.sort((a, b) => {
        const follows = a.box().compareDocumentPosition(b.box()) & Node.DOCUMENT_POSITION_FOLLOWING;
        return b.first - a.first || (follows ? -1 : 1);
      });
      const isIn = ({ box }) => box().contains(focusedIn(box()));
      const here = all.findIndex(isIn);
      let held = doc.activeElement;
      while (held?.shadowRoot?.activeElement) held = held.shadowRoot.activeElement;
      for (const { target } of all.slice(here + 1)) {
        const next = target();
        next?.focus({ preventScroll: true });
        // Nothing behind a dialog takes it.
        if (!next || focusedIn(next) !== next) continue;
        if (here < 0) back = held;
        return event.preventDefault();
      }
      // Without a stop the key stays the one of the browser.
      if (here < 0) return;
      event.preventDefault();
      if (back?.isConnected) back.focus({ preventScroll: true });
      if (isIn(all[here])) held.blur();
    },
    { signal: life.signal },
  );
  return { stops, life };
}
