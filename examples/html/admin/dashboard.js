import {
  customerOf,
  daysAgo,
  orders,
  phaseOf,
  piecesOf,
  productOf,
  products,
  promotions,
  settings,
  stockOf,
} from './data.js';
import {
  about,
  badge,
  count,
  day,
  dayAndTime,
  fill,
  find,
  glazeOf,
  html,
  icon,
  money,
  number,
  payments,
  swatch,
  shippingOf,
} from './admin.js';

const long = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
find('#today').textContent = long.format(new Date());

const sold = orders.filter(({ payment }) => payment === 'paid');
const sum = (list, read) => list.reduce((all, entry) => all + read(entry), 0);
const between = (from, to) =>
  sold.filter(({ created }) => created >= daysAgo(from) && created < daysAgo(to));

function figure(label, days, read, show) {
  const [now, before] = [read(between(days - 1, -1)), read(between(2 * days - 1, days - 1))];
  const up = now >= before;
  const percent = Math.round((before ? Math.abs(now - before) / before : 0) * 100) + '%';
  return html`<dl data-ui="stat">
    <dt>${label}</dt>
    <dd data-part="value"><bdi>${show(now)}</bdi></dd>
    <dd
      data-part="change"
      data-direction="${up ? 'up' : 'down'}"
      data-tone="${up ? 'success' : 'danger'}"
    >
      <span data-part="delta"
        ><span
          data-ui="icon"
          data-icon="arrow-${up ? 'up' : 'down'}"
          role="img"
          aria-label="${up ? 'Up' : 'Down'}"
        ></span>
        <bdi>${percent}</bdi></span
      >
      <span data-part="period">from ${show(before)}</span>
    </dd>
  </dl>`;
}

/*
  A day in a small shop is a big order or none, so a line of days only jumps. What has come in so
  far, beside the same day of the period before, says at every point who is ahead.
*/
function chart(days) {
  const revenue = (from) => sum(between(from, from - 1), ({ total }) => total);
  let [now, before] = [0, 0];
  const rows = Array.from({ length: days }, (_, i) => {
    const from = days - 1 - i;
    now += revenue(from);
    before += revenue(from + days);
    return { name: short.format(daysAgo(from)), now, before };
  });
  const apart = now - before;
  find('#revenue-note').textContent =
    Math.round(apart) === 0
      ? `The same as the ${days} days before`
      : `${about(Math.abs(apart))} ${apart > 0 ? 'more' : 'less'} than the ${days} days before`;
  // A new figure, because the chart reads its table once.
  fill(
    find('#revenue'),
    html`<figure
      data-ui="chart"
      data-variant="area"
      style="--fui-chart-width: 100%"
      data-format='{"style":"currency","currency":"EUR","maximumFractionDigits":0}'
      aria-labelledby="revenue-title"
    >
      <div data-part="plot" aria-hidden="true"></div>
      <ul role="list" data-part="legend"></ul>
      <details>
        <summary>View data</summary>
        <table data-ui="table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">These ${days} days</th>
              <th scope="col" data-previous>The ${days} before</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(
              (row) =>
                html`<tr>
                  <th scope="row">${row.name}</th>
                  <td>${row.now.toFixed(2)}</td>
                  <td>${row.before.toFixed(2)}</td>
                </tr>`,
            )}
          </tbody>
        </table>
      </details>
    </figure>`,
  );
}

function best(days) {
  const pieces = new Map();
  for (const order of between(days - 1, -1))
    for (const item of order.items) {
      const known = pieces.get(item.product) ?? { ...item, count: 0, sum: 0 };
      known.count += item.count;
      known.sum += item.count * item.price;
      pieces.set(item.product, known);
    }
  const rows = [...pieces.values()].sort((a, b) => b.sum - a.sum).slice(0, 5);
  fill(
    find('#best'),
    rows.map((item) => {
      const product = productOf(item.product);
      return html`<li>
        <a data-ui="item" href="./product/?id=${item.product}">
          <span data-part="leading">${swatch(product ? glazeOf(product) : item.glaze)}</span>
          <span data-part="content"
            ><strong>${product?.name ?? item.name}</strong
            ><small>${count(item.count, 'piece')}</small></span
          >
          <span data-part="trailing">${about(item.sum)}</span>
        </a>
      </li>`;
    }),
  );
}

