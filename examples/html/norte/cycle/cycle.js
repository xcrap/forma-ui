/* The cycle: what is left against an even pace, who has how much, and what may not be ready. */
import {
  burn,
  cycle,
  daysLeft,
  daysUntil,
  fromIso,
  inCycle,
  leftOf,
  people,
  personOf,
  total,
  workday,
} from '../data.js';
import {
  avatar,
  choose,
  count,
  daysOf,
  dayWords,
  fill,
  find,
  halves,
  home,
  html,
  longDay,
  menu,
  onChange,
  setAbout,
  shortDay,
  stateMark,
  taskAt,
  weekdayOf,
} from '../norte.js';
import { setPage } from '../shell.js';

const rows = find('#chart tbody');
const quote = (task) => `“${task.title}”`;
const more = (joined) =>
  joined.length ? ` +${daysOf(total(joined, ({ estimate }) => estimate))}` : '';
let days;
let story;

function draw() {
  const now = burn();
  days = now.days;
  const open = inCycle().filter(({ state }) => state !== 'done');
  const left = total(open, (task) => leftOf(task));
  const time = daysLeft();
  const all = now.planned + now.added;

  document.title = `Cycle ${cycle.number} · Norte`;
  find('h1').textContent = `Cycle ${cycle.number}`;
  find('#summary').textContent =
    `${shortDay(cycle.start)} to ${shortDay(cycle.end)}. ` +
    `${daysOf(now.planned)} were planned, ${daysOf(now.added)} came in later and ${daysOf(all - left)} are done.`;

  /* The chart reads this table, and so does a screen reader. The month stands in the sentence above,
     so under the line there is only the number of the day. */
  fill(
    rows,
    days.map(
      ({ day, left, even, joined }) =>
        html`<tr ${daysUntil(day) === 0 && 'data-highlight'}>
          <th scope="row" aria-label="${shortDay(day)}${more(joined)}">
            ${fromIso(day).getDate()}${joined.length > 0 && html` <small data-part="note">${more(joined)}</small>`}
          </th>
          <td ${left !== undefined && html`data-value="${left.toFixed(2)}"`}>
            ${left === undefined ? '' : halves(left)}
          </td>
          <td data-value="${even.toFixed(2)}">${halves(even)}</td>
        </tr>`,
    ),
  );

  /* The figure, which answers for another day while someone points at it. */
  const at = days.findLastIndex(({ left }) => left !== undefined);
  const pace = (all - left) / (at + 1);
  const ends = pace > 0 && left > 0 && workday(Math.ceil(left / pace));
  story = {
    big: halves(left),
    words: left ? `${halves(left) === '1' ? 'day' : 'days'} of work left` : 'Nothing is left',
    more: !left
      ? 'Everything in this cycle is done.'
      : !ends
        ? 'Nothing is finished yet.'
        : ends <= cycle.end
          ? `At the pace so far it is done on ${weekdayOf(ends)}.`
          : `At the pace so far it takes until ${longDay(ends).split(', ')[1]}. The cycle ends on ${weekdayOf(cycle.end)}.`,
  };
  tell(-1);

  /* Who has how much. All bars have one scale, and the line on them is the time that is left. */
  const load = people
    .map((person) => {
      const own = open.filter((task) => task.person === person.id);
      return { person, own, left: total(own, (task) => leftOf(task)) };
    })
    .filter(({ own }) => own.length)
    .sort((a, b) => b.left - a.left);
  const nobody = open.filter((task) => !task.person);
  const scale = Math.max(time * 1.5, ...load.map(({ left }) => left), 1);
  find('#who-note').textContent = time
    ? `The mark on each line is the time until ${weekdayOf(workday(time - 1))}: ${count(time, 'day')} each.`
    : 'No working days are left.';
  fill(
    find('#load'),
    load.map(
      ({ person, own, left }) =>
        html`<li>
          ${avatar(person)}
          <div data-fui="meter" data-size="sm" data-variant="segmented">
            <label for="load-${person.id}"
              ><a href="${home}?person=${person.id}&amp;cycle=this">${person.name}</a></label
            >
            <span data-part="value">${daysOf(left)} in ${count(own.length, 'task')}</span>
            <meter
              id="load-${person.id}"
              min="0"
              max="${scale}"
              value="${left.toFixed(2)}"
              aria-valuetext="${daysOf(left)}, and ${count(time, 'day')} until the end"
            ></meter>
            <div data-part="bar" aria-hidden="true">
              <span
                style="inline-size: ${((Math.min(left, time) / scale) * 100).toFixed(2)}%"
              ></span>
              ${left > time && html`<span class="over" style="inline-size: ${(((left - time) / scale) * 100).toFixed(2)}%"></span>`}
            </div>
            <span
              data-part="target"
              style="--fui-meter-target: ${((time / scale) * 100).toFixed(2)}"
              aria-hidden="true"
            ></span>
          </div>
        </li>`,
    ),
  );

  /* What may not be ready, with the reason, and the two ways out: someone else, or later. */
  const reason = (task) => {
    if (task.due && daysUntil(task.due) < 0) return `Late since ${lower(dayWords(task.due))}`;
    if (!task.person) return 'Nobody has it';
    if (leftOf(task) > time) return `${daysOf(leftOf(task))} of work in ${count(time, 'day')}`;
    if (task.state !== 'doing') return `Not begun, and it takes ${daysOf(task.estimate)}`;
  };
  const risks = open
    .map((task) => [task, reason(task)])
    .filter(([, words]) => words)
    .sort(([a], [b]) => (a.due || '9').localeCompare(b.due || '9'));
  find('#risk-note').textContent = risks.length
    ? 'Give it to someone else, or leave it for another cycle.'
    : 'Everything that is left fits into the time that is left.';
  fill(
    find('#risks'),
    risks.map(
      ([task, words]) =>
        html`<li data-id="${task.id}">
          ${stateMark(task.state, task.parts)}
          <p>
            <a href="${taskAt(task.id)}">${task.title}</a
            ><small ${daysUntil(task.due || cycle.end) < 0 && 'data-late'}>${words}</small>
          </p>
          ${menu('person', task.id, {
            face: avatar(personOf(task)),
            words: personOf(task)?.name ?? 'Nobody',
            seen: true,
          })}
          <button
            type="button"
            data-fui="button"
            data-variant="secondary"
            data-size="sm"
            data-later="${task.id}"
            aria-label="Later: leave ${quote(task)} for another cycle"
          >
            Later
          </button>
        </li>`,
    ),
  );
  find('#who').dataset.nobody = nobody.length;
}
const lower = (words) => words.replace(/^[TY]/, (letter) => letter.toLowerCase());

