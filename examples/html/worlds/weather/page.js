import { enhance, notify } from '../../../../packages/core/src/index.js';
import { saveAppearance, watchAppearance } from '../../../../packages/core/src/theme.js';
import * as read from './instruments.js';

const root = document.documentElement;
const find = (selector, scope = document) => scope.querySelector(selector);
const findAll = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const data = JSON.parse(find('#readings').textContent);

/* Light or dark. This room starts dark, so only a saved choice turns the light on. ------------- */

const toggle = find('[data-theme-toggle]');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
function applyAppearance(value) {
  root.dataset.theme = value;
  const dark = value === 'dark' || (value === 'system' && prefersDark.matches);
  toggle.dataset.showing = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  find('meta[name="theme-color"]').content = dark ? '#17232a' : '#eef0ea';
}
applyAppearance(root.dataset.theme);
watchAppearance(applyAppearance);
prefersDark.addEventListener('change', () => applyAppearance(root.dataset.theme));
toggle.addEventListener('click', () =>
  saveAppearance(toggle.dataset.showing === 'dark' ? 'light' : 'dark'),
);

/* The instruments ----------------------------------------------------------------------------- */

const time = find('#time');
const parts = new Map();
for (const element of findAll('[data-read]')) {
  const name = element.dataset.read;
  parts.set(name, [...(parts.get(name) ?? []), element]);
}
const say = (name, text) => parts.get(name).forEach((element) => (element.textContent = text));
const minus = (value) => String(value).replace('-', '−');
const weekdays = { Wed: 'Wednesday', Thu: 'Thursday' };
const bends = findAll('[data-past="bow"]');
const cuts = findAll('[data-past="flat"]');
const curves = findAll('[data-cursor="bow"]');
const cursors = findAll('[data-cursor="flat"]');
const pen = find('[data-pen]');
const height = (value) => read.round(300 - (value / 130) * 300, 1);
let unit = 'kmh';
let shownWarnings;

function notice({ key, name, level, limit, since }) {
  const item = document.createElement('li');
  item.dataset.ui = 'callout';
  item.dataset.tone = 'warning';
  item.dataset.level = level.toLowerCase();
  item.innerHTML =
    '<span data-part="icon" aria-hidden="true"><span class="flag"></span></span>' +
    '<div><strong data-part="heading"></strong><div data-part="body"></div></div>';
  find('[data-part="heading"]', item).textContent = `${level}, ${name}`;
  find('[data-part="body"]', item).textContent = {
    wind: `Gusts over ${Math.round(limit * read.units[unit].of)} ${read.units[unit].name} since ${since}`,
    sea: `Waves over ${limit} m since ${since}`,
    barometer: `Falling fast since ${since}`,
  }[key];
  return item;
}

