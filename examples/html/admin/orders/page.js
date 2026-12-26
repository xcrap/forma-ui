import {
  canShip,
  countries,
  customerOf,
  isoDay,
  orderDays,
  orders,
  piecesOf,
  record,
} from '../data.js';
import {
  badge,
  choice,
  copyText,
  count,
  countMenu,
  dayAndTime,
  download,
  fill,
  find,
  html,
  icon,
  list,
  money,
  number,
  payments,
  swatch,
  say,
  shippingOf,
  shippings,
} from '../admin.js';
import { cancelOrders, printSlips } from '../order-work.js';

find('#summary').textContent = `Everything sold in the last ${orderDays} days.`;
const table = find('#orders table');
const views = {
  '': ['All', () => true],
  ship: ['To ship', canShip, 'All is packed', 'An order comes here once it is paid.'],
  unpaid: [
    'Unpaid',
    ({ payment }) => payment === 'unpaid',
    'All is paid',
    'An order waits here until the money has come.',
  ],
  shipped: ['Shipped', ({ sent, payment }) => sent && payment === 'paid'],
  canceled: ['Canceled', ({ payment }) => payment === 'canceled'],
};
const names = new Map(Object.entries(countries));
const words = (order) => {
  const { name, email } = customerOf(order);
  return [
    order.id,
    name,
    email,
    order.tracking,
    order.promo,
    ...order.items.flatMap(({ name, sku }) => [name, sku]),
  ]
    .join(' ')
    .toLowerCase();
};

fill(
  find('#country'),
  html`<option value="">All</option>
    ${[...new Set(orders.map((order) => customerOf(order).country))]
      .sort()
      .map((code) => html`<option value="${code}">${names.get(code) ?? code}</option>`)}`,
);

