/* What every page of Norte shares: markup, marks, words for days, messages, menus and the shell. */
import { enhance, notify, whenReady } from '../../../packages/core/src/index.js';
import {
  change,
  cycle,
  daysUntil,
  estimates,
  follow,
  fromIso,
  isoDay,
  labels,
  people,
  personOf,
  priorities,
  projects,
  reset,
  states,
  taskOf,
  waiting,
  workday,
} from './data.js';

/** Where Norte starts, from whichever page of it this is. */
export const home = document.querySelector('#shell [data-fui="brand"]').href;
export const taskAt = (id) => `${home}work/?id=${id}`;

/* Markup. Everything put into html`` is escaped, unless it was made by html`` itself. */
class Markup {
  constructor(text) {
    this.text = text;
  }
}
const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const safe = (value) => {
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(safe).join('');
  if (value === undefined || value === null || value === false) return '';
  return String(value).replace(/[&<>"]/g, (mark) => marks[mark]);
};
export const html = (strings, ...values) =>
  new Markup(strings.reduce((all, text, i) => all + safe(values[i - 1]) + text));
export const fill = (element, markup) => {
  element.innerHTML = safe(markup);
};
export const textOf = (markup) => safe(markup);
/** For what the editor made. It knows no other marks than its own, and reads this the same way. */
export const written = (text) => new Markup(text ?? '');
export const find = (selector, root = document) => root.querySelector(selector);
export const icon = (name) =>
  html`<span data-fui="icon" data-icon="${name}" aria-hidden="true"></span>`;

/* Marks. The words that go with them are always beside them or in the name of their button. */

/** A gauge: the higher the water, the sooner it has to be done. */
export const priorityMark = (priority) =>
  html`<span
    data-fui="meter"
    data-variant="upright"
    ${priority === 4 && 'data-tone=danger'}
    style="--fui-meter-fill: ${[0, 29, 57, 100, 100][priority]}"
    aria-hidden="true"
  ></span>`;

/** A ring that closes with the parts of the task. One without parts is halfway. */
export function stateMark(state, parts = []) {
  if (state !== 'doing')
    return icon({ next: 'circle', later: 'circle-dashed', done: 'circle-check-solid' }[state]);
  const share = parts.length
    ? Math.round((parts.filter(({ done }) => done).length / parts.length) * 100) / 100
    : 0.5;
  return html`<progress
    data-fui="progress"
    data-layout="ring"
    data-size="sm"
    value="${share}"
    aria-hidden="true"
    style="--fui-progress-value: ${share}"
  ></progress>`;
}
export const labelMark = (label) =>
  html`<span data-fui="badge" data-dot data-size="sm" class="label" data-label="${label}"
    >${labels[label]}</span
  >`;
/** A dot in the color of a label, for a place that has its name beside it. */
export const labelDot = (label) =>
  html`<span data-fui="badge" data-dot data-label="${label}" aria-hidden="true"></span>`;
export const avatar = (person) =>
  person
    ? html`<span data-fui="avatar" aria-hidden="true">${person.initials}</span>`
    : html`<span data-fui="avatar" class="nobody" aria-hidden="true"></span>`;

/* Words for numbers and days. */
const locale = 'en-US';
const short = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
const far = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
const long = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
const weekdays = new Intl.DateTimeFormat(locale, { weekday: 'long' });
export const count = (value, one, many = one + 's') => value + ' ' + (value === 1 ? one : many);
export const estimateWords = (days) =>
  !days ? '' : days === 0.5 ? '½ day' : count(days, 'day').replace(' ', '\u00a0');
/** All of them together, like 12½ days. */
export const sumWords = (list) => {
  const sum = list.reduce((total, { estimate }) => total + (estimate || 0), 0);
  if (!sum || sum === 0.5) return sum ? '½ day' : '';
  return Math.floor(sum) + (sum % 1 ? '½' : '') + (sum === 1 ? ' day' : ' days');
};
/** Close days have a name and the others a date. */
export function dayWords(day) {
  if (!day) return '';
  const left = daysUntil(day);
  if (left === 0) return 'Today';
  if (left === 1) return 'Tomorrow';
  if (left === -1) return 'Yesterday';
  return shortDay(day);
}
/** The year is only said where the day alone could be of two of them. */
export const shortDay = (day) =>
  (Math.abs(daysUntil(day)) < 300 ? short : far).format(fromIso(day));
export const longDay = (day) => long.format(fromIso(day));
export const weekdayOf = (day) => weekdays.format(fromIso(day));
const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
/** Today has hours, and the days before it have names. */
export function whenWords(at) {
  if (Date.now() - at < 60_000) return 'Just now';
  const day = isoDay(at);
  return daysUntil(day) === 0 ? clock.format(at) : dayWords(day);
}
/** Days of work, to the half: 16½. */
export const halves = (days) => {
  const round = Math.round(days * 2) / 2;
  return round === 0.5 ? '½' : Math.floor(round) + (round % 1 ? '½' : '');
};
export const daysOf = (days) => {
  const words = halves(days);
  return `${words} ${words === '1' || words === '½' ? 'day' : 'days'}`;
};

/* Messages, and the way back. There is one message about changes at a time. */
const region = find('#messages');
const past = [];
export function say(message, options) {
  return notify(region, message, { id: 'norte', ...options });
}
/** Copies the way to a task, and says whether it worked. */
export async function copyLink(id) {
  try {
    await navigator.clipboard.writeText(taskAt(id));
    say('Link copied');
  } catch {
    say('The browser did not allow copying. Copy the address of its page instead.', {
      tone: 'danger',
    });
  }
}
const listeners = new Set();
/** Called after every change, whoever made it. */
export const onChange = (run) => listeners.add(run);
export const changed = () => listeners.forEach((run) => run());
export function did(message, undo) {
  if (!undo) return changed();
  const step = () => {
    past.splice(past.indexOf(step), 1);
    undo();
    changed();
  };
  past.push(step);
  changed();
  say(message, { action: { label: 'Undo', onClick: step } });
}
export function undoLast() {
  const step = past.at(-1);
  if (!step) return say('Nothing to undo');
  step();
  say('Undone');
}

/* What a task can be given. Every menu of the app is made from this. */
const dueChoices = [
  [workday(0), 'Today'],
  [workday(1), daysUntil(workday(1)) === 1 ? 'Tomorrow' : weekdayOf(workday(1))],
  [workday(5), 'In a week'],
  [cycle.end, 'End of the cycle'],
  ['', 'No date'],
];
export const fields = {
  state: {
    label: 'State',
    keys: 'S',
    choices: () =>
      Object.entries(states).map(([value, words]) => ({ value, words, mark: stateMark(value) })),
  },
  person: {
    label: 'Person',
    keys: 'A',
    choices: () => [
      ...people.map((person) => ({
        value: person.id,
        words: person.name,
        mark: avatar(person),
      })),
      { value: '', words: 'Nobody', mark: avatar() },
    ],
  },
  priority: {
    label: 'Priority',
    keys: 'P',
    read: Number,
    choices: () =>
      [4, 3, 2, 1, 0].map((value) => ({
        value,
        words: priorities[value],
        mark: priorityMark(value),
      })),
  },
  labels: {
    label: 'Labels',
    keys: 'L',
    many: true,
    choices: () =>
      Object.entries(labels).map(([value, words]) => ({
        value,
        words,
        mark: labelDot(value),
      })),
  },
  estimate: {
    label: 'Estimate',
    keys: 'E',
    read: Number,
    choices: () => [
      ...estimates.map((value) => ({ value, words: estimateWords(value) })),
      { value: 0, words: 'No estimate' },
    ],
  },
  due: {
    label: 'Due',
    keys: 'D',
    choices: () =>
      dueChoices.map(([value, words]) => ({
        value,
        words,
        note: value && shortDay(value),
      })),
  },
  project: {
    label: 'Project',
    choices: () => [
      ...Object.entries(projects).map(([value, { name }]) => ({ value, words: name })),
      { value: '', words: 'No project' },
    ],
  },
  cycle: {
    label: 'Cycle',
    read: (value) => value === 'true',
    choices: () => [
      { value: true, words: `Cycle ${cycle.number}`, note: `until ${shortDay(cycle.end)}` },
      { value: false, words: 'Not planned' },
    ],
  },
};
/** The words for what a task has now. */
export function valueWords(name, task) {
  if (name === 'due') return dayWords(task.due) || 'No date';
  if (name === 'labels') return task.labels.map((label) => labels[label]).join(', ') || 'No labels';
  const found = fields[name].choices().find(({ value }) => value === task[name]);
  return found?.words ?? '';
}
/** The rows of a menu, with a check where all these tasks agree. */
export function choices(name, list) {
  const { many, choices } = fields[name];
  let seen = false;
  return choices().map(({ value, words, mark, note }) => {
    let now =
      list.length > 0 &&
      list.every((task) => (many ? task[name].includes(value) : task[name] === value));
    // Two names can stand for one day, and one of them is enough.
    if (!many && now) [now, seen] = [!seen, true];
    return html`<button
      type="button"
      role="${many ? 'menuitemcheckbox' : 'menuitemradio'}"
      aria-checked="${String(now)}"
      data-value="${name}:${value}"
      data-text="${words}"
      ${many && 'data-keep-open'}
    >
      ${mark && html`<span class="mark">${mark}</span>`}${words}${note && html`<span data-part="shortcut">${note}</span>`}
    </button>`;
  });
}

/** Our calendar, with the days that are asked for most under it. */
const dayPanel = (id, value) =>
  html`<div data-fui="calendar" data-size="sm" data-full-width>
      <div data-part="fields">
        <div>
          <label for="${id}-day">Due</label>
          <input data-fui="input" type="date" id="${id}-day" value="${value}" />
        </div>
      </div>
      <div data-part="presets" role="group" aria-label="Often">
        ${dueChoices
          .filter(([day]) => day)
          .map(
            ([day, words]) => html`<button type="button" data-preset="${day}">${words}</button>`,
          )}
      </div>
      <div data-part="month"></div>
    </div>
    <button
      type="button"
      data-fui="button"
      data-variant="ghost"
      data-size="sm"
      data-full-width
      data-no-day
      ${!value && 'disabled'}
    >
      No date
    </button>`;

/**
 * The button and the menu for one thing that a task has. The menu is filled when it opens. The days
 * have a calendar in place of a menu.
 */
export function menu(
  name,
  id,
  { face, words, size = 'sm', variant = 'ghost', tab, end, seen, reads, draft },
) {
  const { label, keys } = fields[name];
  const day = name === 'due';
  return html`<div
    data-fui="${day ? 'popover' : 'dropdown'}"
    ${day && 'data-narrow=sheet'}
    ${end && 'data-align=end'}
    ${draft ? html`data-draft="${name}"` : html`data-field="${name}"`}
  >
    <button
      type="button"
      ${tab === false && 'tabindex=-1'}
      data-fui="button"
      data-variant="${variant}"
      data-size="${size}"
      data-indicator="none"
      popovertarget="${name}-${id}"
      aria-haspopup="${day ? 'dialog' : 'menu'}"
      ${keys && !draft && html`aria-keyshortcuts="${keys}"`}
      ${!seen && !reads && html`aria-label="${label}${words && ': ' + words}"`}
    >
      ${(seen || reads) && html`<span class="unseen">${label}: ${seen && words}</span>`}${face}
    </button>
    <div
      id="${name}-${id}"
      popover="auto"
      data-part="${day ? 'surface' : 'panel'}"
      role="${day ? 'dialog' : 'menu'}"
      aria-label="${label}"
    ></div>
  </div>`;
}
/* Which tasks a menu is about. The page knows, and a new task is one that is not in the list yet. */
const about = { of: () => [], draft: () => undefined };
export const setAbout = (more) => Object.assign(about, more);
export const subject = () => about.now ?? [];
export const setSubject = (ids) => (about.now = ids);
document.addEventListener(
  'beforetoggle',
  ({ target, newState }) => {
    const field = target.parentElement?.closest('[data-field], [data-draft]');
    if (newState !== 'open' || !field || target.parentElement !== field) return;
    const name = field.dataset.field ?? field.dataset.draft;
    const list = field.dataset.draft ? [about.draft()] : (about.now = about.of(field)).map(taskOf);
    if (name !== 'due') return fill(target, choices(name, list));
    const [{ due }] = list;
    fill(target, dayPanel(target.id, list.every((task) => task.due === due) ? due : ''));
  },
  true,
);
// It opens on what is true now, not on its first row.
document.addEventListener(
  'toggle',
  ({ target, newState }) => {
    if (newState !== 'open' || !target.parentElement?.matches('[data-field], [data-draft]')) return;
    find(
      '[role="menuitemradio"][aria-checked="true"], [data-part="days"] [tabindex="0"]',
      target,
    )?.focus({ preventScroll: true });
  },
  true,
);
const give = (field, choice) => {
  if (field.dataset.draft) return about.give(choice);
  choose(about.now, choice);
};
document.addEventListener('fui:dropdown-select', ({ target, detail }) => {
  const field = target.closest('[data-field], [data-draft]');
  if (field && detail.value) give(field, detail.value);
});
const giveDay = (field, day) => {
  find('[popover]', field).hidePopover();
  give(field, 'due:' + day);
};
document.addEventListener('change', ({ target }) => {
  const field = target.closest('[data-fui="calendar"]')?.closest('[data-field], [data-draft]');
  if (field && target.value) giveDay(field, target.value);
});
document.addEventListener('click', ({ target }) => {
  const field = target.closest('[data-no-day]')?.closest('[data-field], [data-draft]');
  if (field) giveDay(field, '');
});

const quoted = (task) => `“${task.title}”`;
/** Give these tasks a value from a menu, and say what happened. */
export function choose(ids, choice, extra) {
  const [name, raw] = [choice.slice(0, choice.indexOf(':')), choice.slice(choice.indexOf(':') + 1)];
  const { many, read = String } = fields[name];
  const value = read(raw);
  const list = ids.map(taskOf).filter(Boolean);
  if (!list.length) return;
  if (many) {
    const off = list.every((task) => task[name].includes(value));
    const undo = change(ids, (task) => ({
      [name]: off
        ? task[name].filter((other) => other !== value)
        : [...new Set([...task[name], value])],
    }));
    return did(
      `${labels[value]} ${off ? 'taken off' : 'added to'} ${list.length === 1 ? quoted(list[0]) : count(list.length, 'task')}`,
      undo,
    );
  }
  if (list.every((task) => task[name] === value)) return;
  const subject = list.length === 1 ? quoted(list[0]) : count(list.length, 'task');
  const be = list.length === 1 ? 'is' : 'are';
  const words = {
    state: () =>
      value === 'done' ? `${subject} ${be} done` : `${subject} moved to ${states[value]}`,
    person: () =>
      value ? `${personOf({ person: value }).first} has ${subject}` : `Nobody has ${subject} now`,
    priority: () =>
      `${subject} ${be} ${priorities[value].toLowerCase()}`.replace(
        'no priority',
        'without a priority',
      ),
    estimate: () =>
      value
        ? `${subject} ${list.length === 1 ? 'takes' : 'take'} ${estimateWords(value)}`
        : `${subject} ${be} without an estimate`,
    due: () =>
      value
        ? `${subject} ${be} due ${dayWords(value).replace(/^[TY]/, (letter) => letter.toLowerCase())}`
        : `${subject} ${be} without a date`,
    project: () =>
      value
        ? `${subject} ${list.length === 1 ? 'belongs' : 'belong'} to “${projects[value].name}”`
        : `${subject} ${list.length === 1 ? 'belongs' : 'belong'} to no project`,
    cycle: () =>
      value
        ? `${subject} ${be} in this cycle`
        : `${subject} ${list.length === 1 ? 'waits' : 'wait'} for another cycle`,
  }[name]();
  did(words, change(ids, { ...extra, [name]: value }));
}

/**
 * What someone is still typing: a new task or a comment. It outlives a dialog that closes, another
 * page and a reload, until it is sent or thrown away.
 */
const draftsKey = 'norte-drafts';
export function draftOf(name) {
  try {
    return JSON.parse(sessionStorage.getItem(draftsKey))?.[name];
  } catch {
    return undefined;
  }
}
export function keepDraft(name, value) {
  try {
    const all = JSON.parse(sessionStorage.getItem(draftsKey)) ?? {};
    sessionStorage.setItem(draftsKey, JSON.stringify({ ...all, [name]: value || undefined }));
  } catch {
    // It holds for as long as the page is open.
  }
}

/* The shell: theme, folding, counts. */
const themeKey = 'norte-theme';
function paint(theme) {
  document.documentElement.dataset.theme = theme;
  for (const item of document.querySelectorAll('[data-theme-value]'))
    item.setAttribute('aria-checked', String(item.dataset.themeValue === theme));
}
export function setTheme(theme) {
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // The choice holds for this page.
  }
  paint(theme);
}
paint(document.documentElement.dataset.theme);
addEventListener('storage', ({ key, newValue }) => {
  if (key === themeKey && newValue) paint(newValue);
});
document.addEventListener('click', ({ target }) => {
  const item = target.closest('[data-theme-value]');
  if (item) setTheme(item.dataset.themeValue);
  if (target.closest('[data-reset]')) startOver();
});
export function startOver() {
  reset();
  try {
    // The numbers of the tasks begin again too, so a comment would come to another one.
    sessionStorage.removeItem(draftsKey);
  } catch {
    // Nothing was kept.
  }
  past.length = 0;
  changed();
  say('Everything is as it was at first');
}
const paintInbox = () => {
  const count = find('#shell-menu a:has([data-icon="inbox"]) [data-part="count"]');
  count.textContent = waiting().length || '';
  count.hidden = !waiting().length;
};
listeners.add(paintInbox);
paintInbox();
follow(changed);
const shell = find('#shell');
export const fold = () => find('[data-sidebar-toggle]', shell).click();
/* On a phone the page scrolls, so the bar of the browser can go. On a desk the sheet does. */
const narrow = matchMedia('(width < 64rem)');
const setScroll = () => {
  if (narrow.matches) shell.dataset.scroll = 'page';
  else delete shell.dataset.scroll;
};
setScroll();
narrow.addEventListener('change', setScroll);

export const isTyping = (target) =>
  !!target.closest?.(
    'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable]',
  );
// After the page has drawn its lists, so that everything in them starts together.
queueMicrotask(() => {
  enhance();
  // A chart comes with a file of its own. On a slow line the page is shown without waiting for it.
  const patience = new Promise((resolve) => setTimeout(resolve, 200));
  void Promise.race([whenReady(find('#main')), patience]).then(() => {
    document.documentElement.dataset.filled = '';
  });
});