/** Everything on the page that depends on the time, at one reading. */
function show(index) {
  const x = index * 10;
  const { day, time: hour } = read.clock(index);
  const force = read.beaufort(data.mean[index]);
  const sea = read.douglas(data.sea[index]);
  const change = read.tendency(data.pressure, index);
  const y = read.pressureY(data.pressure[index]);

  say('time', `${day} ${hour}`);
  find('[data-latest]').hidden = index === read.last;

  say('mean', read.speed(data.mean[index], unit));
  say('gust', read.speed(data.gust[index], unit));
  say('force', `${force.name}, force ${force.force}`);
  say('from', `${read.compass(data.direction[index])}, ${data.direction[index]}°`);
  find('[data-needle]').setAttribute('transform', `rotate(${data.direction[index]})`);
  find('[data-trail]').setAttribute('d', read.windTrail(data.direction, index, 144));
  const mean = height(data.mean[index]);
  const gust = height(data.gust[index]);
  const fill = find('[data-ladder-mean]');
  fill.setAttribute('y', mean);
  fill.setAttribute('height', read.round(300 - mean, 1));
  find('[data-ladder-gust]').setAttribute('d', `M49 ${mean}V${gust}M38 ${gust}h22`);

  say('sea', data.sea[index].toFixed(1));
  say('seaState', `${sea.name}, degree ${sea.degree}`);
  say('period', `${data.period[index].toFixed(1)} s`);
  const surface = { width: 224, unit: 30, middle: 262 - data.sea[index] * 15, length: 190 };
  find('[data-water]').setAttribute('d', `${read.wave(data.sea[index], surface)}V290H-60Z`);

  say('pressure', data.pressure[index].toFixed(1));
  const span = index >= 18 ? 'three hours' : `${index * 10} minutes`;
  say('tendency', index ? `${change.words}, ${minus(change.change)} in ${span}` : change.words);
  say('temp', `${data.temp[index].toFixed(1)} °C`);
  say('humidity', `${data.humidity[index]}%`);
  say('rain', read.hourOfRain(data.rain, index).toFixed(1));
  const total = data.rain.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
  say('rainTotal', `${total.toFixed(1)} mm since Wed 18:00`);

  for (const path of bends) path.setAttribute('d', `M-40 -9H${x}Q${x - 40} 120 ${x} 249H-40Z`);
  for (const rect of cuts) rect.setAttribute('width', x + 10);
  for (const path of curves) path.setAttribute('d', read.hourLine(x));
  for (const path of cursors)
    path.setAttribute('d', path.getAttribute('d').replace(/^M\S+/, `M${x}`));
  pen.style.setProperty('--x', `${x / 14.4}%`);
  pen.style.setProperty('--y', `${y / 2.4}%`);
  pen.style.setProperty('--bow', `${read.bow(y) / 14.4}%`);

  markLog(index);
  const list = read.warnings(data, index);
  const state = JSON.stringify([list, unit]);
  if (state !== shownWarnings) {
    shownWarnings = state;
    const items = list.map(notice);
    if (!items.length) {
      const none = document.createElement('li');
      none.className = 'quiet';
      none.textContent = 'None at this time. Every reading is under its limit.';
      items.push(none);
    }
    find('[data-warnings]').replaceChildren(...items);
  }
}

/** The entry the instruments are turned to, whether it was chosen here or with the slider. */
function markLog(index) {
  for (const go of findAll('[data-go]')) {
    const chosen = Number(go.dataset.go) === index;
    go.setAttribute('aria-pressed', chosen);
    go.dataset.variant = chosen ? 'primary' : 'secondary';
  }
}
const now = () => time.valueAsNumber;
function turnTo(index) {
  time.value = index;
  time.dispatchEvent(new Event('input', { bubbles: true }));
}
time.addEventListener('input', () => show(now()));
/* The slider counts readings. A screen reader hears the time instead. */
time.closest('[data-ui="slider"]').addEventListener('ui:format', ({ detail }) => {
  const { day, time: hour } = read.clock(detail.value);
  detail.text = `${weekdays[day]} ${hour}`;
});
find('[data-latest]').addEventListener('click', () => {
  turnTo(read.last);
  time.focus({ preventScroll: true });
});

/* The strips can be dragged as well. The slider stays the way to do it with a keyboard. */
for (const plot of findAll('.plot')) {
  const follow = (event) => {
    const box = plot.getBoundingClientRect();
    const across = (event.clientX - box.left) / box.width;
    turnTo(Math.round(Math.min(1, Math.max(0, across)) * read.last));
  };
  plot.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    plot.setPointerCapture(event.pointerId);
    follow(event);
  });
  plot.addEventListener('pointermove', (event) => {
    if (plot.hasPointerCapture(event.pointerId)) follow(event);
  });
}

/* Units --------------------------------------------------------------------------------------- */

