import { canShip, countries, customerOf, orders, productOf, record } from '../data.js';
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
  missing,
  money,
  payments,
  swatch,
  say,
  shippingOf,
  time,
  title,
} from '../admin.js';
import { cancelOrders, printSlips } from '../order-work.js';

const names = new Map(Object.entries(countries));
const asked = new URLSearchParams(location.search).get('id');
// Without a number in the address: the next one to pack.
const id = asked || (orders.find(canShip) ?? orders[0]).id;
const at = () => orders.findIndex((order) => order.id === id);
const when = (moment) => day(moment) + ', ' + time(moment);

/* The two fields. What someone is typing stays, whatever else happens to the order. */
const [tracking, note] = [find('#tracking'), find('#note-text')];
const isOpen = (field) => field.value.trim() !== field.defaultValue.trim();
function put(field, text) {
  if (!isOpen(field)) field.value = text;
  field.defaultValue = text;
}

function show() {
  const order = orders[at()];
  const customer = customerOf(order);
  const over = order.payment === 'canceled';
  title('Order ' + id);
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
          data-fui="button"
          data-variant="secondary"
          data-icon-only
          href="?id=${other.id}"
          aria-label="${words}"
          >${icon(glyph)}</a
        >`
      : html`<a
          data-fui="button"
          data-variant="secondary"
          data-icon-only
          aria-disabled="true"
          role="link"
          aria-label="${words}"
          >${icon(glyph)}</a
        >`;
  fill(
    find('#actions'),
    html`<div data-fui="button-group" role="group" aria-label="Other orders">
        ${step(newer, 'chevron-left', 'Newer order')}${step(older, 'chevron-right', 'Older order')}
      </div>
      <button type="button" data-fui="button" data-variant="secondary" data-do="print">
        ${icon('printer')} Print
      </button>
      ${
        order.payment === 'unpaid'
          ? html`<button type="button" data-fui="button" data-do="pay">
              ${icon('circle-check')} Mark as paid
            </button>`
          : canShip(order) &&
            html`<button type="button" data-fui="button" data-do="ship">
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
            <span data-fui="profile">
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
  put(tracking, order.tracking);
  for (const control of find('#shipping').elements) control.disabled = over;
  fill(
    find('#customer'),
    html`<div data-fui="stack">
      <div data-fui="profile">
        <span data-part="avatar" aria-hidden="true"
          ><span data-fui="avatar">${[...customer.name][0]}</span></span
        ><span data-part="identity"
          ><strong>${customer.name}</strong
          ><small
            >${count(orders.filter(({ customer }) => customer === order.customer).length, 'order')}</small
          ></span
        >
      </div>
      <address data-fui="text" data-size="sm">
        ${customer.street}<br />${customer.postcode} ${customer.city}<br />${names.get(customer.country) ?? customer.country}
      </address>
      <dl data-fui="description-list">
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
    html`<dl data-fui="description-list" data-align="end">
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
  put(note, order.note);
  const more = {
    Paid: `${money(order.total)}, ${order.method.toLowerCase()}`,
    Shipped: order.tracking && 'Tracking ' + order.tracking,
    'Order placed': order.promo && 'With the code ' + order.promo,
  };
  fill(
    find('#history'),
    [...order.history, ...order.log]
      .reverse()
      .sort((a, b) => b.at - a.at)
      .map(
        ({ at, title }) =>
          html`<li data-state="complete">
            <strong>${title}</strong>
            <p>${[when(at), more[title]].filter(Boolean).join(' · ')}</p>
          </li>`,
      ),
  );
  countMenu();
}
if (at() < 0) missing('order', id);
else show();

function update(patch, message, line = message) {
  const undo = record([id], patch, line);
  show();
  // What was pressed is drawn again or gone, so the keys go on at the next step or at the state.
  if (document.activeElement === document.body)
    (find('#actions [data-do="ship"]') ?? find('#states button'))?.focus({ preventScroll: true });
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
  if (button?.dataset.do === 'ship') {
    // A number that was typed for this step belongs to it.
    if (!find('#shipping').reportValidity()) return;
    const sent = { sent: true, sentAt: Date.now(), tracking: tracking.value.trim() };
    update(sent, `${id} marked as shipped`, 'Shipped');
  }
  const value = button?.dataset.value;
  if (!value || !button.closest('#states')) return;
  if (value === orders[at()].payment) return;
  if (value === 'canceled') cancelOrders([orders[at()]], show);
  else
    update({ payment: value }, `${id} is ${payments[value][0].toLowerCase()}`, payments[value][0]);
});
find('#shipping')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const number = tracking.value.trim();
  update({ tracking: number }, number ? 'Tracking number saved' : 'Tracking number removed');
});
find('#note')?.addEventListener('submit', (event) => {
  event.preventDefault();
  update({ note: note.value.trim() }, 'Note saved');
});
window.addEventListener('beforeunload', (event) => {
  if (isOpen(tracking) || isOpen(note)) event.preventDefault();
});