/* One row. */
function items(order) {
  const id = 'items-' + order.id;
  return html`<div data-fui="popover" data-narrow="sheet">
    <button
      type="button"
      data-fui="button"
      data-appearance="frameless"
      style="--fui-button-weight: 400"
      popovertarget="${id}"
    >
      ${count(piecesOf(order), 'piece')}
    </button>
    <div
      id="${id}"
      popover="auto"
      data-part="surface"
      role="group"
      aria-label="Products of ${order.id}"
    >
      <ul role="list" data-fui="item-list">
        ${order.items.map(
          (item) =>
            html`<li>
              <span data-fui="item" data-size="sm">
                <span data-part="leading">${swatch(item.glaze)}</span>
                <span data-part="content"
                  ><strong>${item.name}</strong
                  ><small>${[item.glaze, item.size].filter(Boolean).join(', ')}</small></span
                >
                <span data-part="trailing">${item.count} × ${money(item.price)}</span></span
              >
            </li>`,
        )}
      </ul>
    </div>
  </div>`;
}
function address(order) {
  const id = 'address-' + order.id;
  const { name, street, city, country, phone } = customerOf(order);
  return html`<div data-fui="popover" data-narrow="sheet" class="roomier">
    <button
      type="button"
      data-fui="button"
      data-variant="ghost"
      data-size="sm"
      data-icon-only
      popovertarget="${id}"
      aria-label="Address of ${name}"
    >
      ${icon('map-pin')}
    </button>
    <div id="${id}" popover="auto" data-part="surface" role="group" aria-label="Address of ${name}">
      <address data-fui="text">
        <strong>${name}</strong
        ><br />${street}<br />${city}<br />${names.get(country) ?? country}${phone && html`<br /><bdi>${phone}</bdi>`}
      </address>
      ${order.note && html`<p data-fui="text" data-tone="muted">${order.note}</p>`}
    </div>
  </div>`;
}
function menu(order) {
  const id = 'menu-' + order.id;
  return html`<div data-fui="dropdown">
    <button
      type="button"
      data-fui="button"
      data-variant="ghost"
      data-size="sm"
      data-icon-only
      data-indicator="none"
      popovertarget="${id}"
      aria-haspopup="menu"
      aria-label="Actions for ${order.id}"
    >
      ${icon('ellipsis')}
    </button>
    <div
      id="${id}"
      popover="auto"
      data-part="panel"
      role="menu"
      aria-label="Actions for ${order.id}"
    >
      <a role="menuitem" href="../order/?id=${order.id}">${icon('eye')} Open order</a>
      <a role="menuitem" href="mailto:${customerOf(order).email}">${icon('mail')} Email customer</a>
      <button type="button" role="menuitem" data-copy-number="${order.id}">
        ${icon('copy')} Copy number
      </button>
      ${
        order.payment !== 'canceled' &&
        html`<button type="button" role="menuitem" data-slip="${order.id}">
          ${icon('printer')} Print packing slip
        </button>`
      }
      ${
        order.payment !== 'canceled' && [
          html`<div role="separator"></div>`,
          html`<button type="button" role="menuitem" data-tone="danger" data-cancel="${order.id}">
            ${icon('circle-x')} Cancel order
          </button>`,
        ]
      }
    </div>
  </div>`;
}
function row(order) {
  const { name, city, country } = customerOf(order);
  const [paid, tone] = payments[order.payment];
  const over = order.payment === 'canceled';
  const [sent, sentTone] = shippingOf(order);
  return html`<tr data-id="${order.id}" ${over && 'data-muted'}>
    <td>
      <input
        type="checkbox"
        data-fui="checkbox"
        value="${order.id}"
        aria-label="Select ${order.id}"
      />
    </td>
    <th scope="row">
      <a data-part="row-link" href="../order/?id=${order.id}">${order.id}</a>
      <small>${dayAndTime(order.created)}</small>
    </th>
    <td class="who">
      ${name}<small>${city}<span class="roomier">, ${names.get(country) ?? country}</span></small>
    </td>
    <td>
      ${choice({
        id: 'payment-' + order.id,
        name: 'payment',
        label: 'Payment of ' + order.id,
        words: paid,
        tone,
        options: Object.entries(payments).map(([value, [text]]) => [
          value,
          text,
          value === order.payment,
        ]),
      })}<small>${order.method}</small>
    </td>
    <td>
      ${
        over
          ? html`<span aria-label="None">–</span>`
          : order.payment !== 'paid'
            ? html`<div data-fui="dropdown">${badge(sent, sentTone)}</div>`
            : choice({
                id: 'sent-' + order.id,
                name: 'sent',
                label: 'Shipping of ' + order.id,
                words: sent,
                tone: sentTone,
                options: Object.entries(shippings).map(([value, [text]]) => [
                  value,
                  text,
                  value === String(order.sent),
                ]),
              })
      }${!over && order.tracking && html`<small>${order.tracking}</small>`}
    </td>
    <td class="roomy">${items(order)}</td>
    <td data-numeric>${money(order.total)}${order.promo && html`<small>${order.promo}</small>`}</td>
    <td data-part="actions">${address(order)}${menu(order)}</td>
  </tr>`;
}

