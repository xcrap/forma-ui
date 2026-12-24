/* What every page of Saldo shares: small helpers, words for money and days, search and the theme. */
import { enhance, notify, whenReady } from '../../../packages/core/src/index.js';
import {
  readAppearance,
  saveAppearance,
  watchAppearance,
} from '../../../packages/core/src/theme.js';
import { dayOf, payments, people, reset } from './data.js';

/** This folder, from whatever page. The name at the top leads there, also after a build. */
export const home = document.querySelector('[data-fui="brand"]').pathname;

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

/* Money, from whole cents. */
const euros = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
export const money = (cents) => euros.format(cents / 100).replace('-', '\u2212');
/** What came in says so with a plus and in green. What was spent is the usual case. */
export const amount = (payment) => {
  const came = payment.amount > 0 && !payment.own;
  return html`<data class="amount" value="${payment.amount / 100}" ${came && html`data-in`}
    >${(came ? '+' : '') + money(Math.abs(payment.amount))}</data
  >`;
};

/** The most that can be asked for at once, and that a goal can be of. */
export const mostAsked = 1_000_000;
export const mostSaved = 100_000_000;

/** A large figure, with its cents in a quieter color. What came in has a plus. */
export function figure(cents) {
  const [whole, part] = money(Math.abs(cents)).split('.');
  return html`${cents > 0 && '+'}${whole}<span>.${part}</span>`;
}

/** Whole cents from what somebody types: 1250.5, 1,250.50, 1.250,50 or 12,5. Otherwise nothing. */
export function cents(text) {
  const plain = text.replace(/[\s€]/g, '');
  const [, whole, part = ''] = plain.match(/^([\d.,]*?)(?:[.,](\d{1,2}))?$/) ?? [];
  if (!plain || whole === undefined || !/^(\d+|\d{1,3}([.,]\d{3})+|)$/.test(whole))
    return undefined;
  return Number(whole.replace(/\D/g, '')) * 100 + Number(part.padEnd(2, '0'));
}

/* Days. */
const format = (options) => {
  const { format } = new Intl.DateTimeFormat('en-GB', options);
  return (at) => format(at).replace(',', '');
};
export const date = format({ day: 'numeric', month: 'long' });
export const shortDate = format({ day: 'numeric', month: 'short' });
export const fullDate = format({ day: 'numeric', month: 'long', year: 'numeric' });
export const weekday = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const month = format({ month: 'long' });
export const monthAndYear = format({ month: 'long', year: 'numeric' });
export const shortMonthAndYear = format({ month: 'short', year: 'numeric' });
export const clock = format({ hour: '2-digit', minute: '2-digit' });
/** December, or December 2025 when that was in another year. */
export const monthOf = (at) =>
  new Date(at).getFullYear() === new Date().getFullYear() ? month(at) : monthAndYear(at);
export const shortMonth = format({ month: 'short' });
/** Today, Yesterday, Tomorrow, or the day of the week and its date. */
export function day(at) {
  const apart = Math.round((dayOf(at) - dayOf(Date.now())) / 864e5);
  return { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[apart] ?? weekday(at);
}

/** The same inside a sentence: today, yesterday, on Thursday 3 December. */
export const onDay = (at) => {
  const words = day(at);
  return /^(Today|Yesterday|Tomorrow)$/.test(words) ? words.toLowerCase() : `on ${words}`;
};

/** A round tile for a person, a square one for a shop. */
export function tile({ name, person, own }) {
  const words = name.replace(/^(To|From) /, '').match(/\p{Lu}/gu) ?? [name[0]];
  return html`<span
    data-fui="avatar"
    ${!person && html`data-shape="rounded"`}
    ${own && html`data-own`}
    aria-hidden="true"
    >${words.slice(0, 2).join('')}</span
  >`;
}
export const row = (payment, { kind } = {}) =>
  html`<li>
    <a
      data-fui="item"
      data-appearance="ghost"
      data-id="${payment.id}"
      href="${home}payments/?id=${payment.id}"
    >
      <span data-part="leading">${tile(payment)}</span>
      <span data-part="content"
        ><strong>${payment.name}</strong><small>${payment.note}</small></span
      >
      <span data-part="trailing"
        >${kind && html`<small class="kind">${kind}</small>`}${amount(payment)}</span
      >
    </a>
  </li>`;
/** Seen in all accounts together, money that was only moved is one line and not two. */
export const once = (list) => list.filter(({ own, amount: cents }) => !own || cents < 0);
export function byDay(list) {
  const days = new Map();
  for (const payment of list) {
    const start = dayOf(payment.at).getTime();
    days.set(start, [...(days.get(start) ?? []), payment]);
  }
  return [...days];
}

/* Messages. `undo` puts back what the message is about. */
export function say(message, { undo, ...options } = {}) {
  return notify(find('#messages'), message, {
    ...options,
    ...(undo && { action: { label: 'Undo', onClick: undo } }),
  });
}

/* Search: the pages, the people and the last payments. */
const pages = [
  ['Overview', '', 'balance home'],
  ['Payments', 'payments/', 'transactions list export'],
  ['Send money', 'send/', 'pay transfer iban'],
  ['Cards', 'cards/', 'freeze limits number online cash'],
  ['Goals', 'goals/', 'savings save'],
];
const group = (title, id, items) =>
  html`<div data-command-group aria-labelledby="${id}">
    <p data-part="group-title" id="${id}">${title}</p>
    ${items}
  </div>`;
export function drawSearch() {
  fill(find('#search-results'), [
    group(
      'Pages',
      'search-pages',
      pages.map(
        ([name, path, words]) =>
          html`<a data-command="${name}" data-keywords="${words}" href="${home + path}"
            >${name}</a
          >`,
      ),
    ),
    group(
      'Send to',
      'search-people',
      people.map(
        ({ id, name }) =>
          html`<a data-command="${id}" data-keywords="send pay" href="${home}send/?to=${id}"
            >${name}</a
          >`,
      ),
    ),
    group(
      'Payments',
      'search-payments',
      once(payments())
        .slice(0, 60)
        .map(
          (payment) =>
            html`<a data-command="${payment.id}" href="${home}payments/?id=${payment.id}"
              >${payment.name} ${amount(payment)}
              <small>${payment.note}, ${shortDate(payment.at)}</small></a
            >`,
        ),
    ),
  ]);
}

/* The theme, shared with the documentation and with every page here that is open. */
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
paint(readAppearance());
watchAppearance(paint);
drawSearch();
// After the page has drawn its lists, so that everything in them starts together.
queueMicrotask(() => {
  enhance();
  // A chart comes with a file of its own. On a slow line the page is shown without waiting for it.
  const patience = new Promise((resolve) => setTimeout(resolve, 200));
  void Promise.race([whenReady(find('#main')), patience]).then(() => {
    document.documentElement.dataset.filled = '';
  });
});
