import { categories, change, glazes, isLow, products, settings, stockOf } from '../data.js';
import {
  badge,
  count,
  fill,
  find,
  html,
  icon,
  list,
  money,
  number,
  picture,
  say,
} from '../admin.js';

const views = {
  '': ['All', () => true],
  live: ['In the shop', ({ state }) => state === 'live'],
  low: ['Low stock', isLow, 'Nothing is low on stock', 'What runs out shows up here in time.'],
  front: ['Front page', ({ featured }) => featured],
  hidden: ['Hidden', ({ state }) => state === 'hidden'],
  draft: ['Drafts', ({ state }) => state === 'draft'],
};
const choices = (names) =>
  html`<option value="">All</option>
    ${names.map((name) => html`<option>${name}</option>`)}`;
fill(find('#category'), choices(categories));
fill(find('#glaze'), choices(Object.keys(glazes)));

function row(product) {
  const { id, name, category, variants, price, before, state } = product;
  const stock = stockOf(product);
  const left = !stock ? 'Sold out' : number(stock) + (stock <= settings.lowLimit ? ' left' : '');
  const kinds = new Set(variants.map(({ glaze }) => glaze)).size;
  const address = encodeURIComponent(id);
  return html`<tr data-id="${id}" ${state !== 'live' && 'data-muted'}>
    <td><input type="checkbox" data-fui="checkbox" value="${id}" aria-label="Select ${name}" /></td>
    <th scope="row">
      <span data-fui="profile">
        <span data-part="avatar">${picture(product)}</span>
        <span data-part="identity"
          ><a data-part="row-link" href="../product/?id=${address}">${name}</a
          ><small
            >${id} ·
            ${count(kinds, 'glaze')}${variants.length > kinds && ', ' + count(variants.length / kinds, 'size')}</small
          ></span
        >
      </span>
    </th>
    <td data-hide-below="md">${category}</td>
    <td data-numeric data-value="${stock}">
      <div data-fui="popover">
        <button
          type="button"
          ${
            stock > settings.lowLimit
              ? html`data-fui="button" data-appearance="frameless" style="--fui-button-weight: 400"`
              : html`data-fui="badge" data-appearance="frameless" data-dot
                data-tone="${stock ? 'warning' : 'danger'}"`
          }
          popovertarget="stock-${id}"
          aria-label="Stock of ${name}: ${left}"
        >
          ${left}
        </button>
        <div
          id="stock-${id}"
          popover="auto"
          data-part="surface"
          data-align="end"
          data-narrow="sheet"
          role="group"
          aria-label="Stock of ${name}"
        ></div>
      </div>
    </td>
    <td data-numeric>
      ${money(price)}${before > price && html`<small><s>${money(before)}</s></small>`}
    </td>
    <td>
      ${
        state === 'draft'
          ? badge('Draft')
          : html`<input
              type="checkbox"
              switch
              role="switch"
              data-fui="switch"
              data-state
              aria-label="${name} in the shop"
              ${state === 'live' && 'checked'}
            />`
      }
    </td>
    <td data-part="actions">
      <a
        data-fui="button"
        data-variant="ghost"
        data-size="sm"
        data-icon-only
        href="../product/?id=${address}"
        aria-label="Edit ${name}"
        >${icon('pencil')}</a
      >
      <div data-fui="dropdown">
        <button
          type="button"
          data-fui="button"
          data-variant="ghost"
          data-size="sm"
          data-icon-only
          data-indicator="none"
          popovertarget="menu-${id}"
          aria-haspopup="menu"
          aria-label="Actions for ${name}"
        >
          ${icon('ellipsis')}
        </button>
        <div
          id="menu-${id}"
          popover="auto"
          data-part="panel"
          role="menu"
          aria-label="Actions for ${name}"
        >
          <a role="menuitem" href="../product/?copy=${address}">${icon('copy')} Duplicate</a>
          <a role="menuitem" href="../orders/?q=${address}">${icon('package')} Orders with it</a>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked="${String(!!product.featured)}"
            data-front="${id}"
          >
            On the front page
          </button>
          <div role="separator"></div>
          <button type="button" role="menuitem" data-tone="danger" data-remove="${id}">
            ${icon('trash-2')} Delete
          </button>
        </div>
      </div>
    </td>
  </tr>`;
}

