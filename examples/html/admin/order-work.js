/* What can be done with an order from the list and from its own page: cancel it, print its slips. */
import { change, countries, customerOf, productOf, record, settings } from './data.js';
import { count, date, fill, find, html, say } from './admin.js';

const names = new Map(Object.entries(countries));
const piecesOf = (list) =>
  list.reduce((all, { items }) => all + items.reduce((sum, item) => sum + item.count, 0), 0);

const dialog = document.createElement('dialog');
dialog.dataset.fui = 'dialog';
dialog.dataset.size = 'sm';
dialog.setAttribute('aria-labelledby', 'cancel-title');
fill(
  dialog,
  html`<form method="dialog">
    <h2 id="cancel-title"></h2>
    <div data-part="body">
      <div data-fui="stack">
        <p id="cancel-text"></p>
        <label
          ><input type="checkbox" data-fui="checkbox" name="restock" checked />
          <span id="cancel-stock"></span
        ></label>
      </div>
    </div>
    <div data-part="footer">
      <button type="button" data-fui="button" data-variant="secondary" data-dialog-close>
        Keep
      </button>
      <button type="submit" data-fui="button" data-variant="danger" id="cancel-do"></button>
    </div>
  </form>`,
);
document.body.append(dialog);

/** Asks what happens to the pieces. `show` draws the page again, now and after Undo. */
export function cancelOrders(chosen, show) {
  const open = chosen.filter(({ payment }) => payment !== 'canceled');
  if (!open.length) return say('These orders are canceled already', { tone: 'info' });
  const one = open.length === 1;
  const words = one ? 'order ' + open[0].id : count(open.length, 'order');
  const paid = open.filter(({ payment }) => payment === 'paid').length;
  find('#cancel-title').textContent = `Cancel ${words}?`;
  find('#cancel-text').textContent = !paid
    ? 'Nothing has been paid yet.'
    : one
      ? 'It is paid. Send the money back from your payment provider.'
      : `${count(paid, 'order')} ${paid === 1 ? 'is' : 'are'} paid. Send the money back from your payment provider.`;
  find('#cancel-stock').textContent = `Put ${count(piecesOf(open), 'piece')} back in stock`;
  find('#cancel-do').textContent = one ? 'Cancel order' : `Cancel ${words}`;
  const form = find('form', dialog);
  form.reset();
  form.onsubmit = () => {
    const undo = [
      record(
        open.map(({ id }) => id),
        { payment: 'canceled' },
        'Canceled',
      ),
    ];
    if (form.elements.restock.checked) {
      const items = open.flatMap((order) => order.items);
      const known = [...new Set(items.map(({ product }) => product))].filter(productOf);
      undo.push(
        change('products', known, (product) => ({
          variants: product.variants.map((variant) => ({
            ...variant,
            stock: items
              .filter(({ sku }) => sku === variant.sku)
              .reduce((sum, item) => sum + item.count, variant.stock),
          })),
        })),
      );
    }
    show();
    say(one ? `${open[0].id} canceled` : `${words} canceled`, {
      undo() {
        for (const back of undo) back();
        show();
      },
    });
  };
  dialog.showModal();
}

/** One sheet of paper for every order, with what goes into the box. */
export function printSlips(chosen) {
  find('#slips')?.remove();
  const slips = document.createElement('div');
  slips.id = 'slips';
  fill(
    slips,
    chosen.map((order) => {
      const { name, street, postcode, city, country } = customerOf(order);
      return html`<article>
        <header>
          <div data-fui="page-header">
            <div data-part="above">${settings.shop}</div>
            <div data-part="heading">
              <h1 data-part="title">Order ${order.id}</h1>
              <p data-part="description">${date(order.created)}</p>
            </div>
          </div>
          <address data-fui="text">
            <strong>${name}</strong><br />${street}<br />${postcode} ${city}<br />${names.get(country) ?? country}
          </address>
        </header>
        <table data-fui="table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Glaze and size</th>
              <th scope="col">SKU</th>
              <th scope="col" data-numeric>Pieces</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map(
              (item) =>
                html`<tr>
                  <th scope="row">${item.name}</th>
                  <td>${[item.glaze, item.size].filter(Boolean).join(', ')}</td>
                  <td>${item.sku}</td>
                  <td data-numeric>${item.count}</td>
                </tr>`,
            )}
          </tbody>
        </table>
      </article>`;
    }),
  );
  document.body.append(slips);
  window.addEventListener('afterprint', () => slips.remove(), { once: true });
  window.print();
}
