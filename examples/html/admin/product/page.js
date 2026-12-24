import { categories, change, glazes, products, stockOf } from '../data.js';
import { count, fill, find, html, icon, money, number, say } from '../admin.js';
import { tile } from '../glaze.js';

const params = new URLSearchParams(location.search);
const known = products.find(({ id }) => id === params.get('id'));
const copied = products.find(({ id }) => id === params.get('copy'));
const empty = {
  id: '',
  name: '',
  category: categories[0],
  price: '',
  before: 0,
  weight: '',
  photos: [],
  variants: [{ glaze: 'Oat', size: '', sku: '', price: '', stock: 0 }],
  state: 'draft',
  featured: false,
  path: '',
  text: '',
  search: '',
};
const start =
  known ??
  (copied
    ? {
        ...copied,
        id: '',
        name: copied.name + ', copy',
        path: copied.path + '-copy',
        state: 'draft',
      }
    : empty);
let { variants } = start;

const form = find('#product');
const { elements } = form;
const photo = ({ id, glaze, alt }) =>
  html`<li data-part="file" data-value="${id}">
    <img src="${tile(glaze, { large: true })}" alt="${alt}" width="240" height="240" />
    <span data-part="name"><span>${glaze}</span></span>
  </li>`;

function rows() {
  fill(
    find('#variants tbody'),
    variants.map(
      ({ glaze, size, sku, price, stock }, i) =>
        html`<tr>
          <th scope="row">
            <select data-ui="select" name="glaze" aria-label="Glaze">
              ${Object.keys(glazes).map((name) => html`<option ${name === glaze && 'selected'}>${name}</option>`)}
            </select>
          </th>
          <td>
            <input
              data-ui="input"
              name="size"
              value="${size}"
              aria-label="Size"
              placeholder="One size"
              autocomplete="off"
            />
          </td>
          <td>
            <input
              data-ui="input"
              name="sku"
              value="${sku}"
              aria-label="SKU"
              autocomplete="off"
              spellcheck="false"
            />
          </td>
          <td data-numeric>
            <input
              data-ui="input"
              type="number"
              name="variant-price"
              value="${price}"
              min="0"
              step="0.5"
              inputmode="decimal"
              aria-label="Price in euros"
            />
          </td>
          <td data-numeric>
            <input
              data-ui="input"
              type="number"
              name="stock"
              value="${stock}"
              min="0"
              inputmode="numeric"
              aria-label="Stock"
            />
          </td>
          <td data-part="actions">
            <button
              type="button"
              data-ui="button"
              data-variant="ghost"
              data-size="sm"
              data-icon-only
              data-drop="${i}"
              aria-label="Remove ${glaze} ${size}"
              ${variants.length < 2 && 'disabled'}
            >
              ${icon('trash-2')}
            </button>
          </td>
        </tr>`,
    ),
  );
  note();
}
const read = () =>
  Array.from(find('#variants tbody').rows, (row) => {
    const value = (name) => row.querySelector(`[name="${name}"]`).value;
    return {
      glaze: value('glaze'),
      size: value('size').trim(),
      sku: value('sku').trim(),
      price: Number(value('variant-price')),
      stock: Number(value('stock')),
    };
  });
function note() {
  const now = read();
  find('#variants-note').textContent =
    `${count(now.length, 'variant')}, ${number(stockOf({ variants: now }))} pieces in stock`;
}
function found() {
  find('#found-path').textContent = 'tidewheel.example › shop › ' + (elements.path.value || '…');
  find('#found-name').textContent = elements.name.value || 'Name of the product';
  find('#found-text').textContent =
    elements.search.value || 'What people read under the name in a list of results.';
}
function set() {
  fill(
    elements.category,
    categories.map((name) => html`<option>${name}</option>`),
  );
  for (const name of ['name', 'category', 'price', 'weight', 'path', 'search', 'state'])
    elements[name].value = start[name];
  elements.before.value = start.before || '';
  elements.featured.checked = start.featured;
  fill(find('#photos [data-part="files"]'), start.photos.map(photo));
  // The grid gives new photos their handles, and notes their order.
  find('#photos').dispatchEvent(new Event('ui:refresh'));
  ({ variants } = start);
  rows();
  found();
  // What is in the fields now is what Discard goes back to.
  for (const field of elements) if ('defaultValue' in field) field.defaultValue = field.value;
}
// The editor goes back to its own text when the form is reset.
find('#text [data-part="document"]').innerHTML = start.text || '<p></p>';
elements.text.value = start.text;
set();

if (!known) {
  // The same page makes a new one, which has a place of its own in the menu.
  for (const link of document.querySelectorAll('#shell-menu details[open] a'))
    if (link.pathname.endsWith('/product/')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
} else {
  document.title = known.name + ' · Tidewheel admin';
  find('#title').textContent = known.name;
  find('#crumb').textContent = known.name;
  fill(
    find('#actions'),
    html`<a data-ui="button" data-variant="secondary" href="?copy=${known.id}"
        >${icon('copy')} Duplicate</a
      >
      <a data-ui="button" data-variant="secondary" href="../orders/?q=${known.id}"
        >${icon('package')} Orders</a
      >`,
  );
}

form.addEventListener('input', ({ target }) => {
  if (target.closest('#variants')) note();
  // The address follows the name until someone writes one.
  if (target === elements.name && !known) {
    elements.path.value = target.value
      .normalize('NFD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-');
  }
  found();
});
form.addEventListener('click', ({ target }) => {
  const drop = target.closest('[data-drop]')?.dataset.drop;
  if (!target.closest('#add') && drop === undefined) return;
  const now = read();
  variants =
    drop === undefined
      ? [...now, { ...now.at(-1), sku: '', stock: 0 }]
      : now.filter((_, i) => i !== Number(drop));
  rows();
  form.dispatchEvent(new Event('input', { bubbles: true }));
  if (drop === undefined) find('#variants tbody tr:last-child select').focus();
});
form.addEventListener('reset', () =>
  setTimeout(() => {
    set();
    // The variants were put back here, so the bar has to look again.
    find('[data-ui="action-bar"]').dispatchEvent(new Event('ui:refresh'));
  }),
);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  const order = new FormData(form).getAll('photos_order');
  const next = {
    ...start,
    name: data.name.trim(),
    category: data.category,
    price: Number(data.price),
    before: Number(data.before),
    weight: Number(data.weight),
    state: data.state,
    featured: 'featured' in data,
    path: data.path,
    search: data.search,
    text: data.text,
    variants: read(),
    photos: order.length
      ? order.map((id) => start.photos.find((photo) => photo.id === id)).filter(Boolean)
      : start.photos,
  };
  if (!known) {
    next.id = next.name.slice(0, 2).toUpperCase() + (200 + products.length);
    next.added = 0;
    change('products', [next.id], next);
    location.href = '?id=' + next.id;
    return;
  }
  const undo = change('products', [known.id], next);
  Object.assign(start, next);
  find('#title').textContent = next.name;
  find('#crumb').textContent = next.name;
  for (const field of elements) if ('defaultValue' in field) field.defaultValue = field.value;
  find('[data-ui="action-bar"]').dispatchEvent(new Event('ui:saved'));
  say(`${next.name} saved, from ${money(Math.min(...next.variants.map(({ price }) => price)))}`, {
    undo() {
      undo();
      location.reload();
    },
  });
});
