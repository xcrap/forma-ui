import { clearProblem, showProblem } from '../../../../packages/core/src/index.js';
import {
  accounts,
  addGoal,
  balance,
  daysFrom,
  editGoal,
  free,
  goals,
  historyOf,
  iso,
  moveToGoal,
  removeGoal,
  spare,
} from '../data.js';
import {
  amount,
  cents as centsOf,
  date,
  fill,
  find,
  fullDate,
  html,
  money,
  monthAndYear,
  mostSaved,
  say,
  shortMonthAndYear,
} from '../saldo.js';

const now = new Date();
const whole = (cents) => money(cents).replace(/\.00$/, '');
const goalOf = (id) => goals().find((goal) => goal.id === id);
const asked = () => new URLSearchParams(location.search).get('goal');
let shown = goalOf(asked())?.id ?? goals()[0]?.id;

/* The transfers go on the 26th. */
const transfer = (index) => {
  const late = now.getDate() > 26 || (now.getDate() === 26 && now.getHours() >= 7);
  return new Date(now.getFullYear(), now.getMonth() + index + (late ? 1 : 0), 26);
};
/** How many transfers it takes until nothing is missing. */
const transfersOf = ({ now: holds, target, monthly }) =>
  holds >= target ? 0 : monthly ? Math.ceil((target - holds) / monthly) : Infinity;

/* All of them, with one open. */
function drawList() {
  const all = goals();
  const left = spare();
  find('#summary').textContent =
    `${whole(balance('savings'))} saved, ` +
    (left < 0
      ? `${whole(-left)} less than the goals hold.`
      : `${whole(left)} of it without a goal.`);
  fill(
    find('#goals'),
    all.map(
      ({ id, name, now: holds, target }) =>
        html`<li>
          <a href="?goal=${id}" data-goal="${id}" ${id === shown && html`aria-current="true"`}>
            <span>${name}</span>
            <strong data-fui="heading">${whole(holds)}</strong>
            <small>${holds >= target ? 'Full' : `of ${whole(target)}`}</small>
          </a>
          <div data-fui="meter" data-size="sm">
            <meter
              max="${target / 100}"
              value="${Math.min(holds, target) / 100}"
              aria-label="${name}"
              aria-valuetext="${whole(holds)} of ${whole(target)}"
            ></meter>
          </div>
        </li>`,
    ),
  );
}

/* The open goal. Moving the slider moves the line to come, and the month in which it arrives. */
function drawCourse(goal) {
  const { now: holds, target, monthly, by } = goal;
  const count = transfersOf(goal);
  const full = Number.isFinite(count) && count ? transfer(count - 1) : undefined;
  const needed = by && new Date(`${by}T00:00`);
  const wanted = needed && (needed - now < 300 * 864e5 ? date(needed) : fullDate(needed));
  fill(
    find('#until'),
    holds >= target
      ? 'It is full. The money waits until you need it.'
      : !full
        ? 'Nothing goes in every month, so it stays as it is.'
        : html`At ${whole(monthly)} a month it is full in <strong>${monthAndYear(full)}</strong>${
              !needed
                ? '.'
                : full < needed
                  ? `, in time for ${wanted}.`
                  : `. You want it by ${wanted}.`
            }`,
  );

  // Up to nine months back, and as many to come as it takes, in steps when they are many.
  const history = historyOf(goal);
  const at = (day) => history.find((entry) => entry.at < day)?.after ?? 0;
  const past = [];
  for (let ago = 9; ago > 0; ago--) {
    const end = new Date(now.getFullYear(), now.getMonth() - ago + 1, 1);
    const held = at(+end);
    if (held || past.length) past.push([new Date(end - 1), held]);
  }
  const months = Math.min(Number.isFinite(count) ? count : 9, 48);
  const step = Math.ceil(months / 18) || 1;
  const coming = [];
  for (let index = 0; index < months; index += step) {
    const last = Math.min(index + step, months);
    coming.push([transfer(last - 1), Math.min(target, holds + monthly * last)]);
  }
  const cell = (cents) => html`<td>${cents === undefined ? '' : (cents / 100).toFixed(2)}</td>`;
  fill(find('#months'), [
    past.map(
      ([day, held]) =>
        html`<tr>
          <th scope="row">${shortMonthAndYear(day)}</th>
          ${cell(held)}${cell()}
        </tr>`,
    ),
    html`<tr data-highlight>
      <th scope="row">Today</th>
      ${cell(holds)}${cell(holds)}
    </tr>`,
    coming.map(
      ([day, held]) =>
        html`<tr>
          <th scope="row">${shortMonthAndYear(day)}</th>
          ${cell()}${cell(held)}
        </tr>`,
    ),
  ]);
}
function drawTogether(changed) {
  const all = goals().reduce(
    (sum, goal) =>
      sum +
      (goal.now >= goal.target ? 0 : goal.id === changed?.id ? changed.monthly : goal.monthly),
    0,
  );
  find('#together').textContent = all
    ? `All your goals together get ${whole(all)} a month, on the 26th, from ${accounts.everyday.name}.`
    : 'None of your goals gets anything every month.';
}