for (const radio of findAll('[name="unit"]')) {
  radio.addEventListener('change', () => useUnit(radio.value));
  if (radio.checked) unit = radio.value;
}
const inUnit = (kmh) => `${read.speed(kmh, unit)} ${read.units[unit].name}`;
function useUnit(value) {
  unit = value;
  const { name, of, ticks } = read.units[unit];
  for (const label of findAll('[data-unit-name]')) label.textContent = name;
  // The lines stand on the round numbers of the unit, like their labels.
  find('[data-wind-lines]').setAttribute(
    'd',
    ticks
      .map((tick) => read.round(120 - tick / of, 1))
      .filter((y) => y > 0 && y < 120)
      .map((y) => `M0 ${y}H1440`)
      .join(''),
  );
  for (const wind of findAll('[data-kmh]')) wind.textContent = inUnit(wind.dataset.kmh);
  find('[data-wind-marks]').replaceChildren(
    ...ticks.slice(1).map((tick) => {
      const mark = document.createElement('span');
      mark.textContent = tick;
      mark.style.setProperty('--y', `${100 - (tick / of / 120) * 100}%`);
      return mark;
    }),
  );
  show(now());
}

/* The log ------------------------------------------------------------------------------------- */

const key = 'corvo-station-log';
const log = find('[data-log]');
const form = find('#note');
let mine = [];
try {
  mine = JSON.parse(localStorage.getItem(key)) ?? [];
} catch {
  // Without storage the entries last as long as the page.
}
function keep() {
  try {
    localStorage.setItem(key, JSON.stringify(mine));
  } catch {
    // See above.
  }
}
const original = findAll('li', log);
function button(text, attributes) {
  const element = document.createElement('button');
  element.type = 'button';
  element.dataset.ui = 'button';
  element.dataset.size = 'sm';
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.textContent = text;
  return element;
}
function entry(note) {
  const item = document.createElement('li');
  const { day, time: hour } = read.clock(note.index);
  const text = document.createElement('div');
  const seen = document.createElement('p');
  seen.textContent = note.seen;
  const by = document.createElement('p');
  by.className = 'quiet';
  const who = document.createElement('b');
  who.textContent = note.who;
  const wind = document.createElement('span');
  wind.dataset.kmh = data.mean[note.index];
  wind.textContent = inUnit(wind.dataset.kmh);
  by.append(
    who,
    `, ${note.sky.toLowerCase()}, sees ${note.far.toLowerCase()}, with ` +
      `${read.compass(data.direction[note.index])} `,
    wind,
    ` and ${data.pressure[note.index].toFixed(1)} hPa`,
  );
  text.append(seen, by);
  const remove = button('Remove', { 'data-variant': 'ghost' });
  remove.addEventListener('click', () => {
    mine = mine.filter((other) => other !== note);
    keep();
    drawLog();
    find('#seen').focus();
  });
  item.append(
    button(`${day} ${hour}`, {
      'data-variant': 'secondary',
      'data-go': note.index,
      'aria-label': `Turn the instruments to ${day} ${hour}`,
    }),
    text,
    remove,
  );
  item.dataset.index = note.index;
  return item;
}
for (const item of original) item.dataset.index = find('[data-go]', item).dataset.go;
function drawLog() {
  const items = [...mine.map(entry), ...original];
  items.sort((a, b) => b.dataset.index - a.dataset.index);
  log.replaceChildren(...items);
  markLog(now());
}
log.addEventListener('click', (event) => {
  const go = event.target.closest('[data-go]');
  if (go) turnTo(Number(go.dataset.go));
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const { seen, sky, far, who } = form.elements;
  const note = {
    index: now(),
    seen: seen.value.trim(),
    sky: sky.value,
    far: far.value,
    who: who.value.trim(),
  };
  mine.unshift(note);
  keep();
  drawLog();
  // The signature stays for the next entry. A reset also forgets that the text was ever touched.
  who.defaultValue = who.value;
  form.reset();
  notify(find('#notices'), 'Added to the log.');
});
drawLog();

useUnit(unit);
for (const part of findAll('[data-needs-js]')) part.hidden = false;
root.dataset.ready = '';
enhance();
