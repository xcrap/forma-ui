import { showProblem } from '../../../packages/core/src/index.js';
import {
  accounts,
  ask,
  balance,
  categories,
  dayOf,
  daysFrom,
  move,
  payments,
  people,
  personOf,
  requests,
  spending,
  upcoming,
} from './data.js';
import {
  amount,
  byDay,
  cents as centsOf,
  date,
  day,
  drawSearch,
  fill,
  find,
  fullDate,
  home,
  html,
  money,
  month,
  once,
  row,
  say,
  shortDate,
  shortMonth,
  weekday,
} from './saldo.js';

const now = Date.now();
let account;
let range = '6m';

/* The balance, and the choice of the account it is of. */
const names = { undefined: 'Total balance', ...accounts };
function drawAccounts() {
  const line = (key, name) =>
    html`<button
      type="button"
      role="menuitemradio"
      aria-checked="${String(key === account)}"
      data-value="${key ?? ''}"
    >
      ${name} <span data-part="trailing">${money(balance(key))}</span>
    </button>`;
  fill(find('#accounts'), [
    line(undefined, 'All accounts'),
    Object.entries(accounts).map(([key, { name }]) => line(key, name)),
  ]);
  find('#account > button').textContent = account ? names[account].name : names.undefined;
}
/** The large figure, and the line under it that says what it is. */
function drawFigure(cents, words) {
  const [whole, part] = money(cents).split('.');
  fill(find('#total'), html`${whole}<span>.${part}</span>`);
  fill(find('#change'), words);
}

/*
  The line. A month shows every day. A salary makes steps in longer periods, and what one wants to
  know there is where it is going, so each point of half a year is the mean of two weeks, and in a
  year of four. The last point is always what is there now.
*/
const mean = (from, days) => {
  let all = 0;
  for (let ago = from; ago < from + days; ago++) all += balance(account, daysFrom(now, -ago));
  return all / days;
};
/** The month once, when both days are in it. */
const span = (from, to) =>
  `${from.getMonth() === to.getMonth() ? from.getDate() : shortDate(from)} to ${shortDate(to)}`;
const ranges = {
  '1m': {
    days: 30,
    step: 1,
    head: 'Balance',
    first: date,
    name: (ago) => weekday(daysFrom(now, -ago)),
  },
  '6m': {
    days: 182,
    step: 7,
    over: 14,
    head: 'Two-week average',
    first: date,
    name: (ago) => span(daysFrom(now, -ago - 13), daysFrom(now, -ago)),
  },
  '1y': {
    days: 364,
    step: 28,
    over: 28,
    head: 'Four-week average',
    first: fullDate,
    name: (ago) => span(daysFrom(now, -ago - 27), daysFrom(now, -ago)),
  },
};
/** Names under the line: every week, every month, or every other month. */
function* ticks({ days }) {
  // The last name leaves room for Today.
  const room = (days * 72) / find('#line').clientWidth;
  if (days < 60)
    for (let ago = 28; ago > room; ago -= 7) yield [ago, shortDate(daysFrom(now, -ago))];
  else {
    const every = days > 200 ? 2 : 1;
    const first = daysFrom(now, -days);
    for (let turn = 1; ; turn += every) {
      const start = new Date(first.getFullYear(), first.getMonth() + turn, 1);
      const ago = Math.round((dayOf(now) - start) / 864e5);
      if (ago < room) return;
      yield [ago, shortMonth(start)];
    }
  }
}
/** A name that would stand nearer to the edge than the words of the page goes, and the line stays. */
function placeDates() {
  const column = find('.balance-sum').getBoundingClientRect();
  const rtl = getComputedStyle(find('#line')).direction === 'rtl';
  for (const item of find('#line').querySelectorAll('.dates > li')) {
    const words = document.createRange();
    words.selectNodeContents(item);
    const { left, right } = words.getBoundingClientRect();
    item.toggleAttribute('data-out', (rtl ? column.right - right : left - column.left) < -0.5);
  }
}
new ResizeObserver(placeDates).observe(find('#line'));
let read;
function drawLine() {
  const chosen = ranges[range];
  const { days, step, over, head, name, first } = chosen;
  const points = [];
  for (let ago = days; ago > 0; ago -= step)
    points.push([name(ago), over ? mean(ago, over) : balance(account, daysFrom(now, -ago))]);
  points.push(['Today', balance(account)]);

  const start = daysFrom(now, -days);
  const apart = balance(account) - balance(account, start);
  const change = apart
    ? html`<strong>${money(Math.abs(apart))}</strong> ${apart > 0 ? 'more' : 'less'} than on
        ${first(start)}`
    : html`The same as on ${first(start)}`;
  // The figure follows whoever reads the line, and comes back to today.
  read = (index) => {
    const [label, cents] = points.at(index);
    const today = index < 0 || index === points.length - 1;
    drawFigure(cents, today ? change : over ? `${head}, ${label}` : label);
    find('#total').toggleAttribute('data-reading', !today);
  };
  read(-1);

  const values = points.map(([, cents]) => cents / 100);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // Room under the line, and a quiet month stays quiet: its steps are not drawn as cliffs.
  const floor = high - Math.max((high - low) * 1.3, high * 0.18);
  // A new figure, because the chart reads its table once.
  fill(
    find('#line'),
    html`<figure
      data-ui="chart"
      data-variant="line"
      data-density="compact"
      data-readout="none"
      data-table="focus"
      data-focusable
      data-min="${floor.toFixed(2)}"
      data-format='{"style":"currency","currency":"EUR"}'
      aria-label="Balance over time"
    >
      <div data-part="plot" aria-hidden="true"></div>
      <ol class="dates" aria-hidden="true">
        ${[...ticks(chosen)].map(
          ([ago, label]) =>
            html`<li style="--at: ${(100 - (ago / days) * 100).toFixed(2)}">${label}</li>`,
        )}
        <li style="--at: 100">Today</li>
      </ol>
      <details>
        <summary>View data</summary>
        <table data-ui="table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">${head}</th>
            </tr>
          </thead>
          <tbody>
            ${points.map(
              ([label, cents]) =>
                html`<tr>
                  <th scope="row">${label}</th>
                  <td>${(cents / 100).toFixed(2)}</td>
                </tr>`,
            )}
          </tbody>
        </table>
      </details>
    </figure>`,
  );
  placeDates();
}