const start = (value) => new Date(value + 'T00:00').getTime();
const orderList = list({
  form: find('#filters'),
  table,
  foot: find('#pages'),
  rows: () => orders,
  noun: 'order',
  first: '-id',
  tests: {
    view: (order, view) => views[view]?.[1](order) ?? true,
    q: (order, text) =>
      text
        .toLowerCase()
        .split(/\s+/)
        .every((word) => words(order).includes(word)),
    payment: ({ payment }, value) => payment === value,
    shipping: ({ sent, payment }, value) => payment !== 'canceled' && sent === (value === 'yes'),
    from: ({ created }, value) => created >= start(value),
    to: ({ created }, value) => created < start(value) + 864e5,
    method: ({ method }, value) => method === value,
    country: (order, value) => customerOf(order).country === value,
    min: ({ total }, value) => total >= Number(value),
    max: ({ total }, value) => total <= Number(value),
    note: ({ note }) => !!note,
    code: ({ promo }) => !!promo,
  },
  sorts: {
    id: ({ created }) => created,
    customer: (order) => customerOf(order).name,
    total: ({ total }) => total,
  },
  draw: row,
  empty(filtered, view) {
    const [, , title, words] = views[view] ?? [];
    return html`<div data-fui="empty-state">
      <h3 data-part="title">
        ${title ?? (filtered ? 'No orders match these filters' : 'No orders yet')}
      </h3>
      <p data-part="description">
        ${words ?? (filtered ? 'Take one away, or search for something shorter.' : 'The first one will show up here.')}
      </p>
      ${filtered && html`<div data-part="actions"><a data-fui="button" data-variant="secondary" data-stay href="./">Show all orders</a></div>`}
    </div>`;
  },
  after({ params, address: to }) {
    const now = params.get('view') ?? '';
    fill(
      find('#views'),
      Object.entries(views).map(
        ([view, [label, test]]) =>
          html`<a
            data-stay
            href="${to({ view, page: undefined })}"
            ${view === now && html`aria-current="page"`}
            >${label} <span data-part="count">${number(orders.filter(test).length)}</span></a
          >`,
      ),
    );
    for (const link of document.querySelectorAll('#shell-menu details a')) {
      const here = new URL(link.href);
      if (!here.pathname.endsWith('/orders/')) continue;
      const on =
        (here.searchParams.get('view') ?? '') === (['ship', 'unpaid'].includes(now) ? now : '');
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  },
});

/** Change orders and say so, with a way back. */
function update(ids, patch, message, line) {
  const undo = record(ids, patch, line);
  orderList.show();
  say(message, {
    undo() {
      undo();
      orderList.show();
    },
  });
}
const some = (list, one, many) =>
  list.length === 1 ? list[0] + ' ' + one : count(list.length, 'order') + ' ' + many;
const actions = {
  ship(chosen) {
    const ids = chosen.filter(canShip).map(({ id }) => id);
    if (!ids.length) return say('Only paid orders that wait can be shipped', { tone: 'info' });
    const message = some(ids, 'marked as shipped', 'marked as shipped');
    update(ids, { sent: true, sentAt: Date.now() }, message, 'Shipped');
  },
  pay(chosen) {
    const ids = chosen.filter(({ payment }) => payment === 'unpaid').map(({ id }) => id);
    if (!ids.length) return say('None of these orders is unpaid', { tone: 'info' });
    update(ids, { payment: 'paid' }, some(ids, 'marked as paid', 'marked as paid'), 'Paid');
  },
  slips: printSlips,
  cancel: (chosen) => cancelOrders(chosen, orderList.show),
};
find('#orders').addEventListener('click', ({ target }) => {
  const button = target.closest('button');
  if (!button) return;
  const { do: action, cancel, copyNumber, slip, value } = button.dataset;
  if (action) return actions[action](orderList.chosen());
  if (cancel) return actions.cancel(orders.filter(({ id }) => id === cancel));
  if (slip) return printSlips(orders.filter(({ id }) => id === slip));
  if (copyNumber) return copyText(copyNumber);
  const name = button.closest('[data-choice]')?.dataset.choice;
  if (!name || value === undefined) return;
  const { id } = button.closest('tr').dataset;
  const order = orders.find((one) => one.id === id);
  if (value === String(order[name])) return;
  // Canceling asks what happens to the pieces, wherever it begins.
  if (value === 'canceled') return actions.cancel([order]);
  const [state] = payments[value] ?? [];
  if (name === 'payment')
    update([id], { payment: value }, `${id} is ${state.toLowerCase()}`, state);
  else if (value === 'true') actions.ship([order]);
  else update([id], { sent: false, sentAt: 0 }, `${id} is back in To ship`, 'Back in To ship');
});
find('#export').addEventListener('click', () => {
  const found = orderList.found();
  download('orders.csv', [
    ['Order', 'Date', 'Customer', 'Payment', 'Shipped', 'Total'],
    ...found.map((order) => [
      order.id,
      isoDay(order.created),
      customerOf(order).name,
      order.payment,
      order.sent ? 'yes' : 'no',
      order.total.toFixed(2),
    ]),
  ]);
  say(count(found.length, 'order') + ' exported');
});
