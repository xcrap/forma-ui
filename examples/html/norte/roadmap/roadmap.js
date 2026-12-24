/*
  The roadmap: projects as bars over weeks. A bar fills up as its tasks are done, so one that stops
  short of the line of today is behind, and how far is how much it is behind.
*/
import {
  addDays,
  cycle,
  daysUntil,
  fromIso,
  moveProject,
  people,
  projectOf,
  projects,
  today,
} from '../data.js';
import {
  avatar,
  count,
  daysOf,
  did,
  fill,
  find,
  home,
  html,
  onChange,
  shortDay,
  stateMark,
  taskAt,
  textOf,
} from '../norte.js';
import { setPage } from '../shell.js';

const root = find('#roadmap');
const month = new Intl.DateTimeFormat('en-US', { month: 'long' });
const params = () => new URLSearchParams(location.search);
/* The cycle starts on the Monday of last week. */
const monday = addDays(7, cycle.start);
const zooms = { month: { weeks: 6, before: 1 }, quarter: { weeks: 13, before: 4 } };

const weekWords = (weeks) => (weeks === 1 ? 'a week' : `${weeks} weeks`);
/** How it goes: what is done, against the time that went by. */
function standing({ start, end, share, days }) {
  if (share === 1) return { words: 'Done' };
  if (start > today) return { words: `Starts ${shortDay(start)}`, later: true };
  const late = -daysUntil(addDays(Math.round(share * days), start));
  if (end < today) return { words: 'Should be done', behind: true };
  if (late < 5) return { words: 'On time' };
  return { words: `${weekWords(Math.max(1, Math.round(late / 7)))} behind`, behind: true };
}
const capital = (words) => words[0].toUpperCase() + words.slice(1);

function details(project, state) {
  const { id, name, goal, lead, start, end, share, left, list } = project;
  const who = people.find((person) => person.id === lead);
  const open = list.filter((task) => task.state !== 'done');
  return html`<header>
      <h2>${name}</h2>
      <p>${goal}</p>
    </header>
    <dl data-fui="description-list" data-layout="grid" data-columns="2">
      <div>
        <dt>Lead</dt>
        <dd>${who.name}</dd>
      </div>
      <div>
        <dt>Time</dt>
        <dd>${shortDay(start)} to ${shortDay(end)}</dd>
      </div>
      <div>
        <dt>Done</dt>
        <dd>${Math.round(share * 100)}%, ${left ? `${daysOf(left)} left` : 'nothing left'}</dd>
      </div>
      <div>
        <dt>Now</dt>
        <dd>${capital(state.words)}</dd>
      </div>
    </dl>
    ${
      open.length > 0 &&
      html`<ul role="list">
        ${open
          .slice(0, 4)
          .map(
            (task) =>
              html`<li>
                ${stateMark(task.state, task.parts)}<a href="${taskAt(task.id)}">${task.title}</a>
              </li>`,
          )}
      </ul>`
    }
    <footer>
      <button
        type="button"
        data-fui="button"
        data-variant="secondary"
        data-size="sm"
        data-shift="-1"
      >
        A week earlier
      </button>
      <button
        type="button"
        data-fui="button"
        data-variant="secondary"
        data-size="sm"
        data-shift="1"
      >
        A week later
      </button>
      <a data-fui="button" data-variant="ghost" data-size="sm" href="${home}?project=${id}"
        >${count(list.length, 'task')}</a
      >
    </footer>`;
}