function paid(days) {
  const list = between(days - 1, -1);
  const methods = [...new Set(orders.map(({ method }) => method))]
    .map((method) => [
      method,
      sum(
        list.filter((order) => order.method === method),
        ({ total }) => total,
      ),
    ])
    .sort((a, b) => b[1] - a[1]);
  const all = sum(methods, ([, value]) => value) || 1;
  fill(
    find('#paid'),
    html`<dl data-ui="description-list" data-align="end">
      ${methods.map(
        ([method, value]) =>
          html`<div>
            <dt>${method} <small>${Math.round((value / all) * 100)}%</small></dt>
            <dd>${about(value)}</dd>
          </div>`,
      )}
    </dl>`,
  );
}

function show(days) {
  const revenue = (list) => sum(list, ({ total }) => total);
  fill(find('#figures'), [
    figure('Revenue', days, revenue, about),
    figure('Orders', days, (list) => list.length, number),
    figure('Average order', days, (list) => revenue(list) / (list.length || 1), money),
    figure('Pieces sold', days, (list) => sum(list, piecesOf), number),
  ]);
  chart(days);
  best(days);
  paid(days);
}
find('#period').addEventListener('change', ({ target }) => show(Number(target.value)));
show(30);

/* What waits. A line that has nothing to say is left out. */
const waiting = orders.filter(({ payment, sent }) => payment === 'paid' && !sent);
const unpaid = orders.filter(({ payment }) => payment === 'unpaid');
const low = products.filter(
  (product) => product.state === 'live' && stockOf(product) <= settings.lowLimit,
);
const none = low.filter((product) => !stockOf(product));
const ending = promotions.filter(
  (promotion) =>
    phaseOf(promotion) === 'active' && promotion.ends !== null && promotion.ends >= -14,
);
const todo = [
  waiting.length && [
    'truck',
    'info',
    'orders/?view=ship',
    count(waiting.length, 'order') + ' to ship',
    'The oldest is from ' +
      day(waiting.at(-1).created)
        .toLowerCase()
        .replace(/^[a-z]{3} /, (month) => month[0].toUpperCase() + month.slice(1)),
  ],
  unpaid.length && [
    'clock',
    'warning',
    'orders/?view=unpaid',
    count(unpaid.length, 'order') + ' unpaid',
    money(sum(unpaid, ({ total }) => total)) + ' to come in',
  ],
  low.length && [
    'triangle-alert',
    'danger',
    'products/?view=low',
    count(low.length, 'product') + ' low on stock',
    none.length ? number(none.length) + ' sold out' : 'None sold out yet',
  ],
  ...ending.map(({ code, ends }) => [
    'ticket-percent',
    undefined,
    'promotions/',
    code + ' ends soon',
    short.format(daysAgo(ends)) + ' is the last day',
  ]),
].filter(Boolean);
fill(
  find('#todo'),
  todo.map(
    ([glyph, tone, href, title, detail]) =>
      html`<li>
        <a
          data-ui="item"
          href="./${href}"
          ${tone && html`data-tone="${tone}"`}
          data-appearance="ghost"
        >
          <span data-part="leading">${icon(glyph)}</span>
          <span data-part="content"><strong>${title}</strong><small>${detail}</small></span>
          <span data-part="trailing">${icon('chevron-right')}</span>
        </a>
      </li>`,
  ),
);
fill(
  find('#latest'),
  orders.slice(0, 6).map((order) => {
    const over = order.payment === 'canceled';
    return html`<tr ${over && 'data-muted'}>
      <th scope="row">
        <a data-part="row-link" href="./order/?id=${order.id}">${order.id}</a
        ><small>${dayAndTime(order.created)}</small>
      </th>
      <td>${customerOf(order).name}</td>
      <td>${badge(...payments[order.payment])}</td>
      <td>${over ? html`<span aria-label="None">–</span>` : badge(...shippingOf(order))}</td>
      <td data-numeric>${money(order.total)}</td>
    </tr>`;
  }),
);
