/*
  Reads one day or two as people write them: "3 jun 2026 - 10 jul", "3 to 10 June", "yesterday",
  "last 7 days". The names of months, and of days such as yesterday, come from Intl in the language
  of the page, and English ones are understood as well. The few words around them are in words.js.
*/
import { localeOf } from '../locale.js';
import { word } from '../words.js';
import { daysFormat } from './day-text.js';
import { daysIn, plain } from './read-date.js';
import { civilToday, dayOf, daysOf } from './shared.js';

/** Small letters without accents, and one kind of dash. Turkish has an i without a dot. */
const fold = (text) =>
  plain(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[‐‑−]/g, '-');
const nameOf = (text) =>
  fold(text)
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '');

const noon = (month, day = 3) => new Date(Date.UTC(2026, month, day, 12));
const languages = new Map();
/** What a language calls months, days of the week and "last month", with little words such as "de". */
function namesIn(locale) {
  const known = languages.get(locale);
  if (known) return known;
  const names = [];
  const add = (text, token) => {
    const name = nameOf(text);
    // Some languages write a month as a figure.
    if (/\p{L}/u.test(name)) names.push([name, token]);
  };
  /** The words between the figures. One that is written to the next word, as in Hebrew, has no end. */
  const little = (text, token = 'nothing') => {
    for (const one of text.split(/[^\p{L}\p{M}]+/u)) add(one, token);
    if (/\s\p{L}$/u.test(text)) names.push([nameOf(text), 'glued']);
  };
  const about = { calendar: 'gregory', timeZone: 'UTC' };
  for (const month of ['long', 'short'])
    for (const others of [{}, { day: 'numeric', year: 'numeric' }]) {
      const format = new Intl.DateTimeFormat(locale, { ...about, month, ...others });
      for (let index = 0; index < 12; index++)
        for (const { type, value } of format.formatToParts(noon(index)))
          if (type === 'month') add(value, { m: index + 1, long: month === 'long' });
          else little(value);
    }
  // What stands between two days, as in Persian.
  for (const end of [noon(5, 9), noon(7), noon(20)]) {
    const parts = daysFormat(locale).formatRangeToParts(noon(5), end);
    for (const [at, { type, value, source }] of parts.entries()) {
      const between = source === 'shared' && at < parts.length - 1;
      if (type === 'literal') little(value, between ? 'join' : 'nothing');
    }
  }
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  for (const unit of ['year', 'quarter', 'month', 'week'])
    for (const [at, turn] of ['last', 'this', 'next'].entries())
      add(relative.format(at - 1, unit), { span: turn + '-' + unit });
  for (let away = -60; away <= 60; away++)
    add(relative.format(away, 'day'), { span: 'today' + (away < 0 ? away : '+' + away) });
  add(relative.format(0, 'second'), { span: 'today' });
  for (const weekday of ['long', 'short']) {
    const format = new Intl.DateTimeFormat(locale, { ...about, weekday });
    for (let day = 1; day < 8; day++) add(format.format(noon(5, day)), 'nothing');
  }
  languages.set(locale, names);
  return names;
}

// Words of these scripts stand together without a space.
const packed =
  /[\p{sc=Han}\p{sc=Hangul}\p{sc=Hira}\p{sc=Kana}\p{sc=Thai}\p{sc=Laoo}\p{sc=Khmr}\p{sc=Mymr}]/u;
/** Whether a name ends here, and is not the beginning of a longer word or figure. */
function isWhole([name, token], next = '') {
  const last = name.at(-1);
  if (/\d/.test(last)) return !/\d/.test(next);
  return token === 'glued' || !/[\p{L}\p{M}]/u.test(next) || packed.test(last) || packed.test(next);
}

const span = (name) => (count) => ({ span: name.replace('#', count) });
const counted = {
  lastDaysWords: span('last-#'),
  lastWeeksWords: (count) => ({ span: 'last-' + count * 7 }),
  lastMonthsWords: span('last-#-months'),
  nextDaysWords: span('next-#'),
};
const figures = (y, m, d) => ({ y: Number(y), m: Number(m), ...(d && { d: Number(d) }) });

