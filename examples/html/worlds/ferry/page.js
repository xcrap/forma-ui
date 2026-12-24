import { enhance } from '../../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../../packages/core/src/theme.js';

const root = document.documentElement;
const find = (selector, scope = document) => scope.querySelector(selector);
const findAll = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const svg = (tag, attributes = {}) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
};
/** A small element builder: strings become text. */
function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes))
    if (value != null && value !== false) element.setAttribute(name, value === true ? '' : value);
  element.append(...children);
  return element;
}

/* Light or dark ------------------------------------------------------------------------------ */

const toggle = find('[data-theme-toggle]');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
function applyAppearance(value) {
  root.dataset.theme = value;
  const dark = value === 'dark' || (value === 'system' && prefersDark.matches);
  toggle.dataset.showing = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  find('meta[name="theme-color"]').content = dark ? '#12110c' : '#ffc20e';
}
applyAppearance(readAppearance());
watchAppearance(applyAppearance);
prefersDark.addEventListener('change', () => applyAppearance(readAppearance()));
toggle.addEventListener('click', () =>
  saveAppearance(toggle.dataset.showing === 'dark' ? 'light' : 'dark'),
);

/* The timetable ------------------------------------------------------------------------------ */

const ports = {
  horta: { name: 'Horta', island: 'Faial' },
  madalena: { name: 'Madalena', island: 'Pico' },
  roque: { name: 'São Roque', island: 'Pico' },
  velas: { name: 'Velas', island: 'São Jorge' },
};
/* Which way the boat points when it leaves, clockwise from north, to the nearest eighth. */
const headings = {
  'horta-madalena': 90,
  'madalena-horta': 270,
  'horta-roque': 90,
  'horta-velas': 45,
  'roque-velas': 45,
  'roque-horta': 270,
  'velas-roque': 225,
  'velas-horta': 225,
};
const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const clock = (value) =>
  String(Math.floor(value / 60) % 24).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');

/* Each call is a port, when the boat comes in and when it leaves. */
const call = (port, arrives, leaves = arrives) => ({
  port,
  arrives: minutes(arrives),
  leaves: minutes(leaves),
});
const shuttle = [
  ['07:30', 'horta', true],
  ['08:15', 'madalena', true],
  ['09:15', 'horta'],
  ['10:00', 'madalena'],
  ['10:45', 'horta'],
  ['11:30', 'madalena'],
  ['13:15', 'horta'],
  ['14:00', 'madalena'],
  ['15:15', 'horta'],
  ['16:00', 'madalena'],
  ['17:15', 'horta'],
  ['18:00', 'madalena'],
  ['19:00', 'horta'],
  ['19:45', 'madalena'],
  ['20:45', 'horta', true],
  ['21:30', 'madalena', true],
].map(([leaves, from, notSunday = false]) => ({
  boat: 'Garajau',
  notSunday,
  calls: [
    call(from, leaves),
    call(from === 'horta' ? 'madalena' : 'horta', clock(minutes(leaves) + 30)),
  ],
}));
const long = [
  [call('horta', '08:00'), call('roque', '09:15', '09:25'), call('velas', '10:10')],
  [call('velas', '10:45'), call('roque', '11:30', '11:40'), call('horta', '12:55')],
  [call('horta', '14:30'), call('roque', '15:45', '15:55'), call('velas', '16:40')],
  [call('velas', '17:15'), call('roque', '18:00', '18:10'), call('horta', '19:25')],
].map((calls) => ({ boat: 'Cagarra', notSunday: false, calls }));
const sailings = [...shuttle, ...long];

const fares = {
  channel: { adults: 380, children: 190, bikes: 300, moto: 850, car: 1950, van: 2900 },
  short: { adults: 940, children: 470, bikes: 400, moto: 1400, car: 3400, van: 4800 },
  north: { adults: 1080, children: 540, bikes: 400, moto: 1600, car: 3800, van: 5400 },
  long: { adults: 1560, children: 780, bikes: 500, moto: 2200, car: 5200, van: 7400 },
};
const lineOf = (from, to) =>
  ({
    'horta-madalena': 'channel',
    'roque-velas': 'short',
    'horta-roque': 'north',
    'horta-velas': 'long',
  })[[from, to].join('-')] ?? lineOf(to, from);