const phone = matchMedia('(width < 40rem)');
function drawPayments() {
  const list = account ? payments(account) : once(payments());
  fill(
    find('#payments'),
    byDay(list.slice(0, phone.matches ? 6 : 9)).map(
      ([start, found]) =>
        html`<section>
          <h3>${day(start)}</h3>
          <ul role="list">
            ${found.map(row)}
          </ul>
        </section>`,
    ),
  );
}

/* The month so far, beside the same days of the month before. In its first days there is nothing to
   see yet, so then it is the whole month that has just ended. */
function drawMonth() {
  const today = new Date(now);
  const early = today.getDate() < 4;
  const from = new Date(today.getFullYear(), today.getMonth() - (early ? 1 : 0), 1);
  const to = early ? new Date(today.getFullYear(), today.getMonth(), 1) : now;
  const before = new Date(from.getFullYear(), from.getMonth() - 1, 1);
  const same = new Date(before.getTime() + (to - from));
  const list = spending(from, to, account);
  const total = list.reduce((all, [, cents]) => all + cents, 0);
  const then = spending(before, Math.min(same, from), account).reduce(
    (all, [, cents]) => all + cents,
    0,
  );
  const apart = total - then;
  const most = Math.max(1, ...list.map(([, cents]) => cents));
  fill(
    find('#month'),
    html`<h2 data-ui="heading" data-size="sm" id="month-title">
        ${month(from)}${early ? '' : ' so far'}
      </h2>
      ${
        total
          ? html`<p class="spent" data-ui="heading">${money(total)} <small>spent</small></p>
              <p data-ui="text" data-size="sm" data-tone="muted">
                ${money(Math.abs(apart))} ${apart > 0 ? 'more' : 'less'} than
                ${early ? `in ${month(before)}` : `by ${date(same)}`}
              </p>
              <div class="bars">
                ${list.map(
                  ([category, cents]) =>
                    html`<div data-ui="meter" data-size="sm">
                      <label for="spent-${category}"
                        ><a href="${home}payments/?category=${category}"
                          >${categories[category]}</a
                        ></label
                      >
                      <span data-part="value">${money(cents)}</span>
                      <meter
                        id="spent-${category}"
                        max="${most / 100}"
                        value="${cents / 100}"
                        aria-valuetext="${money(cents)}"
                      ></meter>
                    </div>`,
                )}
              </div>`
          : html`<p data-ui="text" data-size="sm" data-tone="muted">
              Nothing was spent from ${accounts[account].name}.
            </p>`
      }`,
  );
}