/** Everything that can stand at a place in the text: a pattern, and what it says. */
function rulesOf(root, locale) {
  const list = (name) => word(root, name).split(',').map(nameOf).filter(Boolean);
  const orderOf = (month) =>
    new Intl.DateTimeFormat(locale, {
      ...{ day: 'numeric', month, year: 'numeric' },
      ...{ calendar: 'gregory', timeZone: 'UTC' },
    })
      .formatToParts(noon(5))
      .map(({ type }) => type)
      .filter((type) => ['day', 'month', 'year'].includes(type));
  // In Hong Kong 3/6/2026 is in June, although the month goes first in words. Where figures start
  // with the year, they say nothing about a date that ends with it.
  const inFigures = orderOf('numeric');
  const order = inFigures[0] === 'year' ? orderOf('short') : inFigures;
  const monthFirst = order.indexOf('month') < order.indexOf('day');
  // Whatever the order of the language, there is no month after December.
  const inOrder = (one, two, y) => {
    const [m, d] = (monthFirst ? one <= 12 : two > 12) ? [one, two] : [two, one];
    return { m: Number(m), d: Number(d), ...(y && { y: Number(y.padStart(4, '20')) }) };
  };
  const names = [
    ...namesIn(locale),
    ...list('joinWords').map((name) => [name, 'join']),
    ...list('sinceWords').map((name) => [name, 'since']),
    ...namesIn('en'),
  ];
  const months = names.filter(([, { long }]) => long);
  // The first of two that are equal counts: the language of the page.
  names.sort(([a], [b]) => b.length - a.length);
  const phrases = Object.entries(counted).flatMap(([name, token]) =>
    list(name).map((phrase) => {
      const parts = phrase.split(/\{count\}/).map((part) => part.replace(/[^\p{L}\d ]/gu, '\\$&'));
      return [new RegExp(parts.join('([1-9]\\d{0,2})'), 'y'), (all, count) => token(Number(count))];
    }),
  );
  const nameAt = (text, at) =>
    names.find((name) => text.startsWith(name[0], at) && isWhole(name, text[at + name[0].length]));
  /** The beginning of one month only, such as "sept". */
  function shortAt(text, at) {
    const [start = ''] = /^\p{L}{3,}/u.exec(text.slice(at)) ?? [];
    const found = start && months.filter(([name]) => name.startsWith(start));
    if (found && new Set(found.map(([, { m }]) => m)).size === 1) return [start, found[0][1]];
  }
  const patterns = [
    ...phrases,
    [
      /(\d{4})([-/.])(\d\d?)\2(\d\d?)(?:t[\d:.]+(?:z|[+-]\d\d:\d\d|[+-]\d{4}(?!-\d))?)?(?!\d)/y,
      (all, y, sign, m, d) => figures(y, m, d),
    ],
    [/(\d{4})(\d\d)(\d\d)(?!\d)/y, (all, y, m, d) => figures(y, m, d)],
    [/(\d{4})-(\d\d)(?!\d|-\d)/y, (all, y, m) => figures(y, m)],
    // Between two days. A sign without a space around it can be a part of one, see above.
    [/ ?(?:[–—~〜→]|\.\.+)| [-/]|[-/] /y, () => 'join'],
    [/(\d\d?) ?月/y, (all, m) => ({ m: Number(m) })],
    [nameAt],
    [
      /(\d\d?)([-/.]) ?(\d\d?)\2 ?(\d{4}|\d\d)(?!\d)/y,
      (all, one, sign, two, y) => inOrder(one, two, y),
    ],
    [/(\d\d?)([/.]) ?(\d\d?)(?!\d)/y, (all, one, sign, two) => inOrder(one, two)],
    [/(\d{4})(?!\d)/y, (all, y) => ({ y: Number(y) })],
    // 3rd, 1er and 3º as well.
    [/(\d\d?)(?!\d)(?:(?:st|nd|rd|th|er|e|o|a)(?!\p{L}))?/uy, (all, d) => ({ d: Number(d) })],
    [shortAt],
    // As in 3-Jun-2026.
    [/(?<=\d)-(?=\p{L})|(?<=\p{L})-(?=\d{4})/uy, () => 'nothing'],
    [/[-/]/y, () => 'join'],
    [/(?:(?![-–—/])[\s\p{P}])+/uy, () => 'nothing'],
  ];
  return function next(text, at) {
    for (const [pattern, token] of patterns) {
      if (!token) {
        const [name, what] = pattern(text, at) ?? [];
        if (name) return [name.length, what];
        continue;
      }
      pattern.lastIndex = at;
      const found = pattern.exec(text);
      if (found) return [found[0].length, token(...found)];
    }
  };
}

/** Puts one more piece of a day beside the others. Says whether it has a place there. */
function put(day, piece) {
  // "3 jun 26": the figures after a day and a month are a year.
  if (piece.d && day.d && day.m && !day.y && !piece.m) piece = { y: 2000 + piece.d };
  const taken = Object.keys(piece).some((key) => key !== 'long' && key in day);
  if (taken || (Object.keys(day).length && (piece.span || day.span))) return false;
  Object.assign(day, piece);
  delete day.long;
  return true;
}

