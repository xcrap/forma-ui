/* What the readings mean and how the instruments draw them. No page in here, only arithmetic. */

export const last = 144; // Ten-minute readings over 24 hours, the first one included.
export const round = (value, digits = 0) => Number(value.toFixed(digits));

const days = ['Wed', 'Thu'];
/** Reading 0 was taken at 18:00 on Wednesday. */
export function clock(index) {
  const minutes = 18 * 60 + index * 10;
  const hour = Math.floor(minutes / 60) % 24;
  return {
    day: days[Math.floor(minutes / 1440)],
    time: String(hour).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0'),
  };
}

const points = 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ');
export const compass = (degrees) => points[Math.round(degrees / 22.5) % 16];

export const units = {
  kmh: { name: 'km/h', of: 1, digits: 0, ticks: [0, 40, 80, 120] },
  kn: { name: 'kn', of: 1 / 1.852, digits: 0, ticks: [0, 20, 40, 60] },
  ms: { name: 'm/s', of: 1 / 3.6, digits: 1, ticks: [0, 10, 20, 30] },
};
export const speed = (kmh, unit) => (kmh * units[unit].of).toFixed(units[unit].digits);

const forces = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
const forceNames =
  'Calm,Light air,Light breeze,Gentle breeze,Moderate breeze,Fresh breeze,Strong breeze,Near gale,Gale,Strong gale,Storm,Violent storm,Hurricane force'.split(
    ',',
  );
/** The upper edge of each Beaufort force, in km/h. */
export const forceEdges = forces;
export function beaufort(kmh) {
  const force = forces.filter((edge) => kmh >= edge).length;
  return { force, name: forceNames[force] };
}

const seas = [0.1, 0.5, 1.25, 2.5, 4, 6, 9, 14];
const seaNames = 'Calm,Smooth,Slight,Moderate,Rough,Very rough,High,Very high,Phenomenal'.split(
  ',',
);
export function douglas(meters) {
  const at = seas.filter((edge) => meters >= edge).length;
  return { degree: at + 1, name: seaNames[at] };
}

export function tendency(pressure, index) {
  const back = Math.min(18, index);
  if (!back) return { change: 0, words: 'First reading of the day' };
  const change = round(pressure[index] - pressure[index - back], 1);
  const size = (Math.abs(change) * 18) / back;
  if (size < 0.5) return { change, words: 'Steady' };
  const pace =
    size < 1.6 ? 'slowly' : size < 3.6 ? 'steadily' : size < 6.1 ? 'quickly' : 'very rapidly';
  return { change, words: `${change < 0 ? 'Falling' : 'Rising'} ${pace}` };
}

/** Rain of the hour that ends at a reading. */
export const hourOfRain = (rain, index) =>
  round(
    rain.slice(Math.max(0, index - 5), index + 1).reduce((sum, value) => sum + value, 0),
    1,
  );

/* This station's own limits, from the lowest level to the highest. */
export const limits = { wind: [70, 95, 125], sea: [4, 6, 9], barometer: [4, 8, 12] };
const levels = ['Yellow', 'Orange', 'Red'];
export function warnings(data, index) {
  const fall = (at) => -tendency(data.pressure, at).change;
  const signs = [
    ['wind', 'wind', (at) => data.gust[at]],
    ['sea', 'sea', (at) => data.sea[at]],
    ['barometer', 'barometer', fall],
  ];
  return signs.flatMap(([key, name, read]) => {
    const value = read(index);
    const level = limits[key].filter((limit) => value >= limit).length;
    if (!level) return [];
    const limit = limits[key][level - 1];
    let from = index;
    while (from > 0 && read(from - 1) >= limit) from -= 1;
    return [{ key, name, level: levels[level - 1], value, limit, since: clock(from).time }];
  });
}

/* Drawing ------------------------------------------------------------------------------------ */

export const paper = { width: 1440, height: 240, low: 970, high: 1010, bow: 20 };
export const pressureY = (value) =>
  ((paper.high - value) / (paper.high - paper.low)) * paper.height;
/** A pen on an arm draws an arc when the drum stands still, so the hours on the paper are arcs. */
export function bow(y) {
  const across = y / paper.height;
  return -4 * paper.bow * across * (1 - across);
}
export function hourLine(x) {
  const middle = -2 * paper.bow;
  return `M${x} 0Q${x + middle} ${paper.height / 2} ${x} ${paper.height}`;
}
export const line = (list) =>
  list.map(([x, y], index) => `${index ? 'L' : 'M'}${round(x, 1)} ${round(y, 1)}`).join('');
export const pressureLine = (pressure) =>
  line(
    pressure.map((value, index) => {
      const y = pressureY(value);
      return [index * 10 + bow(y), y];
    }),
  );

/** Time runs outwards from the middle of the dial and the angle is the direction. */
export function windTrail(direction, until, radius) {
  return line(
    direction.slice(0, until + 1).map((degrees, index) => {
      const angle = (degrees * Math.PI) / 180;
      const from = 26 + ((radius - 26) * index) / last;
      return [Math.sin(angle) * from, -Math.cos(angle) * from];
    }),
  );
}

/** Steep crests and flat troughs, to scale: `unit` is the size of a meter. */
export function wave(height, { width, unit, middle, length }) {
  const half = (height * unit) / 2;
  const wide = length / (2 * Math.PI);
  const lean = Math.min(half * 0.6, wide * 0.5);
  const list = [];
  for (let step = -40; step <= (width / length) * 40 + 40; step += 1) {
    const angle = (step / 40) * 2 * Math.PI;
    list.push([angle * wide + lean * Math.sin(angle), middle + half * Math.cos(angle)]);
  }
  return line(list);
}

/** A wind barb in knots: 50 is a flag, 10 a long stroke, 5 a short one. It points to the wind. */
export function barb(kmh) {
  let knots = Math.round(kmh / 1.852 / 5) * 5;
  let y = -26;
  let path = 'M0 0V-26';
  while (knots >= 50) {
    path += `M0 ${y}L10 ${y + 1}L0 ${y + 7}`;
    y += 8;
    knots -= 50;
  }
  while (knots >= 10) {
    path += `M0 ${y}L10 ${y - 4}`;
    y += 4.5;
    knots -= 10;
  }
  if (knots >= 5) path += `M0 ${y === -26 ? -21.5 : y}l5 -2`;
  return path;
}
