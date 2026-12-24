import { enhance, notify, reportProblems } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../packages/core/src/theme.js';
import {
  check,
  cost,
  dates,
  days,
  first,
  hoursOf,
  length,
  people,
  rules,
  shifts,
  times,
} from './plan.js';

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const euro = (value, digits = 0) =>
  '€' +
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const numbers = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const nameOf = (id) => people.find((person) => person.id === id).name;
const short = (key) => `${shifts[key].from}–${shifts[key].to}`;

/* ---------- the week ---------- */
const week = $('#week');
let plan = structuredClone(first);
let set = { ...rules };

/** The week and the rules are kept in this browser until somebody starts again. */
const store = 'turno';
function read() {
  let kept;
  try {
    kept = JSON.parse(localStorage.getItem(store));
  } catch {
    // What cannot be read is not there.
  }
  // Somebody can have kept a week of other people or other shifts.
  const isPlan = people.every(({ id }) => {
    const days = kept?.plan?.[id];
    return days?.length === 7 && days.every((shift) => shift === '' || shift in shifts);
  });
  if (isPlan) plan = Object.fromEntries(people.map(({ id }) => [id, kept.plan[id]]));
  for (const name of Object.keys(rules))
    if (Number.isFinite(kept?.set?.[name])) set[name] = kept.set[name];
}
const isFirst = () => JSON.stringify([plan, set]) === JSON.stringify([first, rules]);
function keep() {
  try {
    if (isFirst()) localStorage.removeItem(store);
    else localStorage.setItem(store, JSON.stringify({ plan, set }));
  } catch {
    // The week lasts as long as the page.
  }
}