const few = 6;
let everything = false;
function drawHistory(goal) {
  const list = historyOf(goal);
  fill(
    find('#history'),
    list.length
      ? html`<ul role="list">
            ${list.slice(0, everything ? undefined : few).map(
              ({ at, note, amount: cents, after }) =>
                html`<li data-fui="item" data-appearance="ghost">
                  <span data-part="content"
                    ><strong>${note}</strong><small>${fullDate(at)}</small></span
                  >
                  <span data-part="trailing"
                    ><small class="after">${whole(after)}</small>${amount({ amount: cents })}</span
                  >
                </li>`,
            )}
          </ul>
          ${
            list.length > few &&
            !everything &&
            html`<button
              type="button"
              data-fui="button"
              data-appearance="frameless"
              data-everything
            >
              Show all ${list.length}
            </button>`
          }`
      : html`<p data-fui="text" data-tone="muted">
          Nothing yet. The first transfer is on ${fullDate(transfer(0))}.
        </p>`,
  );
}
function drawGoal() {
  const goal = goalOf(shown);
  const { name, now: holds, target, monthly, paid } = goal;
  find('#goal-name').textContent = name;
  const [euros, part] = money(holds).split('.');
  fill(find('#holds'), html`${euros}<span>.${part}</span> <small>of ${whole(target)}</small>`);
  fill(
    find('#goal-line'),
    html`<tr data-target>
      <th scope="row">Goal</th>
      <td colspan="2">${(target / 100).toFixed(2)}</td>
    </tr>`,
  );
  const slider = find('#each-month');
  // As a rule up to a thousand. A goal that began with more goes up to twice that.
  slider.max = Math.max(100_000, paid > 100_000 && paid * 2, monthly) / 100;
  slider.value = holds >= target ? 0 : monthly / 100;
  slider.disabled = holds >= target;
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  find('[data-move="out"]').disabled = !holds;
  drawHistory(goal);
}
find('#monthly').addEventListener('fui:format', ({ detail }) => {
  detail.text = whole(detail.value * 100);
});
const planned = () => ({ ...goalOf(shown), monthly: find('#each-month').valueAsNumber * 100 });
find('#each-month').addEventListener('input', () => {
  drawCourse(planned());
  drawTogether(planned());
});
// The page itself shows what has changed, right above, so no message has to say it.
find('#each-month').addEventListener('change', () => {
  const { id, monthly } = planned();
  editGoal(id, { monthly });
  draw();
});

function draw() {
  if (!goalOf(shown)) shown = goals()[0]?.id;
  find('#no-goals').hidden = Boolean(shown);
  find('.goals-both').hidden = !shown;
  drawList();
  if (shown) drawGoal();
}
draw();
/** Show what has changed, say it, and offer the way back. */
function change(undo, message) {
  draw();
  say(message, {
    undo: () => {
      undo();
      draw();
    },
  });
}

/* On a phone the open goal takes the place of the list, so it is a page of its own in the history. */
const main = find('#main');
const phone = matchMedia('(width < 48rem)');
function open(id, { push = true, focus = true } = {}) {
  everything = false;
  shown = id ?? goals()[0]?.id;
  main.toggleAttribute('data-open', Boolean(id));
  if (push)
    history[phone.matches ? 'pushState' : 'replaceState'](
      null,
      '',
      id ? `?goal=${id}` : location.pathname,
    );
  draw();
  if (!focus) return;
  if (phone.matches) scrollTo({ top: 0 });
  if (phone.matches && id) find('#goal-name').focus();
  else find(shown ? `[data-goal="${shown}"]` : '[data-new-goal]').focus();
}
main.toggleAttribute('data-open', Boolean(goalOf(asked())));
addEventListener('popstate', () => open(goalOf(asked())?.id, { push: false }));
main.addEventListener('click', (event) => {
  const { target } = event;
  if (target.closest('[data-everything]')) {
    everything = true;
    drawHistory(goalOf(shown));
    // The button is gone, so the reader goes on at the first line that is new.
    const next = find('#history').querySelectorAll('li')[few];
    next.tabIndex = -1;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
  }
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  const link = target.closest('[data-goal], .goal-back');
  if (!link) return;
  event.preventDefault();
  open(link.dataset.goal);
});

/* A new goal: the date says how much goes in every month. For a goal that is changed, the slider
   under its line does. */