function row(project, place, px) {
  const { id, name, lead, start, end, share, marks, days } = project;
  const who = people.find((person) => person.id === lead);
  const state = standing(project);
  const from = Math.max(0, place(start));
  const to = Math.min(100, place(addDays(1, end)));
  const seen = to > 0 && from < 100 && to > from;
  const known = marks.filter(({ day }) => place(day) > 1 && place(day) < 99);
  // What is done of the whole bar, seen through the part of it that this period shows.
  const whole = [place(start), place(addDays(1, end))];
  const filled = whole[0] + share * (whole[1] - whole[0]);
  const part = seen ? Math.max(0, Math.min(100, ((filled - from) / (to - from)) * 100)) : 0;
  const gone = Math.max(0, Math.min(100, (-daysUntil(start) / days) * 100));
  return html`<li
    data-project="${id}"
    ${state.behind && 'data-behind'}
    ${state.later && 'data-later'}
  >
    <div class="name">
      ${avatar(who)}
      <p>
        <a href="${home}?project=${id}">${name}</a>
        <small>${capital(state.words)}</small>
      </p>
    </div>
    <div class="track">
      <div
        data-fui="popover"
        data-narrow="sheet"
        class="bar"
        ${!seen && 'data-away'}
        style="--from: ${from.toFixed(3)}; --to: ${to.toFixed(3)}"
        ${whole[0] < 0 && 'data-before'}
        ${whole[1] > 100 && 'data-after'}
      >
        <button
          type="button"
          data-fui="button"
          data-variant="ghost"
          popovertarget="project-${id}"
          aria-haspopup="dialog"
          aria-label="${name}, ${shortDay(start)} to ${shortDay(end)}, ${Math.round(share * 100)} percent done, ${state.words}"
        >
          <span data-fui="meter" aria-hidden="true">
            <meter class="part" min="0" max="100" value="${part.toFixed(2)}"></meter>
            <meter class="whole" min="0" max="100" value="${(share * 100).toFixed(2)}"></meter>
            <span data-part="target" style="--fui-meter-target: ${gone.toFixed(2)}"></span>
          </span>
        </button>
        <div
          id="project-${id}"
          class="details"
          popover="auto"
          data-part="surface"
          role="dialog"
          aria-label="${name}"
        >
          ${details(project, state)}
        </div>
      </div>
      ${!seen && html`<span class="away" ${place(start) >= 100 && 'data-after'}>${shortDay(start)} to ${shortDay(end)}</span>`}
      ${known.map(
        ({ day, words }) =>
          html`<span
            class="mark-day"
            style="--at: ${place(day).toFixed(3)}"
            ${place(day) * px + words.length * 6 + 16 > px * 100 && 'data-end'}
            >${words}<span class="unseen">, ${shortDay(day)}</span></span
          >`,
      )}
    </div>
  </li>`;
}

/** How far the roadmap was moved. The address can say anything, and ten years are enough. */
const weeksOf = () => Math.max(-520, Math.min(520, Math.round(params().get('weeks')) || 0));