/** Every day of the table becomes a button with the shifts to choose from. */
function openWeek() {
  for (const row of week.querySelectorAll('tbody tr'))
    for (const cell of row.querySelectorAll('[data-day]')) {
      const id = `shift-${row.dataset.person}-${cell.dataset.day}`;
      const rowOf = (key) =>
        `<button type="button" role="menuitemradio" aria-checked="false" data-value="${key}">${key ? `${shifts[key].name}, ${short(key)}` : 'Day off'}</button>`;
      cell.innerHTML =
        `<div data-fui="dropdown"><button type="button" class="slot" data-indicator="none" popovertarget="${id}" aria-haspopup="menu"></button>` +
        `<div id="${id}" popover="auto" role="menu" data-part="panel" aria-label="${days[cell.dataset.day]}, ${nameOf(row.dataset.person)}">` +
        `${[...Object.keys(shifts), ''].map(rowOf).join('')}</div></div>`;
    }
}
const few = 3;
let everything = false;
function show() {
  keep();
  $('#again').hidden = isFirst();
  for (const [name, value] of Object.entries(set)) {
    const field = $('#rules').elements[name];
    if (Number(field.value) !== value) field.value = value;
  }
  const problems = check(plan, set);
  const broken = new Set(
    problems.filter(({ kind }) => kind === 'rest').map(({ person, day }) => person + day),
  );
  let hours = 0;
  for (const { id } of people) {
    const row = week.querySelector(`[data-person="${id}"]`);
    for (const [day, key] of plan[id].entries()) {
      const cell = row.querySelector(`[data-day="${day}"]`);
      if (key) cell.dataset.shift = key;
      else delete cell.dataset.shift;
      cell.toggleAttribute('data-broken', broken.has(id + day));
      const slot = cell.querySelector('.slot');
      slot.innerHTML = key
        ? `<span class="shift">${short(key)}</span>`
        : '<span class="free" aria-hidden="true">Off</span>';
      slot.setAttribute(
        'aria-label',
        `${nameOf(id)}, ${days[day]}: ${key ? short(key) : 'off'}${broken.has(id + day) ? ', too little rest' : ''}`,
      );
      for (const choice of cell.querySelectorAll('[role="menuitemradio"]'))
        choice.setAttribute('aria-checked', String(choice.dataset.value === key));
    }
    row.querySelector('.sum').textContent = hoursOf(plan[id]);
    hours += hoursOf(plan[id]);
  }
  $('#hours').textContent = hours;
  $('#wages').textContent = euro(cost(plan));

  const list = $('#problems');
  list.replaceChildren(
    ...problems.slice(0, everything ? undefined : few).map(({ text, fix }) => {
      const line = document.createElement('div');
      const words = document.createElement('p');
      words.textContent = text;
      line.append(words);
      if (fix) {
        const button = document.createElement('button');
        Object.assign(button, { type: 'button', textContent: fix.label });
        Object.assign(button.dataset, { fui: 'button', variant: 'secondary', size: 'sm' });
        button.addEventListener('click', () => {
          change(fix.plan);
          $('#send').focus();
        });
        line.append(button);
      }
      return line;
    }),
  );
  if (!problems.length)
    list.innerHTML = `<p data-good>Nobody has less than ${set.rest} hours of rest or works more than ${set.hours}, and there are enough people every day.</p>`;
  else if (problems.length > few && !everything) {
    const more = document.createElement('button');
    Object.assign(more, { type: 'button', textContent: `Show ${problems.length - few} more` });
    Object.assign(more.dataset, { fui: 'button', appearance: 'frameless' });
    more.addEventListener('click', () => {
      everything = true;
      show();
      // The keyboard goes on where the new ones begin.
      [...list.querySelectorAll('button')]
        .find((button) => button.closest('#problems > :nth-child(n + 4)'))
        ?.focus({ preventScroll: true });
    });
    list.append(more);
  }
  const count = problems.length;
  $('#verdict').textContent =
    `With these rules, the week above has ${numbers[count] ?? count} problem${count === 1 ? '' : 's'}.`;

  for (const row of $('#wage-table').tBodies[0].rows) {
    const { id, wage } = people.find((person) => person.id === row.dataset.person);
    row.cells[1].textContent = plan[id].filter(Boolean).length;
    row.cells[2].textContent = hoursOf(plan[id]);
    row.cells[4].textContent = euro(hoursOf(plan[id]) * wage, 2);
  }
  showPhone();
}
function showPhone() {
  const id = $('[name="who"]:checked').value;
  const total = hoursOf(plan[id]);
  $('#phone').innerHTML =
    `<h3>${nameOf(id).split(' ')[0]}, this is your week</h3><ul role="list" class="days">` +
    plan[id]
      .map(
        (key, day) =>
          `<li${key ? '' : ' data-off'}><span>${days[day]}, January ${dates[day]}</span><span>${key ? times(key) : 'Off'}</span></li>`,
      )
      .join('') +
    `<li><span>In all</span><span>${total} hours</span></li></ul>`;
}
function change(next, nextSet = set, message = 'Schedule changed') {
  const before = [plan, set];
  [plan, set] = [next, nextSet];
  show();
  notify(message, {
    id: 'change',
    action: {
      label: 'Undo',
      onClick: () => {
        [plan, set] = before;
        show();
      },
    },
  });
}

if (week) {
  read();
  openWeek();
}
enhance();

