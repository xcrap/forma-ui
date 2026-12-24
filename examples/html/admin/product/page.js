import {
  categories,
  change,
  glazes,
  isKept,
  newProductId,
  products,
  slug,
  stockOf,
} from '../data.js';
import { count, fill, find, html, icon, missing, money, number, say, title } from '../admin.js';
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
        featured: false,
        // A SKU is of one thing only, and nothing of the new one is on the shelf yet.
        variants: copied.variants.map((variant) => ({ ...variant, sku: '', stock: 0 })),
      }
    : empty);
let { variants } = start;

const form = find('#product');
const { elements } = form;
const photo = ({ id, glaze, name = glaze, alt, src = tile(glaze, { large: true }) }) =>
  html`<li data-part="file" data-value="${id}">
    <img src="${src}" alt="${alt}" width="240" height="240" />
    <span data-part="name"><span>${name}</span></span>
    <button type="button" data-part="remove" aria-label="Remove ${name}">${icon('x')}</button>
  </li>`;

/*
  New photos. A shop would send them to its server here. This one keeps them in the browser, which
  has little room, so they are made as small as the largest place where they are shown.
*/
const taken = new Map();
const pending = new Set();
async function shrink(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 480 / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
find('#photos').addEventListener('fui:upload', (event) => {
  event.preventDefault();
  const { file, done, fail } = event.detail;
  const work = shrink(file)
    .then((src) => {
      const id = `photo-${Date.now()}-${taken.size}`;
      const name = file.name.replace(/\.\w+$/, '');
      taken.set(id, { id, name, alt: name, src });
      done(id);
    })
    .catch(() => fail('This picture cannot be opened.'))
    .finally(() => pending.delete(work));
  pending.add(work);
});

function rows() {
  fill(
    find('#variants tbody'),
    variants.map(
      ({ glaze, size, sku, price, stock }, i) =>
        html`<tr>
          <th scope="row">
            <div data-fui="select-menu" data-search="never">
              <label for="glaze-${i}" class="unseen">Glaze</label>
              <select data-fui="select" id="glaze-${i}" name="glaze">
                ${Object.keys(glazes).map((name) => html`<option ${name === glaze && 'selected'}>${name}</option>`)}
              </select>
            </div>
          </th>
          <td>
            <input
              data-fui="input"
              name="size"
              value="${size}"
              aria-label="Size"
              placeholder="One size"
              autocomplete="off"
            />
          </td>
          <td>
            <input
              data-fui="input"
              name="sku"
              value="${sku}"
              aria-label="SKU"
              autocomplete="off"
              spellcheck="false"
            />
          </td>
          <td data-numeric>
            <input
              data-fui="input"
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
              data-fui="input"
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
              data-fui="button"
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
      // Without a price of its own it costs what the product costs.
      price: Number(value('variant-price') || elements.price.value),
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
  find('#photos').dispatchEvent(new Event('fui:refresh'));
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

const bar = find('[data-fui="action-bar"]');
const asked = params.get('id') ?? params.get('copy');
if (asked && !known && !copied) {
  missing('product', asked);
} else if (!known) {
  // Nothing has it yet, so the way to keep it is there from the start.
  const open = () => bar.setAttribute('data-open', '');
  bar.addEventListener('fui:changes', open);
  open();
  find('[data-part="message"]', bar).textContent = 'Not in the shop yet';
  find('[type="submit"]', bar).textContent = 'Add product';
  // The same page makes a new one, which has a place of its own in the menu.
  for (const link of document.querySelectorAll('#shell-menu details[open] a'))
    if (link.pathname.endsWith('/product/')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
} else {
  title(known.name);
  find('#title').textContent = known.name;
  find('#crumb').textContent = known.name;
  fill(
    find('#actions'),
    html`<a data-fui="button" data-variant="secondary" href="?copy=${encodeURIComponent(known.id)}"
        >${icon('copy')} Duplicate</a
      >
      <a
        data-fui="button"
        data-variant="secondary"
        href="../orders/?q=${encodeURIComponent(known.id)}"
        >${icon('package')} Orders</a
      >`,
  );
}

form.addEventListener('input', ({ target }) => {
  if (target.closest('#variants')) note();
  // The address follows the name until someone writes one.
  if (target === elements.name && !known) {
    elements.path.value = slug(target.value);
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
  // Its choice of glazes starts a moment later.
  if (drop === undefined)
    setTimeout(() => find('#variants tbody tr:last-child [data-part="trigger"]').focus());
});
form.addEventListener('reset', () =>
  setTimeout(() => {
    set();
    // The variants were put back here, so the bar has to look again.
    bar.dispatchEvent(new Event('fui:refresh'));
  }),
);
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  await Promise.all(pending);
  const data = Object.fromEntries(new FormData(form));
  const photos = new Map([...start.photos.map((one) => [one.id, one]), ...taken]);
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
    photos: new FormData(form)
      .getAll('photos_order')
      .map((id) => photos.get(id))
      .filter(Boolean),
  };
  if (!known) next.id = newProductId(next.name);
  const undo = change('products', [next.id], next);
  if (!isKept) {
    undo();
    return say('This browser cannot keep it. Fewer photos may help.', { tone: 'danger' });
  }
  if (!known) {
    bar.dispatchEvent(new Event('fui:saved'));
    location.href = '?id=' + encodeURIComponent(next.id);
    return;
  }
  Object.assign(start, next);
  find('#title').textContent = next.name;
  find('#crumb').textContent = next.name;
  for (const field of elements) if ('defaultValue' in field) field.defaultValue = field.value;
  bar.dispatchEvent(new Event('fui:saved'));
  say(`${next.name} saved, from ${money(Math.min(...next.variants.map(({ price }) => price)))}`, {
    undo() {
      undo();
      location.reload();
    },
  });
});
