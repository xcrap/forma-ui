import { byKey } from './by-key.js';
import { play, timeOf } from './motion.js';

interface Way {
  /** What carries the length, and says in its styles how long a trip takes. */
  carrier: HTMLElement;
  /** The registered length that is still to go. */
  lag: string;
  /** How many pixels there are from the first value to the last. */
  room: () => number;
}

/** A longer way takes half as long again. */
const FAR = 400;

/**
 * A press on the line of a range sends what stands there in one short trip, and a hand that drags has
 * it at once. The value is right from the start. Only `lag`, the pixels that are still to go, runs
 * out. Keys, a page that sets the value and a form that is reset do not move it.
 */
export function travel(
  root: HTMLElement,
  range: HTMLInputElement,
  options: { signal: AbortSignal },
  { carrier, lag, room }: Way,
) {
  const doc = root.ownerDocument;
  const style = getComputedStyle(carrier);
  interface Press {
    /** How many pixels one unit of the value is. */
    unit: number;
    /** So few steps that each is a trip of its own. */
    isWide: boolean;
    time: number;
    easing: string;
    drags?: boolean;
    caught?: boolean;
  }
  let press: Press | undefined;
  let last: number;
  let glide: Animation | undefined;
  function begin() {
    last = range.valueAsNumber;
    const unit = room() / (Number(range.max || 100) - Number(range.min || 0));
    press = {
      unit,
      isWide: Number(range.step || 1) * unit > 20,
      time: timeOf(style.transitionDuration),
      easing: style.transitionTimingFunction,
    };
  }
  function end() {
    const done = press;
    // The last change of a press comes right after it.
    setTimeout(() => done === press && (press = undefined));
  }
  const capture = { ...options, capture: true };
  root.addEventListener('pointerdown', begin, capture);
  for (const type of ['pointerup', 'pointercancel'] as const)
    doc.addEventListener(type, () => press && end(), capture);
  // A press on a mark sets the value with its click.
  root.addEventListener('click', () => (begin(), end()), capture);
  range.addEventListener('pointermove', () => press && (press.drags = true), options);
  root.addEventListener(
    'input',
    () => {
      const now = range.valueAsNumber;
      const jump = press ? (last - now) * press.unit : 0;
      last = now;
      if (!press || byKey()) return glide?.cancel();
      const { drags, isWide, caught, time, easing } = press;
      const isHeld = drags && !isWide;
      // Once it is with the hand it stays there.
      if (isHeld && caught) return;
      press.caught = isHeld;
      // What is left of the last trip. No number without @property, and then nothing glides.
      const left = parseFloat(style.getPropertyValue(lag));
      if (isHeld && !left) return;
      glide?.cancel();
      // A new trip bends the last one. The first move of the hand gives the rest of it 80 ms.
      const way = Math.abs(left + jump);
      if (!time || !(way > 4)) return;
      const pace = drags ? 1 / 3 : way > FAR ? 1.5 : 1;
      const frames = { [lag]: [left + jump + 'px', '0px'] };
      glide = play(carrier, frames, time * pace, easing);
      // Safari would show one frame of the end before the first.
      glide.startTime = doc.timeline.currentTime;
    },
    capture,
  );
}