if (week) {
  week.addEventListener('fui:dropdown-select', ({ target, detail }) => {
    const { day } = target.closest('[data-day]').dataset;
    const { person } = target.closest('[data-person]').dataset;
    if (plan[person][day] === detail.value) return;
    change({
      ...plan,
      [person]: plan[person].map((key, index) => (index === Number(day) ? detail.value : key)),
    });
  });
  // Left and right walk through the days, as the week is written.
  week.addEventListener('keydown', (event) => {
    if (!event.target.matches('.slot[aria-expanded="false"]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const slots = [...week.querySelectorAll('.slot')].filter((slot) => slot.checkVisibility());
    const step = (event.key === 'ArrowRight') === (getComputedStyle(week).direction === 'ltr');
    slots[slots.indexOf(event.target) + (step ? 1 : -1)]?.focus();
    event.preventDefault();
  });
  const pick = (value) => {
    for (const cell of week.querySelectorAll('[data-day]'))
      cell.toggleAttribute('data-now', cell.dataset.day === value);
  };
  $('.pick-day').addEventListener('change', ({ target }) => pick(target.value));
  pick('0');
  $('#send').addEventListener('click', () => {
    const { length: count } = people.filter(({ id }) => hoursOf(plan[id]));
    const words = `${numbers[count]} phone${count === 1 ? '' : 's'} would ring now`;
    notify(words[0].toUpperCase() + words.slice(1), {
      description: 'This is an example, so nothing was sent.',
    });
  });
  for (const input of document.querySelectorAll('[name="who"]'))
    input.addEventListener('change', showPhone);
  $('#rules').addEventListener('submit', (event) => event.preventDefault());
  $('#rules').addEventListener('input', ({ target }) => {
    if (!target.validity.valid || target.value === '') return;
    set = { ...set, [target.name]: Number(target.value) };
    show();
  });
  $('#again').addEventListener('click', () => {
    everything = false;
    change(structuredClone(first), { ...rules }, 'The first schedule and its rules are back');
    $('#send').focus();
  });
  $('#download').addEventListener('click', () => {
    const lines = [['Name', 'Shifts', 'Hours', 'An hour', 'Wages']];
    for (const { id, name, wage } of people) {
      const worked = plan[id].reduce((sum, key) => sum + length(key), 0);
      lines.push([
        name,
        plan[id].filter(Boolean).length,
        worked,
        wage.toFixed(2),
        (worked * wage).toFixed(2),
      ]);
    }
    // The mark in front tells spreadsheet programs that names can have accents.
    const file = new Blob(['\ufeff' + lines.map((line) => line.join(',')).join('\r\n')], {
      type: 'text/csv',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'turno-january-11-to-17.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  show();
}

/* ---------- light and dark ---------- */
const mode = $('[data-mode]');
const isDark = () =>
  root.dataset.theme === 'dark' ||
  (root.dataset.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
const showMode = (value) => {
  root.dataset.theme = value;
  mode.setAttribute('aria-pressed', String(isDark()));
};
showMode(readAppearance());
watchAppearance(showMode);
mode.addEventListener('click', () => {
  saveAppearance(isDark() ? 'light' : 'dark');
});

/* ---------- pricing ---------- */
const price = $('#price');
if (price) {
  const update = () => {
    const count = Number(price.elements.people.value);
    const yearly = price.elements.period.value === 'year';
    const month = count > 5 ? count * 2 : 0;
    $('#total').textContent = euro(yearly ? month * 10 : month);
    $('#per').textContent = yearly ? 'a year' : 'a month';
    $('#because').textContent = !month
      ? 'Up to five people, Turno is free.'
      : yearly
        ? `${count} people at €2 each, for ten months instead of twelve.`
        : `${count} people at €2 each.`;
  };
  price.addEventListener('input', update);
  price.addEventListener('submit', (event) => event.preventDefault());
  update();
}

/* ---------- what is new ---------- */
const kinds = $('#kinds');
if (kinds) {
  const asked = new URLSearchParams(location.search).get('show');
  const start = kinds.querySelector(`[value="${CSS.escape(asked ?? '')}"]`);
  if (start) start.checked = true;
  const update = () => {
    const { value } = kinds.querySelector(':checked');
    for (const item of document.querySelectorAll('#log li'))
      item.hidden = Boolean(value) && item.dataset.kind !== value;
    history.replaceState(null, '', (value ? `?show=${value}` : location.pathname) + location.hash);
  };
  kinds.addEventListener('change', update);
  if (start && asked) update();
}

/* ---------- sign up ---------- */
const form = $('#start');
if (form) {
  form.addEventListener('input', () => {
    const count = Number(form.elements.team.value);
    $('#team-price').textContent =
      count > 5
        ? `€${count * 2} a month for ${count} people. The first month is free.`
        : 'Free, for as long as you are five or fewer.';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!reportProblems(form)) return;
    const { cafe, email } = form.elements;
    $('#start-title').textContent = 'Look in your email';
    $('#start-deck').textContent =
      `A link for ${cafe.value} would now be on its way to ${email.value}. This is an example, so nothing was sent.`;
    form.closest('.sheet').remove();
    const back = document.createElement('a');
    Object.assign(back, { href: '../#plan', textContent: 'Go to the example schedule' });
    Object.assign(back.dataset, { fui: 'button', size: 'lg' });
    $('#start-deck').after(back);
    $('#start-title').focus();
  });
}
