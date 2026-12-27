import { byKey } from '../by-key.js';
import { play } from '../motion.js';

/*
  New numbers move the bars from where they are to where they belong, and the numbers on them go
  along. A bar is known by the names of its row and its series, so a gap sends nobody to the place
  of a neighbor. Lines are drawn at once: halfway they would show what nobody measured. A ring moves
  its own borders, in donut.ts.
*/
/** Left, top, right and bottom, in the units of the drawing. */
export type Box = [number, number, number, number];
export type Marks = Map<string, { element: SVGElement; box: Box }>;
interface Scene {
  /** The size and the kind of the drawing. Another one has nothing to do with the last. */
  kind: string;
  /** The names and values that it shows. Without a new one nothing goes anywhere. */
  said: string;
  goals: Map<string, Box>;
  starts: Map<string, [...Box, number]>;
  running: Animation[];
}
/** More than the eye can follow. */
const MOST = 60;

export function createChartTrip() {
  let last: Scene | undefined;
  return {
    /** Another kind of drawing has taken the place of the bars. */
    forget() {
      last = undefined;
    },
    go(
      marks: Marks,
      { kind, said, time, easing }: { kind: string; said: string; time: number; easing: string },
    ) {
      const old = last;
      const goals = new Map(Array.from(marks, ([name, { box }]) => [name, box]));
      last = { kind, said, goals, starts: new Map(), running: [] };
      if (!old) return;
      // How far the old ones came. The new ones go on from there.
      const reached = old.running[0]?.effect?.getComputedTiming().progress;
      for (const one of old.running) one.cancel();
      if (!(time > 0) || byKey() || marks.size > MOST || old.kind !== kind) return;
      // A new theme or font has nothing new to say.
      if (old.said === said && reached == null) return;
      for (const [name, { element, box }] of marks) {
        const end = old.goals.get(name);
        const begin = old.starts.get(name) ?? (end && ([...end, 1] as const));
        const way = (to: number, at: number) => begin![at] + (to - begin![at]) * (reached ?? 1);
        const start = (end ? [...end, 1].map(way) : [...box, 0.3]) as [...Box, number];
        last.starts.set(name, start);
        if ([...box, 1].every((goal, at) => Math.abs(goal - start[at]) < 0.01)) continue;
        const [l, t, r, b, opacity] = start;
        const [left, top, right, bottom] = box;
        const wide = (r - l) / (right - left);
        const tall = (b - t) / (bottom - top);
        const transform = `matrix(${wide}, 0, 0, ${tall}, ${l - left * wide}, ${t - top * tall})`;
        const from = { offset: 0, transform, ...(opacity < 1 && { opacity }) };
        last.running.push(play(element, [from], time, easing));
      }
    },
  };
}
