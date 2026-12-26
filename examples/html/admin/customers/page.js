import { countries, customers, orders } from '../data.js';
import {
  about,
  badge,
  count,
  day,
  download,
  fill,
  find,
  html,
  icon,
  list,
  money,
  number,
  payments,
  saveFile,
  say,
} from '../admin.js';

const names = new Map(Object.entries(countries));
const known = new Map(
  customers.map(({ id }) => {
    const own = orders.filter(({ customer }) => customer === id);
    const paid = own.filter(({ payment }) => payment === 'paid');
    return [
      id,
      { own, last: own[0]?.created ?? 0, spent: paid.reduce((sum, { total }) => sum + total, 0) },
    ];
  }),
);
const from = ({ country }) => names.get(country) ?? country;
fill(
  find('#country'),
  html`<option value="">All</option>
    ${[...new Set(customers.map(({ country }) => country))]
      .sort((a, b) => (names.get(a) ?? a).localeCompare(names.get(b) ?? b))
      .map((code) => html`<option value="${code}">${names.get(code) ?? code}</option>`)}`,
);
/** Each figure over the list is a link to its rows. */
const kinds = {
  '': ['All customers', () => true],
  back: ['Came back', ({ id }) => known.get(id).own.length > 1],
  once: ['Bought once', ({ id }) => known.get(id).own.length === 1],
  news: ['Get the newsletter', ({ news }) => news],
};
fill(
  find('#kinds'),
  Object.entries(kinds).map(
    ([kind, [label, test]]) =>
      html`<dl data-fui="stat" data-size="sm">
        <dt>
          <a
            data-part="link"
            data-stay
            data-kind="${kind}"
            href="./"
            aria-describedby="kind-${kind}"
            >${label}</a
          >
        </dt>
        <dd data-part="value" id="kind-${kind}">
          <bdi>${number(customers.filter(test).length)}</bdi>
        </dd>
      </dl>`,
  ),
);

