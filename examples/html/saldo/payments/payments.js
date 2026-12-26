import { enhance, notify } from '../../../../packages/core/src/index.js';
import {
  accounts,
  ask,
  cards,
  categories,
  dayOf,
  daysFrom,
  editPayment,
  payments,
  people,
  personOf,
  requests,
  takeBack,
  wayOf,
} from '../data.js';
import {
  amount,
  byDay,
  clock,
  day,
  drawSearch,
  figure,
  fill,
  find,
  fullDate,
  home,
  html,
  money,
  monthOf,
  once,
  row,
  say,
} from '../saldo.js';

const form = find('#filters');
const options = (list) =>
  html`<option value="">All</option>
    ${list.map(([value, name]) => html`<option value="${value}">${name}</option>`)}`;
fill(form.elements.category, options(Object.entries(categories)));
fill(form.elements.account, options(Object.entries(accounts).map(([id, { name }]) => [id, name])));

/* The filters are in the address, so a filtered list can be kept and sent, and Back returns to it. */
const asked = new URLSearchParams(location.search);
const kept = ['q', 'from', 'to', 'category', 'account'];
for (const name of kept) form.elements[name].value = asked.get(name) ?? '';
let filters = Object.fromEntries(kept.map((name) => [name, form.elements[name].value]));

/** What is typed is looked for in the names and notes, and as the beginning of an amount. */
function found() {
  const { q, from, to, category, account } = filters;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const start = from ? +new Date(from + 'T00:00') : -Infinity;
  const end = to ? +daysFrom(new Date(to + 'T00:00'), 1) : Infinity;
  const list = payments(account || undefined).filter((payment) => {
    const sum = money(Math.abs(payment.amount));
    const text = [payment.name, payment.note, payment.memo].join(' ').toLowerCase();
    return (
      payment.at >= start &&
      payment.at < end &&
      (!category || payment.category === category) &&
      words.every(
        (word) =>
          text.includes(word) ||
          (/\d/.test(word) && sum.replace(/[€,]/g, '').startsWith(word.replace(/[€,]/g, ''))),
      )
    );
  });
  return account ? list : once(list);
}

/** What went out and what came in. Money that stayed with its owner is neither. */
function sums(list) {
  let [out, into] = [0, 0];
  for (const { amount: cents, own } of list)
    if (own && !filters.account) continue;
    else if (cents < 0) out -= cents;
    else into += cents;
  return { out, into };
}
const plural = (count, word) => `${count.toLocaleString('en-GB')} ${word}${count === 1 ? '' : 's'}`;

/* The ledger: the day and its sum in the margin, and what was paid beside them. */
const first = 14;
let shown = first;
function draw() {
  const list = found();
  const days = byDay(list);
  const { out, into } = sums(list);
  const said = [out && `${money(out)} out`, into && `${money(into)} in`].filter(Boolean).join(', ');
  fill(
    find('#summary'),
    list.length
      ? html`<span>${plural(list.length, 'payment')} since ${fullDate(list.at(-1).at)}.</span>
          <span>${said}${said && '.'}</span>`
      : 'Nothing found.',
  );

  const months = new Map();
  for (const entry of days.slice(0, shown)) {
    const name = monthOf(entry[0]);
    months.set(name, [...(months.get(name) ?? []), entry]);
  }
  fill(
    find('#ledger'),
    list.length
      ? html`${[...months].map(([name, found]) => drawMonth(name, found))}
        ${
          days.length > shown &&
          html`<p class="earlier">
            <button type="button" data-fui="button" data-variant="secondary" data-earlier>
              Earlier payments
            </button>
          </p>`
        }`
      : html`<div data-fui="empty-state">
          <h2 data-part="title">No payment is like that</h2>
          <p data-part="description">Try another word, or a longer period.</p>
          <div data-part="actions">
            <button type="button" data-fui="button" data-variant="secondary" data-clear>
              Show all payments
            </button>
          </div>
        </div>`,
  );
}
const drawMonth = (name, days) =>
  html`<section class="month">
    <h2 data-fui="heading" data-size="sm">${name}</h2>
    ${days.map(([start, list]) => {
      const { out, into } = sums(list);
      return html`<section class="ledger-day">
        <header>
          <h3>${day(start)}</h3>
          ${out > 0 && html`<p>${money(out)} out</p>`} ${into > 0 && html`<p>${money(into)} in</p>`}
        </header>
        <ul role="list">
          ${list.map((payment) => row(payment, { kind: categories[payment.category] ?? 'Moved' }))}
        </ul>
      </section>`;
    })}
  </section>`;
draw();