const making = find('#new-goal form');
const { name: nameField, target: targetField, by: byField } = making.elements;
byField.min = iso(daysFrom(now, 32));
const inAYear = () => iso(new Date(now.getFullYear() + 1, now.getMonth(), 1));
let changing;
function openForm(goal) {
  changing = goal;
  for (const field of [nameField, targetField, byField]) clearProblem(field);
  nameField.value = goal?.name ?? '';
  targetField.value = goal ? (goal.target / 100).toFixed(2).replace('.00', '') : '';
  // Some goals are for whenever they are full.
  byField.required = !goal || Boolean(goal.by);
  byField.value = goal ? (goal.by ?? '') : inAYear();
  byField.dispatchEvent(new Event('input', { bubbles: true }));
  find('#new-goal-title').textContent = goal ? `Edit ${goal.name}` : 'New goal';
  find('#new-goal-do').textContent = goal ? 'Save' : 'Add goal';
  making.closest('dialog').showModal();
}
/** The transfers before a day, and what each has to bring. */
function needs() {
  const missing = centsOf(targetField.value) - (changing?.now ?? 0);
  if (!(missing > 0) || !byField.value) return;
  const by = new Date(`${byField.value}T00:00`);
  let count = 0;
  while (transfer(count) < by) count++;
  return count && { monthly: Math.ceil(missing / count / 1000) * 1000, count };
}
making.addEventListener('input', ({ target }) => {
  clearProblem(target);
  const found = centsOf(targetField.value) <= mostSaved && needs();
  find('#goal-needs').textContent = !found
    ? ''
    : changing
      ? `To be full by then it needs ${whole(found.monthly)} a month. It gets ${whole(changing.monthly)}.`
      : `That is ${whole(found.monthly)} a month from ${accounts.everyday.name}, ${found.count} times.`;
});
making.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameField.value.trim();
  const target = centsOf(targetField.value);
  const by = byField.value;
  if (!name) return showProblem(nameField, { message: 'Give it a name.' });
  if (!target) return showProblem(targetField, { message: 'Write an amount, such as 900.' });
  if (target > mostSaved)
    return showProblem(targetField, { message: `A goal is ${whole(mostSaved)} at most.` });
  const found = needs();
  const isSame = changing && by === (changing.by ?? '');
  if (!isSame && (!by || by < byField.min))
    return showProblem(byField, { message: 'Choose a day at least a month from now.' });
  making.closest('dialog').close();
  if (changing) {
    return change(
      editGoal(changing.id, { name, target, by: by || undefined }),
      `${name} is changed`,
    );
  }
  const { id, undo } = addGoal({ name, target, monthly: found.monthly, by });
  open(id);
  say(`${name} is a goal now`, {
    undo: () => {
      undo();
      open(undefined);
    },
  });
});
find('[data-new-goal]').addEventListener('click', () => openForm());
find('[data-edit]').addEventListener('click', () => openForm(goalOf(shown)));
find('[data-remove]').addEventListener('click', () => {
  const { id, name, now: holds } = goalOf(shown);
  const undo = removeGoal(id);
  open(undefined);
  say(
    holds ? `${name} is deleted, and its ${whole(holds)} stay in Savings` : `${name} is deleted`,
    {
      undo: () => {
        undo();
        open(id);
      },
    },
  );
});

/* Put money in, or take it out. What is taken out stays in Savings. */
const moving = find('#move-goal form');
let way = 'in';
const most = () => {
  if (way === 'out') return goalOf(shown).now;
  return free(moving.elements.from.value);
};
function drawMove() {
  const { name } = goalOf(shown);
  find('#move-goal-title').textContent =
    way === 'in' ? `Put money into ${name}` : `Take money out of ${name}`;
  find('#move-goal-do').textContent = way === 'in' ? 'Put in' : 'Take out';
  find('#move-from').hidden = way === 'out';
  find('#move-goal-hint').textContent =
    way === 'out'
      ? `There is ${money(most())} in it. What you take out stays in Savings.`
      : moving.elements.from.value === 'everyday'
        ? `Everyday has ${money(most())}.`
        : `Savings has ${money(most())} without a goal.`;
}
main.addEventListener('click', ({ target }) => {
  const button = target.closest('[data-move]');
  if (!button) return;
  way = button.dataset.move;
  moving.reset();
  clearProblem(moving.elements.amount);
  drawMove();
  find('#move-goal').showModal();
});
moving.addEventListener('input', () => {
  clearProblem(moving.elements.amount);
  drawMove();
});
moving.addEventListener('submit', (event) => {
  event.preventDefault();
  const field = moving.elements.amount;
  const value = centsOf(field.value);
  const message = !value
    ? 'Write an amount, such as 25 or 12.50.'
    : value > most() && `The most is ${money(most())}.`;
  if (message) return showProblem(field, { message });
  const { id, name } = goalOf(shown);
  const from = moving.elements.from.value;
  moving.closest('dialog').close();
  change(
    way === 'in'
      ? moveToGoal(id, value, 'Put in by you', from)
      : moveToGoal(id, -value, 'Taken out by you'),
    way === 'in' ? `${money(value)} put into ${name}` : `${money(value)} taken out of ${name}`,
  );
});
