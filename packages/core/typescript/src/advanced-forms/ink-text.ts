/*
  What a signature sends when it was drawn: the text of a small SVG, dark ink on nothing, that any
  program can open. A saved one comes from a server and may be from anybody, so only a text that is
  exactly of this kind is a drawing, and only the numbers of its strokes reach the page.
*/

/** How many units of a drawing are one pixel. Whole numbers are short, and a twentieth is not seen. */
export const SCALE = 20;
/** One stroke: where it begins, its first bend, and all the others. No page is millions of pixels wide. */
const stroke =
  /M-?\d{1,8}[ -]\d{1,8}q-?\d{1,8}(?:[ -]\d{1,8}){3}(?:t-?\d{1,8}[ -]\d{1,8}(?:[ -]\d{1,8}[ -]\d{1,8})*)?Z/g;
/** No hand needs more, and Safari is busy for minutes with the thousands that a stranger can send. */
const MOST = 500;
const drawing =
  /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+" viewBox="[-\d ]+"><path d="([-\dMqtZ ]+)"\/><\/svg>$/;

/** The strokes of a saved drawing, or nothing when the text is a name or anybody else's. */
export function strokesIn(text: string) {
  const path = drawing.exec(text)?.[1];
  const strokes = path?.match(stroke);
  return strokes && strokes.length <= MOST && strokes.join('') === path ? strokes : undefined;
}

/**
 * The box around strokes in units, and the way round them. 0 0 is where the line to sign on starts.
 */
export function boxOf(strokes: readonly string[]) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  let way = 0;
  for (const path of strokes) {
    let [x, y, , , ...steps] = path.match(/-?\d+/g)!.map(Number);
    for (let i = -2; i < steps.length; i += 2) {
      if (i >= 0) {
        x += steps[i];
        y += steps[i + 1];
        way += Math.hypot(steps[i], steps[i + 1]);
      }
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { left, top, width: right - left, height: bottom - top, way };
}

/** As an SVG of its own. Without a color it is black, whatever the page that it was drawn on. */
export function textOf(strokes: readonly string[]) {
  const { left, top, width, height } = boxOf(strokes);
  // A pixel of room, so no edge is cut off.
  const [w, h] = [width + 2 * SCALE, height + 2 * SCALE];
  const size = (value: number) => Math.ceil(value / SCALE);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size(w)}" height="${size(h)}" viewBox="${left - SCALE} ${top - SCALE} ${w} ${h}"><path d="${strokes.join('')}"/></svg>`;
}