const euros = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const price = (cents) => euros.format(cents / 100);

/* Days are plain ISO dates. The clock is always the one on the quay. */
const quayTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Atlantic/Azores',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
function quayNow() {
  const part = Object.fromEntries(
    quayTime.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return {
    day: `${part.year}-${part.month}-${part.day}`,
    minute: Number(part.hour) * 60 + Number(part.minute) + Number(part.second) / 60,
  };
}
const asDate = (day) => new Date(day + 'T12:00:00Z');
function addDays(day, count) {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
const dayLabel = (day) =>
  asDate(day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
const runsOn = (sailing, day) => !(sailing.notSunday && asDate(day).getUTCDay() === 0);

/** Every boat that leaves a port on a day, with where it ends up, in order of time. */
function leaving(from, day, to) {
  return sailings
    .filter((sailing) => runsOn(sailing, day))
    .flatMap((sailing) => {
      const start = sailing.calls.findIndex(({ port }) => port === from);
      const end = to
        ? sailing.calls.findIndex(({ port }) => port === to)
        : sailing.calls.length - 1;
      if (start < 0 || end <= start) return [];
      return {
        day,
        from,
        to: sailing.calls[end].port,
        via: sailing.calls.slice(start + 1, end).map(({ port }) => port),
        boat: sailing.boat,
        leaves: sailing.calls[start].leaves,
        arrives: sailing.calls[end].arrives,
      };
    })
    .sort((a, b) => a.leaves - b.leaves);
}

/* The board ---------------------------------------------------------------------------------- */

const rows = find('[data-rows]');
const size = rows.children.length;
/* How many minutes before it leaves a boat closes. The boarding section says the same. */
const gates = { foot: 10, bike: 15, vehicle: 30 };
const open = (boat, now, by = 'foot') =>
  boat.day > now.day || (boat.day === now.day && boat.leaves - gates[by] > now.minute);
let origin = 'horta';

function nextFrom(port, now) {
  const found = [];
  for (let ahead = 0; found.length < size && ahead < 4; ahead++) {
    const day = addDays(now.day, ahead);
    found.push(
      ...leaving(port, day)
        .filter(({ leaves }) => ahead > 0 || leaves > now.minute)
        .map((boat) => ({ ...boat, ahead })),
    );
  }
  return found.slice(0, size);
}
function wait(boat, now) {
  if (boat.ahead > 1) return dayLabel(boat.day);
  const left = Math.ceil(boat.leaves - now.minute) + boat.ahead * 1440;
  if (left <= gates.foot)
    return left === 1 ? 'Boarding, leaves in a minute' : `Boarding, leaves in ${left} minutes`;
  if (left < 60) return `Leaves in ${left} minutes`;
  if (boat.ahead) return 'Tomorrow';
  const hours = Math.floor(left / 60);
  return `Leaves in ${hours} h ${String(left % 60).padStart(2, '0')}`;
}
const arrow = (from, to) => {
  const icon = svg('svg', { class: 'arrow', 'aria-hidden': 'true' });
  icon.style.setProperty('--turn', headings[from + '-' + to] + 'deg');
  icon.append(svg('use', { href: '#arrow' }));
  return icon;
};

function row(boat) {
  const { from, to, day, leaves, via } = boat;
  const link = make(
    'a',
    { href: '#book' },
    make(
      'time',
      { datetime: `${day}T${clock(leaves)}`, 'data-lead': clock(leaves)[0] },
      clock(leaves),
    ),
    arrow(from, to),
    make('span', {}, ports[to].name),
  );
  link.addEventListener('click', () => link.hasAttribute('href') && choose(boat));
  const item = make('li', { 'data-line': lineOf(from, to) }, link, make('p', { 'data-note': '' }));
  item.dataset.boat = nameOf(boat);
  item.addEventListener('pointerenter', () => trace(boat));
  item.addEventListener('focusin', () => trace(boat));
  if (via.length) item.dataset.via = via.map((port) => ports[port].name).join(' and ');
  return item;
}

const nameOf = ({ from, day, leaves }) => [from, day, leaves].join(' ');
let boats = [];
function paintBoard(now) {
  boats = nextFrom(origin, now);
  const names = boats.map(nameOf);
  const old = [...rows.children].map((item) => item.dataset.boat);
  if (names.join() === old.join()) return notes(now);
  // The rows that stay are the same elements, so a focus or a half finished click stays with them.
  const swap = () => {
    for (const item of [...rows.children]) if (!names.includes(item.dataset.boat)) item.remove();
    rows.append(...boats.filter((boat) => !old.includes(nameOf(boat))).map(row));
    notes(now);
    trace(boats[0]);
  };
  const leaves = names.some((name) => old.includes(name));
  if (leaves && !matchMedia('(prefers-reduced-motion: reduce)').matches) roll(swap);
  else swap();
}
/** A boat has left, so every row grows into the place of the one above. Nothing covers the page. */
function roll(swap) {
  // The time leads: on a phone the first row breaks after it, and the rows below do not.
  const place = (item) => {
    const time = find('time', item);
    const { x, y, width } = time.getBoundingClientRect();
    return { x, y, width, size: parseFloat(getComputedStyle(time).fontSize) };
  };
  const before = new Map([...rows.children].map((item) => [item, place(item)]));
  swap();
  for (const item of rows.children) {
    const [link, note] = item.children;
    const from = before.get(item);
    const to = place(item);
    const late = { duration: 200, delay: 500, easing: 'ease-out', fill: 'backwards' };
    if (from?.width && to.width) {
      const box = link.getBoundingClientRect();
      const scale = from.size / to.size;
      const x = from.x - box.x - scale * (to.x - box.x);
      const y = from.y - box.y - scale * (to.y - box.y);
      link.animate(
        { transform: [`translate(${x}px, ${y}px) scale(${scale})`, 'none'] },
        { duration: 700, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' },
      );
    } else link.animate({ opacity: [0, 1] }, late);
    note.animate({ opacity: [0, 1] }, late);
  }
}
function notes(now) {
  for (const [index, item] of [...rows.children].entries()) {
    const boat = boats[index];
    // The gate has closed: the row still says when the boat leaves, but it leads nowhere.
    if (open(boat, now)) item.firstElementChild.href = '#book';
    else item.firstElementChild.removeAttribute('href');
    const via = item.dataset.via ? `, calls at ${item.dataset.via}` : '';
    const arrives = `Arrives ${clock(boat.arrives)}${via}`;
    const note = find('[data-note]', item);
    if (index === 0) {
      const book = make(
        'a',
        {
          'data-ui': 'button',
          href: '#book',
          'aria-label': `Book this boat, the ${clock(boat.leaves)} to ${ports[boat.to].name}`,
        },
        'Book this boat',
      );
      book.addEventListener('click', () => choose(boat));
      // Only the words change each minute, so a focused button keeps its focus.
      if (!note.querySelector('strong')) note.replaceChildren(make('strong'), make('span'), book);
      find('strong', note).textContent = wait(boat, now);
      find('span', note).textContent = `${arrives}. ${boat.boat}.`;
      if (!open(boat, now)) find('a', note)?.remove();
    } else if (boat.ahead)
      // For a later day the day matters more than the calls, and the note stays short.
      note.textContent = `Arrives ${clock(boat.arrives)}, ${boat.ahead > 1 ? dayLabel(boat.day) : 'tomorrow'}`;
    else note.textContent = arrives;
  }
}

/* The map ------------------------------------------------------------------------------------ */

const fleet = find('[data-boats]');
const paths = {
  'horta-madalena': ['channel', 1],
  'madalena-horta': ['channel', -1],
  'horta-roque': ['north', 1],
  'roque-horta': ['north', -1],
  'roque-velas': ['short', 1],
  'velas-roque': ['short', -1],
};
function trace(boat) {
  const stops = [boat.from, ...boat.via, boat.to];
  const lines = new Set(stops.slice(1).map((port, i) => paths[stops[i] + '-' + port][0]));
  for (const line of findAll('[data-line]', find('.lines')))
    line.toggleAttribute('data-active', lines.has(line.dataset.line));
}
rows.addEventListener('pointerleave', () => boats[0] && trace(boats[0]));

const hull = () => {
  const mark = svg('g', { class: 'hull' });
  mark.append(svg('path', { d: 'M-17-9H7L19 0 7 9H-17z' }));
  return mark;
};
const marks = { Garajau: hull(), Cagarra: hull() };
fleet.append(...Object.values(marks));

/** Where a boat is now: at sea between two calls, or tied up at the last one it made. */
function whereIs(name, now) {
  const today = sailings
    .filter((sailing) => sailing.boat === name && runsOn(sailing, now.day))
    .sort((a, b) => a.calls[0].leaves - b.calls[0].leaves);
  let port = today[0].calls[0].port;
  for (const { calls } of today) {
    for (const [index, stop] of calls.entries()) {
      if (index === 0) continue;
      const last = calls[index - 1];
      if (now.minute >= last.leaves && now.minute < stop.arrives)
        return {
          from: last.port,
          to: stop.port,
          part: (now.minute - last.leaves) / (stop.arrives - last.leaves),
          arrives: stop.arrives,
        };
      if (now.minute >= stop.arrives) port = stop.port;
    }
  }
  return { port };
}
/* Where each boat ties up: on the water beside the port, clear of its name, bow to the island. */
const berths = {
  Garajau: { horta: [252, 328, 180], madalena: [381, 326, 0] },
  Cagarra: { horta: [252, 396, 180], roque: [640, 330, 0], velas: [761, 188, 0] },
};
function place(mark, { from, to, port, part }, name) {
  if (port) {
    const [x, y, turn] = berths[name][port];
    return mark.setAttribute('transform', `translate(${x} ${y}) rotate(${turn})`);
  }
  const [id, direction] = paths[from + '-' + to];
  const path = find('#line-' + id);
  const along = (direction > 0 ? part : 1 - part) * path.getTotalLength();
  const here = path.getPointAtLength(along);
  const ahead = path.getPointAtLength(along + direction * 4);
  const behind = path.getPointAtLength(along - direction * 4);
  const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;
  mark.setAttribute(
    'transform',
    `translate(${here.x.toFixed(1)} ${here.y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
  );
}
function paintMap(now) {
  for (const [index, [name, mark]] of Object.entries(marks).entries()) {
    const spot = whereIs(name, now);
    place(mark, spot, name);
    const words = spot.port
      ? `${name} is in ${ports[spot.port].name}`
      : `${name} is on the way to ${ports[spot.to].name}, due ${clock(spot.arrives)}`;
    const line = find('[data-boat-status]').children[index].lastChild;
    if (line.textContent !== words) line.textContent = words;
  }
}

/* Booking ------------------------------------------------------------------------------------ */

const form = find('#booking');
const field = form.elements;
const legs = {
  out: {
    box: find('[data-leg="out"]'),
    date: field['date-out'],
    times: find('[data-times="out"]'),
    note: find('[data-boat-note="out"]'),
  },
  back: {
    box: find('[data-leg="back"]'),
    date: field['date-back'],
    times: find('[data-times="back"]'),
    note: find('[data-boat-note="back"]'),
  },
};
/* The boat on the ticket, and the one the visitor last had in mind. The page says when they differ. */
const picked = { out: null, back: null };
const asked = { out: null, back: null };
const isReturn = () => field.trip.value === 'return';
let writing = false;
const setValue = (input, value) => {
  if (input.value === String(value)) return;
  input.value = value;
  writing = true;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  writing = false;
};

function paintDestinations() {
  const keep = field.to.value;
  const reachable = Object.keys(ports).filter(
    (port) => headings[field.from.value + '-' + port] != null,
  );
  field.to.replaceChildren(
    ...reachable.map((port) =>
      make('option', { value: port }, `${ports[port].name}, ${ports[port].island}`),
    ),
  );
  field.to.value = reachable.includes(keep) ? keep : reachable[0];
}
const carrying = () => (field.vehicle.value ? 'vehicle' : count('bikes') ? 'bike' : 'foot');
/** Why a boat cannot be taken, for a sentence and for its card. Nothing if it can. */
function closed(boat, now, earliest) {
  const by = carrying();
  if (boat.day < now.day || (boat.day === now.day && boat.leaves <= now.minute))
    return ['has left', 'Has left'];
  if (!open(boat, now)) return ['has closed', `Closed at ${clock(boat.leaves - gates.foot)}`];
  if (!open(boat, now, by))
    return [
      `is closed to ${by}s, which board ${gates[by]} minutes before`,
      `${by === 'bike' ? 'Bikes' : 'Vehicles'} closed at ${clock(boat.leaves - gates[by])}`,
    ];
  if (boat.leaves <= earliest) return ['leaves before you arrive', 'Before you arrive'];
}
/** What to say when the boat on the ticket is not the one that was asked for. */
function swapped(which, list, now, earliest) {
  const wish = asked[which];
  const boat = picked[which];
  const day = legs[which].date.value;
  if (!wish || !day || (wish.day === day && wish.leaves === boat?.leaves)) return '';
  if (wish.day !== day)
    return (
      (wish.day < now.day ? 'That day is over.' : 'You leave later than that.') +
      (boat ? ` This is the ${clock(boat.leaves)} on ${dayLabel(day)}.` : '')
    );
  const same = list.find(({ leaves }) => leaves === wish.leaves);
  const why = same ? closed(same, now, earliest)[0] : 'does not run on Sundays';
  return `The ${clock(wish.leaves)} ${why}.` + (boat ? ` This is the ${clock(boat.leaves)}.` : '');
}
function paintTimes(which, now) {
  const { date, times, note } = legs[which];
  const [from, to] =
    which === 'out' ? [field.from.value, field.to.value] : [field.to.value, field.from.value];
  const list = date.value ? leaving(from, date.value, to) : [];
  const earliest =
    which === 'back' && picked.out && picked.out.day === date.value ? picked.out.arrives : -1;
  const usable = list.filter((boat) => !closed(boat, now, earliest));
  picked[which] = usable.find((boat) => boat.leaves === asked[which]?.leaves) ?? usable[0] ?? null;
  if (picked[which]) asked[which] ??= { day: date.value, leaves: picked[which].leaves };
  const words = swapped(which, list, now, earliest);
  if (note.textContent !== words) note.textContent = words;

  const key = JSON.stringify([from, to, date.value]);
  if (times.dataset.key !== key) {
    times.dataset.key = key;
    findAll('label, [data-none]', times).forEach((old) => old.remove());
    times.append(
      ...list.map((boat) =>
        make(
          'label',
          {},
          make('input', {
            'data-ui': 'radio',
            type: 'radio',
            name: 'boat-' + which,
            value: boat.leaves,
          }),
          make('span', {}, make('strong', {}, clock(boat.leaves)), make('small')),
        ),
      ),
      make('p', { 'data-none': '' }, 'No more boats that day. Choose a later date.'),
    );
  }
  find('[data-none]', times).hidden = usable.length > 0;
  for (const [index, card] of findAll('label', times).entries()) {
    const why = closed(list[index], now, earliest);
    card.hidden = !usable.length;
    find('input', card).disabled = !!why;
    find('input', card).checked = list[index] === picked[which];
    find('small', card).textContent = why ? why[1] : 'Arrives ' + clock(list[index].arrives);
  }
}

const party = [
  ['adults', 'adult', 'adults'],
  ['children', 'child', 'children'],
  ['toddlers', 'small child', 'small children'],
  ['bikes', 'bike', 'bikes'],
];
const signs = {
  adults: 'person',
  children: 'child',
  toddlers: 'toddler',
  bikes: 'bike',
  car: 'car',
};
const vehicles = { moto: 'motorcycle', car: 'car', van: 'long car or van' };
const limits = ({ name, max }) =>
  ({
    adults: 'Between 1 and 9 adults on one booking',
    bikes: `Between 0 and ${max} bikes, one for each person`,
    children: 'Between 0 and 9 children on one booking',
    toddlers: 'Between 0 and 9 small children on one booking',
  })[name];
const count = (name) => Math.max(0, Math.trunc(Number(field[name].value) || 0));

function paintTicket() {
  const from = field.from.value;
  const to = field.to.value;
  const fare = fares[lineOf(from, to)];
  const ways = isReturn() ? 2 : 1;
  const share = field.resident.checked ? 0.75 : 1;
  const each = {
    adults: Math.round(fare.adults * share),
    children: Math.round(fare.children * share),
    toddlers: 0,
    bikes: fare.bikes,
  };
  for (const name of ['adults', 'children', 'bikes'])
    find(`[data-each="${name}"]`).textContent = price(each[name]);
  const vehicle = field.vehicle.value;
  find('[data-each="vehicle"]').textContent = vehicle ? price(fare[vehicle]) : '';

  // A party that cannot travel has no price. The ticket says which number to look at instead.
  const wrong = party.map(([name]) => field[name]).find((input) => !input.validity.valid);
  const lines = wrong
    ? []
    : party
        .map(([name, one, many]) => [count(name), one, many, count(name) * each[name] * ways, name])
        .filter(([number]) => number > 0);
  if (vehicle && !wrong) lines.push([1, vehicles[vehicle], '', fare[vehicle] * ways, 'car']);
  const total = lines.reduce((sum, [, , , cost]) => sum + cost, 0);

  find('[data-ticket-to]').textContent = ports[to].name;
  find('[data-ticket-from]').textContent = ports[from].name;
  find('[data-ticket-arrow]').style.setProperty('--turn', headings[from + '-' + to] + 'deg');
  find('[data-ticket-legs]').replaceChildren(
    ...['out', ...(isReturn() ? ['back'] : [])].map((which) => {
      const boat = picked[which];
      const day = legs[which].date.value;
      const words = legs[which].note.textContent;
      return make(
        'div',
        {},
        make('dt', {}, which === 'out' ? 'Going' : 'Coming back'),
        make(
          'dd',
          {},
          make('strong', {}, boat ? clock(boat.leaves) : 'No boat'),
          make('span', {}, day ? dayLabel(day) : 'Choose a date'),
        ),
        ...(words ? [make('dd', { class: 'swapped' }, words)] : []),
      );
    }),
  );
  find('[data-ticket-lines]').replaceChildren(
    ...lines.map(([number, one, many, cost]) =>
      make(
        'tr',
        {},
        make('th', { scope: 'row' }, `${number} ${number === 1 ? one : many}`),
        make('td', {}, cost ? price(cost) : 'Free'),
      ),
    ),
    ...(wrong ? [make('tr', {}, make('th', { scope: 'row', colspan: 2 }, limits(wrong)))] : []),
  );
  find('[data-ticket-party]').replaceChildren(
    ...lines.flatMap(([number, , , , name]) =>
      Array.from({ length: number }, () => {
        // The symbols are 48 units square. A person needs less than half of the width.
        const sign = svg('svg', {
          class: 'picto',
          viewBox: name === 'bikes' || name === 'car' ? '0 0 48 48' : '13 0 22 48',
        });
        sign.append(svg('use', { href: '#' + signs[name], width: 48, height: 48 }));
        return sign;
      }),
    ),
  );
  find('[data-total]').textContent = wrong ? '–' : price(total);
  find('.ticket [data-ui="button"]').disabled =
    !!wrong || !picked.out || (isReturn() && !picked.back);
}
/** Places are held for two hours, or until the boat closes if that is sooner. */
function paintHold(now) {
  const boat = picked.out;
  const closes = boat && boat.leaves - gates[carrying()];
  const left = boat && (asDate(boat.day) - asDate(now.day)) / 60000 + closes - now.minute;
  find('[data-held-for]').textContent =
    boat && left < 120
      ? `Held until ${clock(closes)}, when the boat closes.`
      : 'Held for two hours.';
}

function refresh() {
  const now = quayNow();
  legs.back.box.hidden = !isReturn();
  legs.back.date.required = isReturn();
  legs.back.date.min = legs.out.date.value || now.day;
  if (isReturn() && legs.back.date.value < legs.back.date.min)
    setValue(legs.back.date, legs.back.date.min);
  // A bike needs somebody to push it up the ramp.
  if (field.adults.validity.valid && field.children.validity.valid) {
    field.bikes.max = count('adults') + count('children');
    if (count('bikes') > Number(field.bikes.max)) setValue(field.bikes, field.bikes.max);
  }
  paintTimes('out', now);
  if (isReturn()) paintTimes('back', now);
  paintTicket();
  paintHold(now);
}
/** A new day at the quay: no form may still offer the old one. */
let today;
function turnDay(now) {
  if (now.day === today) return;
  today = now.day;
  for (const { date } of Object.values(legs)) {
    date.min = today;
    date.max = addDays(today, 150);
    if (date.value && date.value < today) setValue(date, today);
  }
}
function choose(boat, own = true) {
  field.from.value = boat.from;
  paintDestinations();
  field.to.value = boat.to;
  setValue(legs.out.date, boat.day);
  asked.out = { day: boat.day, leaves: boat.leaves, own };
  asked.back = null;
  refresh();
}
form.addEventListener('input', (event) => {
  if (writing) return;
  const { name, value } = event.target;
  const [what, which] = name.split('-');
  if (name === 'from') paintDestinations();
  if (name === 'from' || name === 'to') asked.out = asked.back = null;
  if (what === 'boat')
    asked[which] = { day: legs[which].date.value, leaves: Number(value), own: true };
  // A boat that somebody chose is looked for on the new day too. One that was only first is not.
  if (what === 'date') asked[which] = asked[which]?.own ? { ...asked[which], day: value } : null;
  refresh();
});
find('[data-swap]').addEventListener('click', () => {
  const [from, to] = [field.from.value, field.to.value];
  field.from.value = to;
  paintDestinations();
  field.to.value = from;
  asked.out = asked.back = null;
  refresh();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  // A gate may have closed since the ticket was drawn. Then the ticket says so and nothing is held.
  const boatsOf = () => JSON.stringify(picked);
  const before = boatsOf();
  refresh();
  if (boatsOf() !== before) return;
  const letters = 'ACDEFHJKLMNPRTUVWXY3479';
  const pick = crypto.getRandomValues(new Uint32Array(6));
  const code = Array.from(pick, (value) => letters[value % letters.length]).join('');
  find('[data-held-code]').textContent = code.slice(0, 3) + ' ' + code.slice(3);
  find('[data-held-text]').textContent =
    `${ports[picked.out.from].name} to ${ports[picked.out.to].name}, ${dayLabel(picked.out.day)} at ${clock(picked.out.leaves)}. ${find('[data-total]').textContent} to pay.`;
  find('#held').showModal();
});

/* The printed timetable marks the next boat from each port. */
const columns = [
  ['t-channel', 0, 'horta', 'madalena'],
  ['t-channel', 2, 'madalena', 'horta'],
  ['t-east', 0, 'horta', 'velas'],
  ['t-west', 0, 'velas', 'horta'],
];
function paintTimetable(now) {
  for (const [table, column, from, to] of columns) {
    const next = leaving(from, now.day, to).find((boat) => boat.leaves > now.minute);
    for (const { cells } of findAll(`[aria-labelledby="${table}"] tbody tr`)) {
      const cell = cells[column];
      const isNext = !!next && cell.textContent.trim().startsWith(clock(next.leaves));
      cell.toggleAttribute('data-next', isNext);
      if (isNext) cell.setAttribute('aria-current', 'time');
      else cell.removeAttribute('aria-current');
    }
  }
}

/* Start -------------------------------------------------------------------------------------- */

const now = quayNow();
turnDay(now);
for (const input of findAll('input[name="origin"]')) {
  if (input.checked) origin = input.value;
  input.addEventListener('change', () => {
    origin = input.value;
    find('[data-origin]').textContent = ports[origin].name;
    paintBoard(quayNow());
  });
}
paintBoard(now);
paintMap(now);
choose(boats.find((boat) => open(boat, now)) ?? boats[0], false);
findAll('[data-needs-js]').forEach((part) => part.removeAttribute('hidden'));
root.dataset.ready = '';
enhance();

function tick() {
  const time = quayNow();
  const face = clock(Math.floor(time.minute));
  const display = find('[data-clock]');
  if (display.textContent !== face) {
    display.textContent = face;
    display.dateTime = face;
    turnDay(time);
    paintBoard(time);
    paintTimetable(time);
    refresh();
  }
  paintMap(time);
}
tick();
setInterval(tick, 1000);