let last;
function draw() {
  const now = params();
  const zoom = zooms[now.get('zoom')] ? now.get('zoom') : 'quarter';
  const { weeks, before } = zooms[zoom];
  const start = addDays((weeksOf() - before) * 7, monday);
  const place = (day) => ((daysUntil(day) - daysUntil(start)) / (weeks * 7)) * 100;
  const all = Object.keys(projects)
    .map(projectOf)
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const behind = all.filter((project) => standing(project).behind).length;

  find('#summary').textContent =
    `A bar fills up as its tasks are done. ` +
    (behind
      ? `${behind === 1 ? 'One stops' : `${behind} stop`} short of today, so ${behind === 1 ? 'it is' : 'they are'} behind.`
      : 'All of them have reached today.');
  find(`#zoom [value="${zoom}"]`).checked = true;
  root.dataset.zoom = zoom;

  const columns = Array.from({ length: weeks }, (_, at) => addDays(at * 7, start));
  const months = columns.reduce((list, day) => {
    const name = month.format(fromIso(addDays(3, day)));
    if (list.at(-1)?.name === name) list.at(-1).weeks++;
    else list.push({ name, weeks: 1 });
    return list;
  }, []);
  const at = place(today) + 50 / (weeks * 7);
  // One percent of the time in pixels, for words that need room.
  const { width } = root.getBoundingClientRect();
  const px = (width - (width < 800 ? 240 : 280)) / 100;
  const text = textOf(
    html`<div class="scale" aria-hidden="true" style="--weeks: ${weeks}">
        <div class="months">
          ${months.map(({ name, weeks }) => html`<span style="grid-column: span ${weeks}">${weeks > 1 || zoom === 'month' ? name : ''}</span>`)}
        </div>
        <div class="weeks">
          ${columns.map((day) => {
            // The word for today needs the place of a number that stands too close.
            const far = (place(day) - at) * px;
            return html`<span>${far > -52 && far < 30 ? '' : fromIso(day).getDate()}</span>`;
          })}
        </div>
        ${at > 0 && at < 100 && html`<b style="--at: ${at.toFixed(3)}">Today</b>`}
      </div>
      ${at > 0 && at < 100 && html`<div class="now" style="--at: ${at.toFixed(3)}"></div>`}
      <ol role="list" style="--weeks: ${weeks}">
        ${all.map((project) => row(project, place, px))}
      </ol>`,
  );
  if (text === last) return;
  last = text;
  const held = document.activeElement?.closest?.('[data-project]')?.dataset.project;
  root.innerHTML = text;
  if (held) barOf(held)?.focus({ preventScroll: true });
}
const barOf = (id) => find(`[data-project="${id}"] .bar > button`, root);

function go(changes) {
  const now = params();
  for (const [name, value] of Object.entries(changes)) {
    if (value) now.set(name, value);
    else now.delete(name);
  }
  const query = String(now);
  history.replaceState(null, '', location.pathname + (query && '?' + query));
  draw();
}
const turn = (by) => {
  go({ weeks: by ? weeksOf() + by * 4 : 0 });
};
function shift(id, weeks) {
  const { name } = projects[id];
  did(`“${name}” is a week ${weeks < 0 ? 'earlier' : 'later'}`, moveProject(id, weeks));
  barOf(id)?.focus({ preventScroll: true });
}
find('#zoom').addEventListener('change', ({ target }) =>
  go({ zoom: target.value === 'quarter' ? '' : target.value }),
);
document.addEventListener('click', ({ target }) => {
  const by = target.closest('[data-turn]')?.dataset.turn;
  if (by !== undefined) turn(Number(by));
  const weeks = target.closest('[data-shift]')?.dataset.shift;
  if (weeks) shift(target.closest('[data-project]').dataset.project, Number(weeks));
});
setPage({
  act: {
    t: () => turn(0),
    m: () => go({ zoom: 'month' }),
    q: () => go({ zoom: '' }),
  },
  key({ key, target, shiftKey, metaKey, ctrlKey, altKey }) {
    if (metaKey || ctrlKey || altKey) return;
    const on = target.closest?.('.bar > button');
    const across = { ArrowLeft: -1, ArrowRight: 1 }[key] * (document.dir === 'rtl' ? -1 : 1);
    if (across) {
      if (shiftKey && on) shift(on.closest('[data-project]').dataset.project, across);
      else if (!shiftKey) turn(across);
      return true;
    }
    const by = { ArrowUp: -1, ArrowDown: 1 }[key];
    if (!by) return;
    const bars = [...root.querySelectorAll('.bar > button')];
    const at = on ? bars.indexOf(on) + by : 0;
    bars[Math.max(0, Math.min(bars.length - 1, at))]?.focus();
    return true;
  },
  keys: [
    [
      'On the roadmap',
      [
        ['Next and previous project', ['down', 'up']],
        ['Its details', 'enter'],
        ['Move it by a week', ['shift+left', 'shift+right']],
        ['Earlier and later', ['left', 'right']],
        ['Today', 'T'],
        ['Month and quarter', ['M', 'Q']],
      ],
    ],
  ],
});
onChange(draw);
new ResizeObserver(draw).observe(root);
draw();
