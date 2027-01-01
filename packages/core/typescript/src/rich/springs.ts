import { isStill } from '../motion.js';

interface SpringOptions<Key extends string> {
  /** What moves, which knows whether it may. */
  root: Element;
  shares?: Key[];
  draw: () => void;
  settle: () => void;
}
interface RunOptions<Key extends string> {
  from?: Partial<Record<Key, number>>;
  then?: () => void;
  pace?: number;
  /** Arrive at once, as after a key. */
  instant?: boolean;
}

/** Close enough to call it still, for a length in pixels and for a share of one. */
const tiny = { length: 0.3, share: 0.002 };

/**
 * Numbers that come to rest like critically damped springs. They can be caught on the way, set by
 * hand and sent on with the speed they were let go with. `draw` runs once a frame while one moves,
 * and `settle` when all are still. Without motion they arrive at once.
 */
export function springs<Key extends string>(
  win: Window & typeof globalThis,
  state: Record<Key, number>,
  { root, shares = [], draw, settle }: SpringOptions<Key>,
) {
  const names = Object.keys(state) as Key[];
  const speed = Object.fromEntries(names.map((name) => [name, 0]));
  let goal: Partial<Record<Key, number>> | undefined;
  let rate: number;
  let frame: number | undefined;
  let last: number;
  let done: (() => void) | undefined;

  function rest() {
    frame = undefined;
    goal = undefined;
    const run = done;
    done = undefined;
    draw();
    (run ?? settle)();
  }
  function tick(now: number) {
    const time = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    let moving = false;
    for (const name of Object.keys(goal!) as Key[]) {
      // d(t) = (d + (v + rate d) t) e^(-rate t) is how far there is still to go.
      const away = state[name] - goal![name]!;
      const push = speed[name] + rate * away;
      const fade = Math.exp(-rate * time);
      const left = (away + push * time) * fade;
      speed[name] = (push - rate * (away + push * time)) * fade;
      const near = shares.includes(name) ? tiny.share : tiny.length;
      if (Math.abs(left) > near || Math.abs(speed[name]) > near * 60) moving = true;
      state[name] = goal![name]! + left;
    }
    if (!moving) {
      Object.assign(state, goal);
      return rest();
    }
    // Asked for first, because what draws may send them somewhere else.
    frame = win.requestAnimationFrame(tick);
    draw();
  }
  function stop() {
    win.cancelAnimationFrame(frame!);
    frame = undefined;
    goal = undefined;
    done = undefined;
  }
  return {
    /** On their way somewhere. */
    get goal() {
      return goal;
    },
    /** Leave them where they are now. */
    stop,
    /** `from` is the speed of each, in units per second. `then` runs in place of `settle`. */
    run(
      to: Partial<Record<Key, number>>,
      { from, then, pace = 16, instant }: RunOptions<Key> = {},
    ) {
      // What was on its way keeps its speed, so a new goal bends the path and does not break it.
      const kept: Record<string, number> = goal ? { ...speed } : {};
      const before = goal;
      stop();
      for (const name of names) speed[name] = from?.[name] ?? kept[name] ?? 0;
      goal = { ...before, ...to };
      rate = pace;
      done = then;
      if (instant || isStill(root)) {
        Object.assign(state, goal);
        return rest();
      }
      last = win.performance.now();
      frame = win.requestAnimationFrame(tick);
    },
  };
}
