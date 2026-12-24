/* What every page of the admin shares: the shell, small helpers, messages and lists. */
import { enhance, notify } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../packages/core/src/theme.js';
import { orders, products, reset, stockOf, settings } from './data.js';
import { tile } from './glaze.js';

/* Markup. Everything put into html`` is escaped, unless it was made by html`` itself. */
class Markup {
  constructor(text) {
    this.text = text;
  }
}
const marks = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const safe = (value) => {
  if (value instanceof Markup) return value.text;
  if (Array.isArray(value)) return value.map(safe).join('');
  if (value === undefined || value === null || value === false) return '';
  return String(value).replace(/[&<>"]/g, (mark) => marks[mark]);
};
export const html = (strings, ...values) =>
  new Markup(strings.reduce((all, text, i) => all + safe(values[i - 1]) + text));
export const fill = (element, markup) => {
  element.innerHTML = safe(markup);
};
export const find = (selector, root = document) => root.querySelector(selector);

export const icon = (name) =>
  html`<span data-ui="icon" data-icon="${name}" aria-hidden="true"></span>`;
/** The glaze of a piece. The words beside it say which. */
export const swatch = (glaze) =>
  html`<span data-ui="avatar" data-shape="rounded"><img src="${tile(glaze)}" alt="" /></span>`;
/** What the first photo of a product shows. */
export const glazeOf = ({ photos, variants }) => (photos[0] ?? variants[0]).glaze;
export const badge = (words, tone, more) =>
  html`<span
    data-ui="badge"
    data-appearance="frameless"
    data-dot
    ${tone && html`data-tone="${tone}"`}
    ${more}
    >${words}</span
  >`;

/* Numbers and dates. */
const locale = 'en-US';
const euros = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
const round = new Intl.NumberFormat(locale, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const plain = new Intl.NumberFormat(locale);
const days = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
const dates = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' });
const times = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
export const money = (value) => euros.format(value);
export const about = (value) => round.format(value);
export const number = (value) => plain.format(value);
export const count = (value, one, many = one + 's') =>
  number(value) + ' ' + (value === 1 ? one : many);
export const time = (at) => times.format(at);
export const date = (at) => dates.format(at);
export function day(at) {
  const [then, now] = [new Date(at), new Date()];
  const apart = Math.round(
    (new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5,
  );
  if (apart === 0) return 'Today';
  if (apart === 1) return 'Yesterday';
  return (then.getFullYear() === now.getFullYear() ? days : dates).format(then);
}
/** For the second line of a row, which stays one line. */
export const dayAndTime = (at) => `${day(at)}, ${time(at)}`.replaceAll(' ', '\u00a0');
/** 2026-04-09, in the time of the shop and not in UTC. */
export const isoDay = (at) => new Date(at).toLocaleDateString('sv-SE');

/* Messages. `undo` puts back what the message is about. */
const region = find('#messages');
export function say(message, { undo, ...options } = {}) {
  return notify(region, message, {
    ...options,
    ...(undo && { action: { label: 'Undo', onClick: undo } }),
  });
}
/** Copies a text, and says whether it worked. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    say('Copied ' + text);
  } catch {
    say('The browser did not allow copying ' + text, { tone: 'danger' });
  }
}

/* The states of an order, in one place for the list, the order itself and the dashboard. */
export const payments = {
  paid: ['Paid', 'success'],
  unpaid: ['Unpaid', 'warning'],
  canceled: ['Canceled', 'danger'],
  refunded: ['Refunded', undefined],
};
export const shippings = { true: ['Shipped', 'success'], false: ['To ship', 'info'] };
/** Only what is paid can leave the shop. */
export const shippingOf = ({ sent, payment }) =>
  sent || payment === 'paid' ? shippings[sent] : ['Not shipped'];
/** A state that can be changed: a badge that opens its choices. */
export function choice({ id, label, words, tone, name, options }) {
  return html`<div data-ui="dropdown" data-choice="${name}">
    <button
      type="button"
      data-ui="badge"
      data-appearance="frameless"
      data-dot
      data-indicator
      ${tone && html`data-tone="${tone}"`}
      popovertarget="${id}"
      aria-haspopup="menu"
      aria-label="${label}: ${words}"
    >
      ${words}
    </button>
    <div id="${id}" popover="auto" data-part="panel" role="menu" aria-label="${label}">
      ${options.map(
        ([value, text, now]) =>
          html`<button
            type="button"
            role="menuitemradio"
            aria-checked="${String(now)}"
            data-value="${value}"
          >
            ${text}
          </button>`,
      )}
    </div>
  </div>`;
}

/* The shell: figures in the menu, the theme, and the way back to the data as it was drawn. */
const waiting = {
  ship: () => orders.filter(({ payment, sent }) => payment === 'paid' && !sent).length,
  unpaid: () => orders.filter(({ payment }) => payment === 'unpaid').length,
  low: () =>
    products.filter((product) => product.state === 'live' && stockOf(product) <= settings.lowLimit)
      .length,
};
export function countMenu() {
  for (const place of document.querySelectorAll('[data-waiting]')) {
    const now = waiting[place.dataset.waiting]();
    place.textContent = number(now);
    place.hidden = !now;
  }
}
function paint(theme) {
  document.documentElement.dataset.theme = theme;
  for (const item of document.querySelectorAll('[data-theme-value]'))
    item.setAttribute('aria-checked', String(item.dataset.themeValue === theme));
}
document.addEventListener('click', ({ target }) => {
  const item = target.closest('[data-theme-value]');
  if (item) saveAppearance(item.dataset.themeValue);
  if (target.closest('[data-reset]')) {
    reset();
    location.reload();
  }
});

/**
 * Draw rows again and leave the focus on the same control of the same row. If the row has gone, the
 * one in its place has it. After an action for checked rows it goes to the box that rules them all.
 */
export function redraw(table, draw) {
  const [body] = table.tBodies;
  const held = document.activeElement;
  const bar = held?.closest('[data-part="selection"]');
  const row = body.contains(held) && held.closest('tr');
  const controls = (from) =>
    [...from.querySelectorAll('a, button, input')].filter((stop) => !stop.closest('[popover]'));
  // What was pressed in a menu belongs to the button that opened it.
  const panel = held?.closest('[popover]');
  const opener = panel && row && find(`[popovertarget="${panel.id}"]`, row);
  const place = row && [row.dataset.id, row.sectionRowIndex, controls(row).indexOf(opener || held)];
  draw();
  if (bar) return find('thead input', table)?.focus({ preventScroll: true });
  if (!place) return;
  const [id, index, at] = place;
  const next =
    find(`tr[data-id="${CSS.escape(id)}"]`, body) ??
    body.rows[Math.min(index, body.rows.length - 1)];
  const stops = controls(next);
  (stops[at] ?? stops[0])?.focus({ preventScroll: true });
}

/*
  Lists. The address says what is shown, so a filtered list can be bookmarked, sent to someone and
  returned to with the back button.
*/
const sizes = [20, 50, 100];
export function list({
  form,
  table,
  foot,
  key = 'id',
  rows,
  tests,
  sorts,
  first,
  noun,
  draw,
  empty,
  after,
}) {
  const body = table.tBodies[0];
  const wide = table.tHead.rows[0].cells.length;
  let found = [];

  const read = () => new URLSearchParams(location.search);
  function address(changes) {
    const params = read();
    for (const [name, value] of Object.entries(changes)) {
      params.delete(name);
      if (value !== undefined && value !== '') params.set(name, value);
    }
    const query = String(params);
    return location.pathname + (query && '?' + query);
  }
  function go(to) {
    history.pushState(null, '', to);
    show();
  }
  /** The filters say what the address says, also after the back button. */
  function setForm(params) {
    for (const control of form.elements) {
      if (!control.name) continue;
      const values = params.getAll(control.name);
      if (/^(checkbox|radio)$/.test(control.type)) control.checked = values.includes(control.value);
      else control.value = values[0] ?? '';
    }
    form.dispatchEvent(new Event('ui:refresh'));
  }
  function show(keep) {
    const params = read();
    if (!keep) setForm(params);
    const asked = Object.entries(tests).filter(([name]) => params.get(name));
    found = rows().filter((row) =>
      asked.every(([name, test]) => test(row, params.get(name), params)),
    );
    const sort = params.get('sort') ?? first;
    const [name, turn] = sort.startsWith('-') ? [sort.slice(1), -1] : [sort, 1];
    const { compare } = new Intl.Collator(locale, { numeric: true });
    const by = sorts[name];
    if (by)
      found.sort((one, other) => {
        const [a, b] = [by(one), by(other)];
        return turn * (typeof a === 'number' ? a - b : compare(a, b));
      });
    for (const head of table.tHead.rows[0].cells)
      if (head.dataset.key) {
        const now = head.dataset.key === name && (turn > 0 ? 'ascending' : 'descending');
        if (!now) head.removeAttribute('aria-sort');
        else if (head.getAttribute('aria-sort') !== now) head.setAttribute('aria-sort', now);
      }

    const size = sizes.find((step) => step === Number(params.get('size'))) ?? sizes[0];
    const last = Math.max(1, Math.ceil(found.length / size));
    const page = Math.min(last, Math.max(1, Number(params.get('page')) || 1));
    const from = (page - 1) * size;
    const shown = found.slice(from, from + size);
    redraw(table, () =>
      fill(
        body,
        shown.length
          ? shown.map(draw)
          : html`<tr>
              <td data-part="empty" colspan="${wide}">${empty(asked.length > 0)}</td>
            </tr>`,
      ),
    );
    fill(foot, pages({ page, last, from, size, shown: shown.length }));
    after?.({ params, found, shown, address });
    countMenu();
  }
  /** First, last, and the ones around this page. */
  function pages({ page, last, from, size, shown }) {
    const near = [1, page - 1, page, page + 1, last].filter((at) => at >= 1 && at <= last);
    if (page <= 3) near.push(...[2, 3, 4].filter((at) => at <= last));
    if (page >= last - 2) near.push(...[last - 3, last - 2, last - 1].filter((at) => at >= 1));
    const steps = [...new Set(near)].sort((a, b) => a - b);
    const to = (at) => address({ page: at === 1 ? undefined : at });
    const arrow = (rel, at, words) =>
      at < 1 || at > last
        ? html`<li><a rel="${rel}" aria-disabled="true">${words}</a></li>`
        : html`<li><a rel="${rel}" href="${to(at)}">${words}</a></li>`;
    return html`<nav data-ui="pagination" aria-label="Pages">
      <p data-part="summary">
        ${shown ? `${number(from + 1)} to ${number(from + shown)} of ` : ''}${count(found.length, noun)}
      </p>
      <label data-part="page-size">
        Rows
        <select data-ui="select">
          ${sizes.map((step) => html`<option ${step === size && 'selected'}>${step}</option>`)}
        </select>
      </label>
      <ol>
        ${arrow('prev', page - 1, 'Previous')}
        ${steps.map((at, i) => [
          i > 0 && at - steps[i - 1] > 1 && html`<li data-part="gap" aria-hidden="true">…</li>`,
          html`<li>
            <a href="${to(at)}" aria-label="Page ${at}" ${at === page && html`aria-current="page"`}
              >${at}</a
            >
          </li>`,
        ])}
        ${arrow('next', page + 1, 'Next')}
      </ol>
    </nav>`;
  }

  form.addEventListener('ui:filter-change', (event) => {
    event.preventDefault();
    const { params } = event.detail;
    const now = read();
    for (const kept of ['sort', 'size']) if (now.get(kept)) params.set(kept, now.get(kept));
    const query = String(params);
    // Typing is one step back, not one for every letter.
    const to = location.pathname + (query && '?' + query);
    if (now.get('q') && params.get('q')) history.replaceState(null, '', to);
    else history.pushState(null, '', to);
    show(true);
  });
  table.addEventListener('ui:table-sort', (event) => {
    event.preventDefault();
    const { key: name, direction } = event.detail;
    go(address({ sort: (direction === 'descending' ? '-' : '') + name, page: undefined }));
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-stay], [data-ui="pagination"] a[href]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const turned = foot.contains(link);
    go(link.href);
    if (turned) table.closest('[data-ui="table-frame"]').scrollIntoView({ block: 'start' });
  });
  foot.addEventListener('change', ({ target }) =>
    go(address({ size: target.value, page: undefined })),
  );
  window.addEventListener('popstate', () => show());
  show();

  return {
    show: () => show(true),
    address,
    found: () => found,
    /** What is checked, as the rows themselves. */
    chosen() {
      const values = new Set(
        Array.from(
          body.querySelectorAll('tr > :first-child > input:checked'),
          ({ value }) => value,
        ),
      );
      return rows().filter((row) => values.has(row[key]));
    },
  };
}

/** Give the browser a file that was made here. */
export function download(name, lines) {
  const quoted = lines.map((line) =>
    line.map((cell) => '"' + String(cell).replaceAll('"', '""') + '"').join(','),
  );
  saveFile(name, quoted.join('\n'), 'text/csv');
}
export function saveFile(name, text, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

// The choice is the one of the documentation, and of every page here that is open.
paint(readAppearance());
watchAppearance(paint);
countMenu();
// After the page has drawn its lists, so that everything in them starts together.
queueMicrotask(() => enhance());
