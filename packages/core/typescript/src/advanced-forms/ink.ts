/*
  Turns the way of a pen into ink: one filled shape for each stroke, thin where the hand was quick and
  thick where it was slow or pressed, with ends that run out. It is loaded at the first touch.
*/

/** Where the pen was: pixels, milliseconds, and how hard it pressed. */
export interface Spot {
  x: number;
  y: number;
  t: number;
  p: number;
}
export interface Nib {
  /** The thinnest and the thickest that a line gets, in pixels. */
  thin: number;
  thick: number;
  /** Whether it tells how hard it is pressed. A finger and a mouse do not. */
  presses: boolean;
}
interface Place extends Spot {
  /** When it left this place again. */
  until: number;
  speed: number;
  width: number;
}
type Point = Pick<Spot, 'x' | 'y'>;
type Dab = Point & { radius: number; heading: number };

const { PI, abs, atan2, ceil, cos, exp, hypot, max, min, sin } = Math;
/** A new point is due after this much of a turn, or this many pixels. */
const TURN = 0.25;
const LONG = 6;
const clamp = (value: number, low = 0, high = 1) => min(high, max(low, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const far = (a: Point, b: Point) => hypot(b.x - a.x, b.y - a.y);
/** The smallest way round from one heading to another. */
const between = (from: number, to: number) => atan2(sin(to - from), cos(to - from));

/** How far along the line each point is. */
function along(points: Point[]) {
  let way = 0;
  return points.map((point, i) => (way += i && far(points[i - 1], point)));
}

/**
 * Each value becomes the mean of its neighbors, where the near ones count more. Towards both ends
 * fewer of them do, so the tip stays where the pen is.
 */
function soften(places: Place[], at: number[], reach: number, name: 'x' | 'y' | 'width') {
  const all = places.map((place) => place[name]);
  places.forEach((place, i) => {
    const room = min(reach * 2.5, at[i], at.at(-1)! - at[i]);
    if (room <= 0) return;
    let sum = 0;
    let weight = 0;
    const add = (k: number) => {
      const share = exp(-(((at[k] - at[i]) / reach) ** 2) / 2);
      sum += all[k] * share;
      weight += share;
    };
    for (let k = i; k >= 0 && at[i] - at[k] <= room; k--) add(k);
    for (let k = i + 1; k < all.length && at[k] - at[i] <= room; k++) add(k);
    place[name] = sum / weight;
  });
}

/** Without the ones on top of each other, which only say how long the pen stayed. */
function placesOf(spots: readonly Spot[]) {
  const places: Place[] = [];
  for (const spot of spots) {
    const last = places.at(-1);
    if (last && far(last, spot) < 1) last.until = spot.t;
    else places.push({ ...spot, until: spot.t, speed: 0, width: 0 });
  }
  // The tip is where the pen is, to the last pixel.
  const { x, y } = spots.at(-1)!;
  if (places.length > 1) Object.assign(places.at(-1)!, { x, y });
  return places;
}

/** Quick is thin, slow is thick, and the way down has a little more weight than the way up. */
function weigh(places: Place[], at: number[], { thin, thick, presses }: Nib) {
  const last = places.length - 1;
  places.forEach((place, i) => {
    let a = i;
    let b = i;
    while (a > 0 && place.t - places[a].t < 24) a--;
    while (b < last && places[b].t - place.t < 24) b++;
    place.speed = (at[b] - at[a]) / max(places[b].t - places[a].until, 4);
    const [before, after] = [places[max(0, i - 1)], places[min(last, i + 1)]];
    const down = (after.y - before.y) / (far(before, after) || 1);
    const slow = 1 / (1 + (place.speed / 0.75) ** 1.7);
    const share = presses
      ? mix(0.1, 1, place.p ** 0.8) * mix(0.85, 1, slow)
      : clamp(slow * (1 + 0.3 * down) + 0.08 * down);
    place.width = mix(thin, thick, share);
  });
  soften(places, at, 9, 'width');
}

/** A curve through the places (Catmull-Rom, centripetal), in steps as short as its bends need. */
function lineThrough(
  places: Place[],
  at: number[],
  radiusAt: (way: number, width: number) => number,
) {
  const line: Dab[] = [];
  const axes = ['x', 'y', 'width'] as const;
  const all = at.at(-1)!;
  type Values = Record<(typeof axes)[number], number>;
  const beyond = (a: Place, b: Place): Values => ({
    x: 2 * a.x - b.x,
    y: 2 * a.y - b.y,
    width: a.width,
  });
  for (let i = 0; i < places.length - 1; i++) {
    const [b, c] = [places[i], places[i + 1]];
    const a = places[i - 1] ?? beyond(b, c);
    const d = places[i + 2] ?? beyond(c, b);
    const [ab, bc, cd] = [
      [a, b],
      [b, c],
      [c, d],
    ].map(([from, to]) => max(far(from, to) ** 0.5, 1e-3));
    const out = {} as Values;
    const into = {} as Values;
    for (const axis of axes) {
      const step = (c[axis] - b[axis]) / bc;
      out[axis] = (b[axis] - a[axis]) / ab - (c[axis] - a[axis]) / (ab + bc) + step;
      into[axis] = step - (d[axis] - b[axis]) / (bc + cd) + (d[axis] - c[axis]) / cd;
    }
    const length = at[i + 1] - at[i];
    const bend = abs(between(atan2(out.y, out.x), atan2(into.y, into.x)));
    const steps = clamp(ceil(max(length / 4, bend / 0.05)), 1, 40);
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const u = k / steps;
      const [square, cube] = [u * u, u ** 3];
      const on = (axis: (typeof axes)[number]) =>
        (2 * cube - 3 * square + 1) * b[axis] +
        (cube - 2 * square + u) * bc * out[axis] +
        (3 * square - 2 * cube) * c[axis] +
        (cube - square) * bc * into[axis];
      const slope = (axis: 'x' | 'y') =>
        (6 * (square - u) * (b[axis] - c[axis])) / bc +
        (3 * square - 4 * u + 1) * out[axis] +
        (3 * square - 2 * u) * into[axis];
      const point = { x: on('x'), y: on('y') };
      const way = at[i] + length * u;
      const isEnd = way >= all;
      const last = line.at(-1);
      const gone = last ? far(last, point) : Infinity;
      if (gone < 0.5 && !isEnd) continue;
      // Few points where it runs straight, many where it bends and where it ends.
      const heading = atan2(slope('y'), slope('x'));
      const turned = last ? abs(between(last.heading, heading)) : 1;
      if (!isEnd && turned < TURN && gone < min(LONG, 1 + way / 4, 1 + (all - way) / 4)) continue;
      if (isEnd && gone < 0.8 && line.length > 1) line.pop();
      line.push({ ...point, heading, radius: radiusAt(way, on('width')) });
    }
  }
  return line;
}

/** One side of the line there, round the tip, the other side back, and round the start. */
function ringAround(line: Dab[]) {
  const sides: Point[][] = [[], []];
  const begin = line[0].heading;
  let heading = begin;
  for (const dab of line) {
    const by = between(heading, dab.heading);
    // Where it turns sharply the outer side goes round the point.
    const steps = abs(by) > 0.5 ? ceil(abs(by) / 0.4) : 1;
    for (let k = 1; k <= steps; k++) {
      const turn = heading + (by * k) / steps;
      sides.forEach((side, at) => {
        const away = at ? dab.radius : -dab.radius;
        const point = { x: dab.x - sin(turn) * away, y: dab.y + cos(turn) * away };
        const last = side.at(-1);
        if (!last || far(last, point) > 0.3) side.push(point);
      });
    }
    heading = dab.heading;
  }
  const cap = ({ x, y, radius }: Dab, from: number) =>
    radius < 0.25
      ? [
          { x, y },
          { x, y },
        ]
      : Array.from({ length: 7 }, (_, k) => from + ((k + 1) * PI) / 8).map((angle) => ({
          x: x + cos(angle) * radius,
          y: y + sin(angle) * radius,
        }));
  return [
    ...sides[0],
    ...cap(line.at(-1)!, heading - PI / 2),
    ...sides[1].reverse(),
    ...cap(line[0], begin + PI / 2),
  ];
}

/**
 * A closed curve that each point pulls to itself. It goes from the middle between two to the middle
 * between the next two, so it has no corner, and SVG only needs these middles to know the rest. Two
 * short numbers are all that a point takes. They are counted from what was written before, so what
 * one loses by rounding is made good by the next.
 */
function pathAlong(ring: Point[], scale: number) {
  const whole = (value: number) => Math.round(value * scale);
  const last = ring.at(-1)!;
  const at = { x: whole((last.x + ring[0].x) / 2), y: whole((last.y + ring[0].y) / 2) };
  const pull = { ...at };
  const write = (values: number[]) =>
    values.map((value) => (value < 0 ? '' : ' ') + value).join('');
  let path = `M${at.x}${write([at.y])}`;
  ring.forEach((point, i) => {
    const next = ring[(i + 1) % ring.length];
    if (!i) {
      pull.x = whole(point.x);
      pull.y = whole(point.y);
      path += 'q' + write([pull.x - at.x, pull.y - at.y]).trimStart();
    }
    const step = [];
    for (const axis of ['x', 'y'] as const) {
      const middle = Math.round((pull[axis] + next[axis] * scale) / 2);
      step.push(middle - at[axis]);
      at[axis] = middle;
      pull[axis] = 2 * middle - pull[axis];
    }
    path += i === 1 ? 't' + write(step).trimStart() : write(step);
  });
  return path + 'Z';
}

/**
 * The shape of one stroke, as the `d` of a path, with `scale` units for a pixel. `now` is the time
 * while the pen is still down: one that rests lets the ink run a little.
 */
export function inkOf(spots: readonly Spot[], nib: Nib, scale: number, now?: number) {
  const places = placesOf(spots);
  const [first] = places;
  const tip = places.at(-1)!;
  if (now) tip.until = max(now, tip.until);
  let at = along(places);
  if (at.at(-1)! < 1.5) {
    // A dot. It is as large as the pen stayed long.
    const radius = (nib.thick / 2) * mix(0.8, 1.15, clamp((tip.until - first.t) / 160));
    const [x, y] = [(first.x + tip.x) / 2, (first.y + tip.y) / 2];
    // The curve cuts the corners of these points, which are that much further out.
    const out = radius / mix(1, cos(PI / 6), 0.5);
    return pathAlong(
      Array.from({ length: 12 }, (_, k) => (-k * PI) / 6).map((angle) => ({
        x: x + cos(angle) * out,
        y: y + sin(angle) * out,
      })),
      scale,
    );
  }
  // A hand trembles, and a mouse knows only whole pixels. Quick strokes have their points far apart
  // and stay as they are.
  soften(places, at, 3, 'x');
  soften(places, at, 3, 'y');
  at = along(places);
  weigh(places, at, nib);

  // A pen that lands or leaves on its way draws a point, one that stands draws a round end. A short
  // touch, like the dot of an i, stays a full one.
  const all = at.at(-1)!;
  const rest = (now ? max(0, now - tip.t) : tip.until - tip.t) / 45;
  const lands = places[min(places.length - 1, 2)].speed;
  const leaves = places[max(0, places.length - 3)].speed * exp(-rest);
  const low = (least: number, pace: number) => mix(0.9, least, clamp(pace) * clamp(all / 24));
  const entry = { length: min(clamp(lands * 20, 3, 22), all * 0.35), low: low(0.2, lands / 0.7) };
  const exit = { length: min(clamp(leaves * 42, 2, 64), all * 0.55), low: low(0.06, leaves / 0.6) };
  const taper = ({ length, low }: typeof entry, way: number) =>
    way >= length ? 1 : mix(low, 1, sin(((way / length) * PI) / 2) ** 0.9);
  const line = lineThrough(
    places,
    at,
    (way, width) =>
      (max(width, nib.thin * 0.8) * taper(entry, way) * taper(exit, max(0, all - way))) / 2,
  );
  return pathAlong(ringAround(line), scale);
}