function tell(index) {
  const point = days[index];
  let { big, words, more } = story;
  if (point) {
    const { day, left, even, closed, joined } = point;
    const known = left !== undefined;
    big = halves(known ? left : even);
    words = known
      ? daysUntil(day) === 0
        ? 'left today'
        : `left on ${weekdayOf(day)}, ${shortDay(day)}`
      : `at an even pace on ${weekdayOf(day)}`;
    more = [
      closed.length
        ? `Done: ${closed.map(quote).join(' and ')}.`
        : known && 'No task was finished.',
      joined.length && `New: ${joined.map(quote).join(' and ')}.`,
    ]
      .filter(Boolean)
      .join(' ');
  }
  find('#left').textContent = big;
  find('#left-words').textContent = words;
  find('#left-more').textContent = more;
}
find('#chart').addEventListener('fui:point-change', ({ detail }) => tell(detail.index));

setAbout({ of: (field) => [field.closest('[data-id]').dataset.id] });
document.addEventListener('click', ({ target }) => {
  const later = target.closest('[data-later]');
  if (!later) return;
  const buttons = () => [...document.querySelectorAll('[data-later]')];
  const at = buttons().indexOf(later);
  choose([later.dataset.later], 'cycle:false');
  // The next task has moved up to its place. After the last one the note says that all is well.
  (buttons()[at] ?? buttons().at(-1) ?? find('#risk-note')).focus();
});
setPage({
  about: () => {
    const id = document.activeElement?.closest?.('[data-id]')?.dataset.id;
    return id ? [id] : [];
  },
});
onChange(draw);
draw();
