import { change, countries, customerOf, orders, productOf } from '../data.js';
import {
  badge,
  choice,
  count,
  countMenu,
  day,
  fill,
  find,
  html,
  icon,
  money,
  payments,
  swatch,
  say,
  shippingOf,
  time,
} from '../admin.js';
import { cancelOrders, printSlips } from '../order-work.js';

const names = new Map(Object.entries(countries));
const asked = new URLSearchParams(location.search).get('id');
// Without a number in the address: the next one to pack.
const first = orders.find(({ payment, sent }) => payment === 'paid' && !sent) ?? orders[0];
const at = () =>
  Math.max(
    0,
    orders.findIndex(({ id }) => id === (asked ?? first.id)),
  );
const id = orders[at()].id;
const when = (moment) => day(moment) + ', ' + time(moment);

function show() {
  const order = orders[at()];
  const customer = customerOf(order);
  const over = order.payment === 'canceled';
  document.title = `Order ${id} · Tidewheel admin`;
  for (const place of document.querySelectorAll('[data-name]'))
    place.textContent = place.matches('h1') ? 'Order ' + id : id;
  find('#placed').textContent = `${when(order.created)}, ${order.method.toLowerCase()}`;
  fill(find('#states'), [
    choice({
      id: 'payment-state',
      name: 'payment',
      label: 'Payment',
      words: payments[order.payment][0],
      tone: payments[order.payment][1],
      options: Object.entries(payments).map(([value, [text]]) => [
        value,
        text,
        value === order.payment,
      ]),
    }),
    !over && badge(...shippingOf(order)),
  ]);
  const [newer, older] = [orders[at() - 1], orders[at() + 1]];
  const step = (other, glyph, words) =>
    other
      ? html`<a
          data-ui="button"
          data-variant="secondary"
          data-icon-only
          href="?id=${other.id}"
          aria-label="${words}"
          >${icon(glyph)}</a
        >`
      : html`<a
          data-ui="button"
          data-variant="secondary"
          data-icon-only
          aria-disabled="true"
          role="link"
          aria-label="${words}"
          >${icon(glyph)}</a
        >`;
  fill(
    find('#actions'),
    html`<div data-ui="button-group" role="group" aria-label="Other orders">
        ${step(newer, 'chevron-left', 'Newer order')}${step(older, 'chevron-right', 'Older order')}
      </div>
      <button type="button" data-ui="button" data-variant="secondary" data-do="print">
        ${icon('printer')} Print
      </button>
      ${
        order.payment === 'unpaid'
          ? html`<button type="button" data-ui="button" data-do="pay">
              ${icon('circle-check')} Mark as paid
            </button>`
          : order.payment === 'paid' &&
            !order.sent &&
            html`<button type="button" data-ui="button" data-do="ship">
              ${icon('truck')} Mark as shipped
            </button>`
      }`,
  );
  fill(
    find('#items'),
    order.items.map(
      (item) =>
        html`<tr>
          <th scope="row">
            <span data-ui="profile">
              <span data-part="avatar">${swatch(item.glaze)}</span>
              <span data-part="identity"
                ><a data-part="link" href="../product/?id=${item.product}"
                  >${productOf(item.product)?.name ?? item.name}</a
                ><small
                  >${[item.glaze, item.size, item.sku].filter(Boolean).join(' · ')}</small
                ></span
              >
            </span>
          </th>
          <td data-numeric>${money(item.price)}</td>
          <td data-numeric>${item.count}</td>
          <td data-numeric>${money(item.price * item.count)}</td>
        </tr>`,
    ),
  );
  const goods = order.items.reduce((sum, item) => sum + item.price * item.count, 0);
  fill(
    find('#sums'),
    html`<div>
        <dt>${count(order.items.length, 'product')}</dt>
        <dd>${money(goods)}</dd>
      </div>
      ${
        order.discount > 0 &&
        html`<div>
          <dt>Discount, ${order.promo}</dt>
          <dd>−${money(order.discount)}</dd>
        </div>`
      }
      <div>
        <dt>Shipping</dt>
        <dd>${order.shipping ? money(order.shipping) : 'Free'}</dd>
      </div>
      <div data-part="total">
        <dt>Total</dt>
        <dd>${money(order.total)}</dd>
      </div>`,
  );
  // Nothing leaves the shop for an order that was canceled before.
  find('#shipping').closest('section').hidden = over && !order.sent;
  fill(find('#shipping-state'), over ? '' : badge(...shippingOf(order)));
  find('#tracking').value = order.tracking;
  for (const control of find('#shipping').elements) control.disabled = over;
  fill(
    find('#customer'),
    html`<div data-ui="stack">
      <div data-ui="profile">
        <span data-part="avatar" aria-hidden="true"
          ><span data-ui="avatar">${[...customer.name][0]}</span></span
        ><span data-part="identity"
          ><strong>${customer.name}</strong
          ><small
            >${count(orders.filter(({ customer }) => customer === order.customer).length, 'order')}</small
          ></span
        >
      </div>
      <address data-ui="text" data-size="sm">
        ${customer.street}<br />${customer.postcode} ${customer.city}<br />${names.get(customer.country) ?? customer.country}
      </address>
      <dl data-ui="description-list">
        <div>
          <dt>Email</dt>
          <dd><a href="mailto:${customer.email}">${customer.email}</a></dd>
        </div>
        ${
          customer.phone &&
          html`<div>
            <dt>Phone</dt>
            <dd>
              <a href="tel:${customer.phone.replaceAll(' ', '')}"><bdi>${customer.phone}</bdi></a>
            </dd>
          </div>`
        }
      </dl>
    </div>`,
  );
  fill(
    find('#payment'),
    html`<dl data-ui="description-list" data-align="end">
      <div>
        <dt>Method</dt>
        <dd>${order.method}</dd>
      </div>
      <div>
        <dt>
          ${order.payment === 'refunded' ? 'Returned' : order.payment === 'paid' ? 'Received' : 'Open'}
        </dt>
        <dd>${money(over ? 0 : order.total)}</dd>
      </div>
    </dl>`,
  );
  find('#note-text').value = order.note;
  const history = [
    ...order.log,
    order.sent &&
      order.sentAt && {
        at: order.sentAt,
        title: 'Shipped',
        text: order.tracking && 'Tracking ' + order.tracking,
      },
    order.payment !== 'unpaid' &&
      !over && {
        at: order.created + 60_000,
        title: 'Paid',
        text: `${money(order.total)}, ${order.method.toLowerCase()}`,
      },
    {
      at: order.created,
      title: 'Order placed',
      text: order.promo && 'With the code ' + order.promo,
    },
  ].filter(Boolean);
  fill(
    find('#history'),
    history
      .sort((a, b) => b.at - a.at)
      .map(
        ({ at, title, text }) =>
          html`<li data-state="complete">
            <strong>${title}</strong>
            <p>${[when(at), text].filter(Boolean).join(' · ')}</p>
          </li>`,
      ),
  );
  countMenu();
}
show();