const shift = (day, by) => {
  day.m += by;
  if (day.m > 0 && day.m < 13) return;
  day.m -= 12 * by;
  if (day.y) day.y += by;
};
/** The day and the month of an end as one number. Without a day it is the whole month. */
const rank = ({ m, d }, end) => (m ?? (end ? 12 : 1)) * 100 + (d ?? (end ? 31 : 1));

/** Fills in what one end leaves out and the other says, and the year that neither has. */
function complete(from, to, { low, high }) {
  if (from.d && !from.m) {
    if (!to.m) return false;
    from.m = to.m;
    from.y ??= to.y;
    if (from.d > (to.d ?? 31)) shift(from, -1);
  }
  if (to.d && !to.m) {
    if (!from.m) return false;
    to.m = from.m;
    to.y ??= from.y;
    if (to.d < (from.d ?? 1)) shift(to, 1);
  }
  const over = rank(from) > rank(to, true) ? 1 : 0;
  if (from.y) to.y ??= from.y + over;
  else if (to.y) from.y = to.y - over;
  else {
    const now = Number(civilToday().slice(0, 4));
    const fits = (year) =>
      dayIn({ ...from, y: year }) >= low && dayIn({ ...to, y: year + over }, true) <= high;
    // This year, unless the field only takes days of the next or of the last one.
    from.y = [now, now + 1, now - 1].find(fits) ?? now;
    to.y = from.y + over;
  }
  return true;
}
const dayIn = ({ y, m, d }, end) => {
  const month = m ?? (end ? 12 : 1);
  const day = d ?? (end ? daysIn(y, month) : 1);
  return [String(y).padStart(4, '0'), month, day]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
};

/**
 * The first and the last day that a text speaks of, as `days`. Otherwise `text` is the piece that is
 * no date, or `day` one that does not exist, with its year and month.
 */
export function readDays(root, inputs, written) {
  const text = written.trim().replace(/\s+/g, ' ');
  // Letter by letter, to find the piece again in what was written.
  const letters = Array.from(text, (letter, at) => Array.from(fold(letter), () => at)).flat();
  const folded = Array.from(text, fold).join('');
  const named = Array.from(root.querySelectorAll('button[data-preset]')).find(
    ({ textContent }) => nameOf(textContent) === nameOf(text),
  );
  if (named?.dataset.preset) {
    const [first, last = ''] = daysOf(root, named.dataset).map(dayOf);
    return { days: [first, last || first] };
  }
  const next = rulesOf(root, localeOf(root));
  const ends = [{}];
  let start = 0;
  let open = false;
  const piece = (at) => {
    const whole = Array.from(text);
    return whole
      .slice(letters[start] ?? 0, letters[at] ?? whole.length)
      .join('')
      .trim();
  };
  for (let at = 0; at < folded.length;) {
    const [length, token] = next(folded, at) ?? [];
    if (!length) {
      // Without anything known before it, the first word alone says nothing about what is wrong.
      if (!Object.keys(ends[0]).length) return { text };
      const rest = folded.slice(at).search(/[\s,–—]/);
      return { text: piece(rest < 0 ? folded.length : at + rest) };
    }
    if (token === 'join') {
      ends.push({});
      if (ends.length > 2) return { text };
      start = at + length;
    } else if (token === 'since') open = true;
    else if (typeof token === 'object') {
      const [first, second] = ends;
      // Two whole dates need nothing between them.
      if (!second && first.y && first.d && token.y && token.d) ends.push({});
      if (!put(ends.at(-1), { ...token })) return { text: piece(at + length) };
    }
    at += length;
  }
  if (ends.some((end) => !Object.keys(end).length)) return { text };
  let [from, to = open ? { span: 'today' } : { ...from }] = ends;
  [from, to] = [from, to].map((end, at) => {
    if (!end.span) return end;
    const days = daysOf(root, { preset: end.span });
    const [y, m, d] = (days[at] || days[0]).split('-').map(Number);
    return { y, m, d };
  });
  const limits = { low: dayOf(inputs[0].min), high: dayOf(inputs.at(-1).max) || '9999-12-31' };
  // From December to January, but not from July to June: that is a range written the other way.
  const turned = !from.y && !to.y && from.m > to.m && from.m - to.m < 6;
  if (turned) [from, to] = [to, from];
  if (!complete(from, to, limits)) return { text };
  if (dayIn(from) > dayIn(to, true)) [from, to] = [to, from];
  for (const { y, m, d } of [from, to]) {
    const last = daysIn(y, m ?? 1);
    if (!last || d === 0 || d > 31) return { text };
    if (d > last) return { day: [y, m, last] };
  }
  const days = [dayIn(from), dayIn(to, true)];
  if (open && days[0] > days[1]) return { text };
  return inputs.length > 1 || days[0] === days[1] ? { days } : { text };
}
