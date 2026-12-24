/*
  Measures contrast on the colors that the browser has worked out, whatever they were written in, so
  a result is about the theme as it is drawn and not about what its source says.
*/
type Rgb = readonly [number, number, number];
let pen: CanvasRenderingContext2D | null = null;
const known = new Map<string, Rgb>();

/** Any CSS color as sRGB. What lets the ground through is laid on it first. */
function flat(color: string, ground: string): Rgb {
  const key = color + '|' + ground;
  let found = known.get(key);
  if (found) return found;
  if (!pen) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    pen = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!pen) return [0, 0, 0];
  for (const paint of ['#fff', ground, color]) {
    pen.fillStyle = paint;
    pen.fillRect(0, 0, 1, 1);
  }
  const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
  found = [red, green, blue];
  if (known.size > 400) known.clear();
  known.set(key, found);
  return found;
}

const luminance = (color: Rgb) => {
  const [red, green, blue] = color.map((channel) => {
    const part = channel / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
};

/** The ratio of WCAG 2, from 1 to 21, cut and not rounded: 4.49 is not 4.5. */
export function ratio(front: string, back: string, ground = '#fff') {
  const [light, dark] = [luminance(flat(front, back)), luminance(flat(back, ground))].sort(
    (left, right) => right - left,
  );
  return Math.floor(((light + 0.05) / (dark + 0.05)) * 10) / 10;
}