function update(patch, message, log) {
  const order = orders[at()];
  const undo = change('orders', [id], {
    ...patch,
    log: [...order.log, { at: Date.now(), title: log ?? message }],
  });
  show();
  say(message, {
    undo() {
      undo();
      show();
    },
  });
}
document.addEventListener('click', ({ target }) => {
  const button = target.closest('button');
  if (button?.dataset.do === 'print') printSlips([orders[at()]]);
  if (button?.dataset.do === 'pay') update({ payment: 'paid' }, `${id} marked as paid`, 'Paid');
  if (button?.dataset.do === 'ship')
    update({ sent: true, sentAt: Date.now() }, `${id} marked as shipped`, 'Marked as shipped');
  const value = button?.dataset.value;
  if (!value || !button.closest('#states')) return;
  if (value === 'canceled') cancelOrders([orders[at()]], show);
  else
    update({ payment: value }, `${id} is ${payments[value][0].toLowerCase()}`, payments[value][0]);
});
find('#shipping').addEventListener('submit', (event) => {
  event.preventDefault();
  const tracking = find('#tracking').value.trim();
  update({ tracking }, tracking ? 'Tracking number saved' : 'Tracking number removed');
});
find('#note').addEventListener('submit', (event) => {
  event.preventDefault();
  update({ note: find('#note-text').value.trim() }, 'Note saved');
});