const face = ({ name }) => html`<span data-fui="avatar" aria-hidden="true">${[...name][0]}</span>`;
const customerList = list({
  form: find('#filters'),
  table: find('#customers table'),
  foot: find('#pages'),
  rows: () => customers,
  noun: 'customer',
  first: '-spent',
  tests: {
    q: ({ name, email, city }, text) =>
      text
        .toLowerCase()
        .split(/\s+/)
        .every((word) => [name, email, city].join(' ').toLowerCase().includes(word)),
    country: ({ country }, value) => country === value,
    kind: (customer, value) => kinds[value]?.[1](customer) ?? true,
  },
  sorts: {
    name: ({ name }) => name,
    country: from,
    last: ({ id }) => known.get(id).last,
    orders: ({ id }) => known.get(id).own.length,
    spent: ({ id }) => known.get(id).spent,
  },
  draw(customer) {
    const { own, last, spent } = known.get(customer.id);
    return html`<tr>
      <th scope="row">
        <span data-fui="profile"
          ><span data-part="avatar">${face(customer)}</span
          ><span data-part="identity"
            ><strong
              ><button
                type="button"
                data-fui="button"
                data-appearance="frameless"
                data-part="row-link"
                data-open="${customer.id}"
              >
                ${customer.name}
              </button></strong
            ><small>${customer.email}</small></span
          ></span
        >
      </th>
      <td>${customer.city}<small>${from(customer)}</small></td>
      <td>${last ? day(last) : 'None yet'}</td>
      <td data-numeric>${number(own.length)}</td>
      <td data-numeric>${money(spent)}</td>
    </tr>`;
  },
  empty: () =>
    html`<div data-fui="empty-state">
      <h3 data-part="title">No customers match these filters</h3>
      <p data-part="description">Take one away, or search for something shorter.</p>
      <div data-part="actions">
        <a data-fui="button" data-variant="secondary" data-stay href="./">Show all customers</a>
      </div>
    </div>`,
  after({ params, address }) {
    const now = kinds[params.get('kind')] ? params.get('kind') : '';
    for (const link of document.querySelectorAll('#kinds a')) {
      const { kind } = link.dataset;
      link.href = address({ kind, page: undefined });
      if (kind === now) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  },
});

find('#customers').addEventListener('click', ({ target }) => {
  const id = target.closest('[data-open]')?.dataset.open;
  if (!id) return;
  const customer = customers.find((entry) => entry.id === id);
  const { own, spent } = known.get(id);
  find('#customer-name').textContent = customer.name;
  fill(
    find('#customer-body'),
    html`<div class="sections">
      <dl data-fui="description-list">
        <div>
          <dt>Email</dt>
          <dd><a href="mailto:${customer.email}">${customer.email}</a></dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd><bdi>${customer.phone || 'Not given'}</bdi></dd>
        </div>
        <div>
          <dt>Address</dt>
          <dd>
            ${customer.street}<br />${customer.postcode} ${customer.city}<br />${from(customer)}
          </dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>${customer.account ? 'Has one' : 'Buys as a guest'}</dd>
        </div>
        <div>
          <dt>Newsletter</dt>
          <dd>${customer.news ? 'Yes' : 'No'}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd>${about(spent)} in ${count(own.length, 'order')}</dd>
        </div>
        ${
          customer.note &&
          html`<div>
            <dt>Note</dt>
            <dd>${customer.note}</dd>
          </div>`
        }
      </dl>
      <section aria-labelledby="customer-orders">
        <h3 data-fui="heading" data-size="sm" id="customer-orders">Latest orders</h3>
        <ul role="list" data-fui="item-list">
          ${own.slice(0, 6).map(
            (order) =>
              html`<li>
                <a data-fui="item" href="../order/?id=${order.id}"
                  ><span data-part="content"
                    ><strong>${order.id}</strong><small>${day(order.created)}</small></span
                  ><span data-part="trailing"
                    >${badge(...payments[order.payment])} ${money(order.total)}</span
                  ></a
                >
              </li>`,
          )}
        </ul>
      </section>
      <section aria-labelledby="customer-data">
        <div>
          <h3 data-fui="heading" data-size="sm" id="customer-data">Their data</h3>
          <p data-fui="text" data-size="sm" data-tone="muted">
            Everything the shop knows, for a customer who asks for it.
          </p>
        </div>
        <div>
          <button type="button" data-fui="button" data-variant="secondary" data-data="${id}">
            ${icon('download')} Save as a file
          </button>
        </div>
      </section>
    </div>`,
  );
  fill(
    find('#customer-foot'),
    html`<a
        data-fui="button"
        data-variant="secondary"
        href="../orders/?q=${encodeURIComponent(customer.email)}"
        >All orders</a
      ><a data-fui="button" href="mailto:${customer.email}">${icon('mail')} Write an email</a>`,
  );
  find('#customer').showModal();
});
find('#customer').addEventListener('click', ({ target }) => {
  const id = target.closest('[data-data]')?.dataset.data;
  if (!id) return;
  const customer = customers.find((entry) => entry.id === id);
  // The notes in an order are the team's own.
  const own = known.get(id).own.map(({ note, log, customer: _, ...order }) => ({
    ...order,
    created: new Date(order.created).toISOString(),
  }));
  const text = JSON.stringify({ ...customer, orders: own }, null, 2);
  saveFile(`${id}.json`, text, 'application/json');
  say(`Data of ${customer.name} saved`);
});
find('#export').addEventListener('click', () => {
  const found = customerList.found();
  download('customers.csv', [
    ['Name', 'Email', 'City', 'Country', 'Orders', 'Spent'],
    ...found.map((c) => [
      c.name,
      c.email,
      c.city,
      from(c),
      known.get(c.id).own.length,
      known.get(c.id).spent.toFixed(2),
    ]),
  ]);
  say(count(found.length, 'customer') + ' exported');
});