const productList = list({
  form: find('#filters'),
  table: find('#products table'),
  foot: find('#pages'),
  rows: () => products,
  noun: 'product',
  first: 'name',
  tests: {
    view: (product, view) => views[view]?.[1](product) ?? true,
    q: ({ name, id, variants }, text) =>
      text
        .toLowerCase()
        .split(/\s+/)
        .every((word) =>
          [name, id, ...variants.map(({ sku }) => sku)].join(' ').toLowerCase().includes(word),
        ),
    category: ({ category }, value) => category === value,
    glaze: ({ variants }, value) => variants.some(({ glaze }) => glaze === value),
    price({ price, before }, value) {
      if (value === 'offer') return before > price;
      const [from, to] = value.split('-').map(Number);
      return price >= from && (!to || price < to);
    },
  },
  sorts: {
    name: ({ name }) => name,
    category: ({ category }) => category,
    stock: stockOf,
    price: ({ price }) => price,
  },
  draw: row,
  empty(filtered, view) {
    const [, , title, words] = views[view] ?? [];
    return html`<div data-fui="empty-state">
      <h3 data-part="title">
        ${title ?? (filtered ? 'No products match these filters' : 'No products yet')}
      </h3>
      <p data-part="description">
        ${words ?? (filtered ? 'Take one away, or search for something shorter.' : 'Add the first one and it shows up here.')}
      </p>
      <div data-part="actions">
        <a
          data-fui="button"
          data-variant="secondary"
          ${filtered ? html`data-stay href="./"` : html`href="../product/"`}
          >${filtered ? 'Show all products' : 'New product'}</a
        >
      </div>
    </div>`;
  },
  after({ params, address }) {
    const now = params.get('view') ?? '';
    fill(
      find('#views'),
      Object.entries(views).map(
        ([view, [label, test]]) =>
          html`<a
            data-stay
            href="${address({ view, page: undefined })}"
            ${view === now && html`aria-current="page"`}
            >${label} <span data-part="count">${number(products.filter(test).length)}</span></a
          >`,
      ),
    );
    find('#summary').textContent =
      `${count(products.length, 'product')}, ${number(products.reduce((all, product) => all + stockOf(product), 0))} pieces on the shelf`;
    for (const link of document.querySelectorAll('#shell-menu details a')) {
      const here = new URL(link.href);
      if (!here.pathname.endsWith('/products/')) continue;
      const on = (here.searchParams.get('view') ?? '') === (now === 'low' ? now : '');
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  },
});

function update(ids, patch, message) {
  const undo = change('products', ids, patch);
  productList.show();
  say(message, {
    undo() {
      undo();
      productList.show();
    },
  });
}
const named = (rows) => (rows.length === 1 ? rows[0].name : count(rows.length, 'product'));
const idsOf = (rows) => rows.map(({ id }) => id);
const actions = {
  show: (rows) =>
    update(
      idsOf(rows),
      { state: 'live' },
      named(rows) + (rows.length === 1 ? ' is' : ' are') + ' in the shop',
    ),
  hide: (rows) =>
    update(
      idsOf(rows),
      { state: 'hidden' },
      named(rows) + (rows.length === 1 ? ' is' : ' are') + ' hidden',
    ),
  remove: (rows) => update(idsOf(rows), null, named(rows) + ' deleted'),
  prices(rows) {
    find('#prices-note').textContent = `For ${named(rows)}, with every glaze and size.`;
    preview();
    find('#prices').showModal();
  },
};

/* The dialog shows what every price becomes before anything changes. */
const form = find('#prices-form');
function next(price) {
  const { way, amount, unit } = Object.fromEntries(new FormData(form));
  const step = unit === 'percent' ? (price * amount) / 100 : Number(amount);
  const then = way === '0' ? Number(amount) : price + way * step;
  return Math.max(0, Math.round(then * 2) / 2);
}
function preview() {
  const set = form.elements.way.value === '0';
  form.elements.unit.disabled = set;
  fill(
    find('#prices-rows'),
    productList.chosen().map(
      ({ name, price }) =>
        html`<tr>
          <th scope="row">${name}</th>
          <td data-numeric>${money(price)}</td>
          <td data-numeric>${money(next(price))}</td>
        </tr>`,
    ),
  );
}
form.addEventListener('input', preview);
form.addEventListener('submit', () => {
  const rows = productList.chosen();
  const offer = form.elements.offer.checked;
  update(
    idsOf(rows),
    (product) => ({
      price: next(product.price),
      before: offer && next(product.price) < product.price ? product.price : 0,
      variants: product.variants.map((variant) => ({ ...variant, price: next(variant.price) })),
    }),
    `Prices of ${named(rows)} changed`,
  );
});

find('#products').addEventListener('click', ({ target }) => {
  const { do: action, remove, front } = target.closest('button')?.dataset ?? {};
  if (action) actions[action](productList.chosen());
  if (remove) actions.remove(products.filter(({ id }) => id === remove));
  if (front) {
    const { name, featured } = products.find(({ id }) => id === front);
    update(
      [front],
      { featured: !featured },
      name + (featured ? ' is off the front page' : ' is on the front page'),
    );
  }
});

/* The number of pieces opens the stock of every glaze and size, drawn when someone asks for it. */
find('#products').addEventListener(
  'beforetoggle',
  ({ target, newState }) => {
    if (newState !== 'open' || !target.id.startsWith('stock-')) return;
    const { id, variants } = products.find((product) => 'stock-' + product.id === target.id);
    fill(
      target,
      html`<form data-stock="${id}" data-fui="stack" style="--fui-field-label-width: 8rem">
        ${variants.map(
          ({ glaze, size, stock }, i) =>
            html`<div data-fui="field" data-layout="inline" data-size="sm">
              <label for="pieces-${id}-${i}">${[glaze, size].filter(Boolean).join(', ')}</label>
              <input
                data-fui="input"
                type="number"
                id="pieces-${id}-${i}"
                name="${i}"
                value="${stock}"
                min="0"
                inputmode="numeric"
                required
              />
            </div>`,
        )}
        <div data-fui="cluster" data-align="end">
          <button type="submit" data-fui="button" data-size="sm">Save stock</button>
        </div>
      </form>`,
    );
  },
  true,
);
find('#products').addEventListener('submit', (event) => {
  const { stock: id } = event.target.dataset;
  if (!id) return;
  event.preventDefault();
  const data = new FormData(event.target);
  const { name, variants } = products.find((product) => product.id === id);
  const next = variants.map((variant, i) => ({ ...variant, stock: Number(data.get(String(i))) }));
  const [was, now] = [stockOf({ variants }), stockOf({ variants: next })];
  update([id], { variants: next }, `${name}: ${number(was)} to ${number(now)} in stock`);
});
find('#products').addEventListener('change', ({ target }) => {
  if (!target.matches('[data-state]')) return;
  const product = products.find(({ id }) => id === target.closest('tr').dataset.id);
  actions[target.checked ? 'show' : 'hide']([product]);
});