function address(id) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  if (id) params.set('id', id);
  history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
}
form.addEventListener('fui:filter-change', (event) => {
  event.preventDefault();
  filters = Object.fromEntries(kept.map((name) => [name, event.detail.params.get(name) ?? '']));
  shown = first;
  address();
  draw();
});

find('#ledger').addEventListener('click', (event) => {
  const { target } = event;
  if (target.closest('[data-clear]')) find('[data-part="clear"]', form).click();
  if (target.closest('[data-earlier]')) {
    const last = find('#ledger').querySelectorAll('li a').length;
    shown += 30;
    draw();
    // The keyboard goes on where the new ones begin.
    find('#ledger').querySelectorAll('li a')[last]?.focus({ preventScroll: true });
  }
  const link = target.closest('a[data-id]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  open(link.dataset.id);
});

/* One payment, in the sheet at the side. */
const sheet = find('#payment');
let opened;
let stop;
const paymentOf = (id) => payments().find((payment) => payment.id === id);
const rowOf = (id) => find(`a[data-id="${CSS.escape(id)}"]`);
function open(id) {
  opened = paymentOf(id);
  if (!opened) return;
  drawPayment();
  if (!sheet.open) sheet.showModal();
  address(id);
}
sheet.addEventListener('close', () => {
  address();
  rowOf(opened.id)?.focus({ preventScroll: true });
});
/** Fill the sheet and wake what is in it. */
function fillSheet(markup) {
  stop?.();
  fill(sheet, markup);
  stop = enhance(sheet);
}
const size = (bytes) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

function facts(payment) {
  const { at, account, own, iban, id } = payment;
  const way = wayOf(payment);
  const card = cards().find((one) => one.account === account || one.id === account);
  return [
    ['When', `${day(at)}, ${clock(at)}`],
    own
      ? [
          'Accounts',
          payment.amount < 0
            ? `${accounts[account].name} to ${accounts[own].name}`
            : `${accounts[own].name} to ${accounts[account].name}`,
        ]
      : [payment.amount < 0 ? 'From' : 'To', accounts[account].name],
    ['How', way === 'Card' ? `Card ending ${card.number.slice(-4)}` : way],
    iban && ['Account number', iban],
    ['Reference', reference(id)],
  ].filter(Boolean);
}
/** The same twelve digits for the same payment. */
function reference(id) {
  let seed = 7;
  for (const letter of id) seed = (seed * 131 + letter.charCodeAt(0)) % 1e12;
  return String(seed)
    .padStart(12, '0')
    .replace(/(.{4})(?=.)/g, '$1 ');
}

function drawPayment() {
  const { name, note, memo, category, receipt, person, own, amount: cents, id } = opened;
  const waiting = requests().filter(({ about }) => about === id);
  fillSheet(html`
    <h2 id="payment-title">${name}</h2>
    <p>${note}</p>
    <form novalidate>
      <div data-part="body">
        <p class="figure" data-fui="heading">${figure(cents)}</p>
        ${
          waiting.length > 0 &&
          html`<p data-fui="text" data-size="sm" data-tone="muted">
            ${waiting.map(({ name }) => name.split(' ')[0]).join(' and ')}
            ${waiting.length === 1 ? 'was' : 'were'} asked for
            ${money(waiting[0].amount)}${waiting.length > 1 ? ' each' : ''}.
            <button type="button" data-fui="button" data-appearance="frameless" data-take-back>
              Take it back
            </button>
          </p>`
        }
        <dl data-fui="description-list" data-align="end">
          ${facts(opened).map(
            ([term, value]) =>
              html`<div>
                <dt>${term}</dt>
                <dd>${value}</dd>
              </div>`,
          )}
        </dl>
        <div data-fui="stack">
          ${
            category &&
            html`<div data-fui="field">
              <div data-fui="select-menu" data-search="never">
                <label for="payment-category">Category</label>
                <select data-fui="select" id="payment-category" name="category">
                  ${Object.entries(categories).map(
                    ([value, name]) =>
                      html`<option value="${value}" ${value === category && html`selected`}>
                        ${name}
                      </option>`,
                  )}
                </select>
              </div>
            </div>`
          }
          <div data-fui="field">
            <label for="payment-memo">Note</label>
            <textarea
              data-fui="textarea"
              data-resize="auto"
              id="payment-memo"
              name="memo"
              rows="2"
              maxlength="200"
              placeholder="Only you can read it"
            >
${memo}</textarea>
          </div>
          ${
            receipt
              ? html`<div data-fui="item">
                  <span data-part="leading"
                    ><span data-fui="icon" data-icon="file-text" aria-hidden="true"></span
                  ></span>
                  <span data-part="content"
                    ><strong>${receipt.name}</strong><small>${size(receipt.size)}</small></span
                  >
                  <span data-part="trailing"
                    ><button
                      type="button"
                      data-fui="button"
                      data-size="sm"
                      data-variant="ghost"
                      data-remove-receipt
                    >
                      Remove
                    </button></span
                  >
                </div>`
              : html`<div data-fui="file-upload" data-layout="inline">
                  <label for="payment-receipt">Receipt</label>
                  <div data-part="dropzone">
                    <span data-part="upload-icon" aria-hidden="true"
                      ><span data-fui="icon" data-icon="receipt"></span
                    ></span>
                    <strong>Add a receipt</strong>
                    <small id="payment-receipt-hint">A photograph or a PDF</small>
                    <input
                      type="file"
                      id="payment-receipt"
                      name="receipt"
                      accept="image/*,application/pdf"
                      aria-describedby="payment-receipt-hint"
                    />
                  </div>
                  <ul role="list" data-part="files"></ul>
                  <div data-part="status" role="status"></div>
                </div>`
          }
        </div>
      </div>
      <div data-part="footer">
        ${
          person &&
          html`<a data-fui="button" data-variant="secondary" href="${home}send/?to=${person}"
            >Send to ${name.split(' ')[0]}</a
          >`
        }
        ${
          cents < 0 &&
          !own &&
          html`<button type="button" data-fui="button" data-variant="secondary" data-split>
            Split
          </button>`
        }
      </div>
    </form>
    <button
      type="button"
      data-part="dismiss"
      data-dialog-close
      data-fui="button"
      data-variant="ghost"
      aria-label="Close"
    >
      <span aria-hidden="true">×</span>
    </button>
  `);
}
/**
 * Keep a change, show it in the list behind the sheet, and offer the way back. A field that shows
 * its new value by itself stays as it is, and keeps the focus.
 */
function change(fields, message, control, { stays } = {}) {
  const { id } = opened;
  const undo = editPayment(id, fields);
  opened = paymentOf(id);
  if (!stays) drawPayment();
  draw();
  drawSearch();
  say(message, {
    undo: (event) => {
      undo();
      showUndone(event, id, control);
    },
  });
}
/**
 * Show what Undo brought back. Its button goes away, so the focus moves to the control that the
 * change belongs to. With another payment open, or none, that sheet stays as it is and the message
 * gives the focus back to where it was. Where that is gone, or was in the list, the payment takes it.
 */
function showUndone({ target }, id, control) {
  const to = (element) => element.focus({ preventScroll: true });
  const close = () => find('[data-dialog-close]', sheet);
  draw();
  drawSearch();
  if (sheet.open && opened.id === id) {
    const { scrollTop } = find('[data-part="body"]', sheet);
    opened = paymentOf(id);
    drawPayment();
    find('[data-part="body"]', sheet).scrollTop = scrollTop;
    return to(find(control, sheet) ?? close());
  }
  const message = target.closest('[data-fui="toast"]');
  new MutationObserver((_, observer) => {
    if (message.isConnected) return;
    observer.disconnect();
    const { activeElement } = document;
    if (activeElement !== document.body && !activeElement.matches('a[data-id]')) return;
    to(sheet.open ? close() : (rowOf(id) ?? find('h1')));
  }).observe(document.body, { childList: true, subtree: true });
}
/** The one to add a receipt, or to remove it. */
const receiptControl = '#payment-receipt, [data-remove-receipt]';
sheet.addEventListener('change', ({ target }) => {
  if (target.name === 'category') {
    change(
      { category: target.value },
      `Moved to ${categories[target.value]}`,
      '[data-part="trigger"]',
      { stays: true },
    );
  }
  if (target.name === 'memo') {
    // The field stays as it is, because somebody may be on the way to the next one.
    editPayment(opened.id, { memo: target.value.trim() });
    opened = paymentOf(opened.id);
  }
  if (target.name === 'receipt' && target.files[0]) {
    const [{ name, size }] = target.files;
    change({ receipt: { name, size } }, 'Receipt added', receiptControl);
    find('[data-remove-receipt]', sheet).focus();
  }
  if (target.name === 'with') drawShare();
});
sheet.addEventListener('click', ({ target }) => {
  if (target.closest('[data-remove-receipt]')) {
    change({ receipt: undefined }, 'Receipt removed', receiptControl);
    find('#payment-receipt', sheet).focus();
  }
  if (target.closest('[data-take-back]')) {
    const { id } = opened;
    const waiting = requests().filter(({ about }) => about === id);
    const undo = takeBack(...waiting.map((request) => request.id));
    drawPayment();
    find('[data-split]', sheet).focus();
    say(`Nobody is asked for ${opened.name} any more`, {
      undo: (event) => {
        undo();
        showUndone(event, id, '[data-take-back]');
      },
    });
  }
  if (target.closest('[data-split]')) drawSplit();
  if (target.closest('[data-back]')) backToPayment();
});

/* Split: everybody pays the same, and what does not divide stays with whoever paid. */
function drawSplit() {
  fillSheet(html`
    <h2 id="payment-title">Split ${opened.name}</h2>
    <p>Everybody pays the same.</p>
    <form novalidate id="split">
      <div data-part="body">
        <p class="figure" data-fui="heading" id="share"></p>
        <p data-fui="text" data-size="sm" data-tone="muted" role="status" id="share-words"></p>
        <fieldset data-fui="checkbox-group" data-layout="pills" class="with">
          <legend>With</legend>
          ${people.map(
            (person) =>
              html`<label data-part="option">
                <input type="checkbox" data-fui="checkbox" name="with" value="${person.id}" />
                <span data-part="label">${person.name}</span>
              </label>`,
          )}
        </fieldset>
      </div>
      <div data-part="footer">
        <button type="button" data-fui="button" data-variant="ghost" data-back>Back</button>
        <button type="submit" data-fui="button">Ask</button>
      </div>
    </form>
    <button
      type="button"
      data-part="dismiss"
      data-dialog-close
      data-fui="button"
      data-variant="ghost"
      aria-label="Close"
    >
      <span aria-hidden="true">×</span>
    </button>
  `);
  drawShare();
  find('input[name="with"]', sheet).focus();
}
/** From there to the payment, at the button that led away from it. */
function backToPayment() {
  drawPayment();
  find('[data-split]', sheet).focus();
}
const counts = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const chosen = () => [...sheet.querySelectorAll('[name="with"]:checked')].map(({ value }) => value);
function drawShare() {
  const others = chosen();
  const total = Math.abs(opened.amount);
  const share = Math.floor(total / (others.length + 1));
  const mine = total - share * others.length;
  fill(find('#share'), figure(others.length ? -share : -total));
  find('#share-words').textContent = !others.length
    ? 'Choose who was there.'
    : mine === share
      ? `Each of the ${counts[others.length + 1]} of you.`
      : `Each of them. You pay ${money(mine)}, because it does not divide evenly.`;
  find('[type="submit"]', sheet).textContent = others.length
    ? `Ask ${others.length === 1 ? personOf(others[0]).name.split(' ')[0] : `${others.length} people`}`
    : 'Ask';
  return { others, share };
}
sheet.addEventListener('submit', (event) => {
  event.preventDefault();
  if (event.target.id !== 'split') return;
  const { others, share } = drawShare();
  const { id } = opened;
  if (!others.length) {
    find('input[name="with"]', sheet).focus();
    return notify(find('#messages'), 'Choose at least one person.', { tone: 'warning' });
  }
  const undo = others.map((id) => ask(id, share, opened.name, opened.id));
  backToPayment();
  const names = others.map((id) => personOf(id).name.split(' ')[0]);
  say(
    names.length > 2
      ? `${names.length} people were asked for ${money(share)} each`
      : `${names.join(' and ')} ${names.length > 1 ? 'were' : 'was'} asked for ${money(share)}`,
    {
      undo: (event) => {
        for (const back of undo) back();
        showUndone(event, id, '[data-split]');
      },
    },
  );
});

/* Export: what the list shows now, for a spreadsheet. */
for (const button of document.querySelectorAll('[data-export]'))
  button.addEventListener('click', save);
function save() {
  const list = found();
  const cell = (value = '') => `"${String(value).replaceAll('"', '""')}"`;
  const lines = [
    ['Date', 'Time', 'Name', 'For', 'Category', 'Account', 'Amount in euros', 'Note'],
    ...list.map((payment) => [
      new Date(payment.at).toLocaleDateString('sv-SE'),
      clock(payment.at),
      payment.name,
      payment.note,
      categories[payment.category] ?? '',
      accounts[payment.account].name,
      (payment.amount / 100).toFixed(2),
      payment.memo,
    ]),
  ];
  const file = new Blob(['\ufeff' + lines.map((line) => line.map(cell).join(',')).join('\r\n')], {
    type: 'text/csv',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `saldo-${new Date(dayOf(Date.now())).toLocaleDateString('sv-SE')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  say(`${plural(list.length, 'payment')} saved as ${link.download}`);
}

if (asked.get('id')) queueMicrotask(() => open(asked.get('id')));