function drawComing() {
  const asked = account && account !== 'everyday' ? [] : requests();
  const list = [
    ...asked.map((request) => ({
      ...request,
      note: `From ${request.name}`,
      when: `Asked ${day(request.at).replace(/^(To|Yes)/, (start) => start.toLowerCase())}`,
    })),
    ...upcoming(account),
  ].slice(0, 4);
  fill(
    find('#coming'),
    html`<h2 data-ui="heading" data-size="sm" id="coming-title">Coming up</h2>
      ${
        list.length
          ? html`<ul role="list">
              ${list.map(
                (payment) =>
                  html`<li data-ui="item" data-appearance="ghost">
                    <span data-part="content"
                      ><strong>${payment.note}</strong
                      ><small>${payment.when ?? day(payment.at)}</small></span
                    >
                    <span data-part="trailing">${amount(payment)}</span>
                  </li>`,
              )}
            </ul>`
          : html`<p data-ui="text" data-size="sm" data-tone="muted">
              Nothing is planned for the next month.
            </p>`
      }`,
  );
}

function draw() {
  drawAccounts();
  drawLine();
  drawPayments();
  drawMonth();
  drawComing();
}
draw();

phone.addEventListener('change', drawPayments);
find('#line').addEventListener('ui:point-change', ({ detail }) => read(detail.index));
find('#range').addEventListener('change', ({ target }) => {
  range = target.value;
  drawLine();
});
find('#account').addEventListener('ui:dropdown-select', ({ detail }) => {
  account = detail.value || undefined;
  draw();
});

/* Move and request. Both ask three things in one small window and can be taken back. */
const [moving, requesting] = [find('#move form'), find('#request form')];
fill(
  find('#request-from'),
  people.map(({ id, name }) => html`<option value="${id}">${name}</option>`),
);

/** Under both accounts, what they hold, and what they will hold once there is an amount. */
function drawHolds() {
  const { from, to, amount: field } = moving.elements;
  const asked = centsOf(field.value) || 0;
  const value = asked <= balance(from.value) ? asked : 0;
  for (const [account, change, hint] of [
    [from.value, -value, '#move-from-holds'],
    [to.value, value, '#move-to-holds'],
  ]) {
    find(hint).textContent = `${money(balance(account) + change)} ${value ? 'after this' : 'now'}`;
  }
}
// Money cannot stay where it is, so choosing the account of the other side swaps the two.
let sides = ['everyday', 'savings'];
moving.addEventListener('input', () => {
  const { from, to } = moving.elements;
  if (from.value === to.value) {
    if (from.value === sides[0]) from.value = sides[1];
    else to.value = sides[0];
  }
  sides = [from.value, to.value];
  drawHolds();
});

/** Read the amount of a form, or say under the field what is wrong with it. */
function amountOf(form, most) {
  const field = form.elements.amount;
  const value = centsOf(field.value);
  const message =
    value === undefined
      ? 'Write an amount, such as 25 or 12.50.'
      : value === 0
        ? 'Write more than zero.'
        : value > most
          ? `${accounts[form.elements.from.value].name} has ${money(most)}.`
          : undefined;
  if (!message) return value;
  showProblem(field, { message });
}
function finish(form, message, undo) {
  form.closest('dialog').close();
  form.reset();
  sides = ['everyday', 'savings'];
  update();
  say(message, {
    undo: () => {
      undo();
      update();
    },
  });
}
function update() {
  draw();
  drawHolds();
  drawSearch();
}
drawHolds();

moving.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const [from, to] = [form.elements.from.value, form.elements.to.value];
  const value = amountOf(form, balance(from));
  if (value) finish(form, `${money(value)} moved to ${accounts[to].name}`, move(from, to, value));
});
requesting.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const { from, note } = form.elements;
  const value = amountOf(form, Infinity);
  if (value)
    finish(
      form,
      `${personOf(from.value).name} was asked for ${money(value)}`,
      ask(from.value, value, note.value.trim()),
    );
});
