/*
  Reads one day or two as people write them: "3 jun 2026 - 10 jul", "3 to 10 June", "yesterday",
  "last 7 days". The names of months, and of days such as yesterday, come from Intl in the language
  of the page, and English ones are understood as well. Whoever writes another language than the page
  names it in `data-typed="pt"`. The few words around them are in words.js, and for some languages
  here.
*/
import { localeOf } from '../locale.js';
import { word } from '../words.js';
import { daysFormat, isIso } from './day-text.js';
import { daysIn, plain } from './read-date.js';
import { civilToday, dayOf, daysOf } from './dates-shared.js';

interface Day {
  y?: number;
  m?: number;
  d?: number;
  long?: boolean;
  either?: boolean;
  unsure?: boolean;
  span?: string;
}
type Token = string | Day;
type Named = [string, Token];
type Rule = [RegExp, (...groups: string[]) => Token];
type Pattern = Rule | [(text: string, at: number) => Named | undefined];

/** Small letters without accents, and one kind of dash. Turkish has an i without a dot. */
const fold = (text: string) =>
  plain(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f]/g, '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/’/g, "'")
    .replace(/[‐‑−]/g, '-');
const nameOf = (text: string) =>
  fold(text)
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '');

/*
  What the browser does not know of a language. Between the semicolons: what stands between two days,
  what goes from a day to today, what opens a period of two days, the same with an "and" in it, the
  last and the next of some days, and what says nothing. "Às 10" and "a las 10" are times.
*/
const around: Record<string, string> = {
  de: 'bis;seit;von,vom,ab;zwischen;letzte,letzten;nächste,nächsten;am,dem,den,der,die,in,zum',
  en: ';;;between;;;of,on,the',
  es: 'a,al,hasta;desde;de,del,a partir de,a partir del;entre;últimos,últimas,las últimas;próximos,próximas,las próximas;día,días,el,los',
  fr: "à,au,jusqu'à,jusqu'au;depuis;d',de,du,dès,à partir de,à partir du;entre;derniers,dernières;prochains,prochaines;le,les",
  pt: 'a,ao,até;desde;de,do,a partir de,a partir do;entre;últimos,últimas,as últimas,nas últimas;próximos,próximas,as próximas,nas próximas;dia,dias,no,nos,o,os',
};
const roles = ['join', 'since', 'pair', 'between', 'last', 'next', 'nothing'];

const noon = (month: number, day = 3) => new Date(Date.UTC(2026, month, day, 12));
const languages = new Map<string | undefined, Named[]>();
/** What a language calls months, days of the week and "last month", with little words such as "de". */
function namesIn(locale: string | undefined) {
  const known = languages.get(locale);
  if (known) return known;
  const names: Named[] = [];
  const add = (text: string, token: Token) => {
    // Without the dots of its letters, a German name has an e.
    for (const name of new Set([text, text.replace(/[äöü]/g, '$&e')].map(nameOf)))
      // Some languages write a month as a figure.
      if (/\p{L}/u.test(name)) names.push([name, token]);
  };
  const own = around[locale?.split('-')[0]!]?.split(';') ?? [];
  for (const [at, words] of own.entries())
    if (roles[at] !== 'last' && roles[at] !== 'next')
      for (const one of words.split(',')) add(one, roles[at]);
  /** The words between the figures. One that is written to the next word, as in Hebrew, has no end. */
  const little = (text: string, token = 'nothing') => {
    for (const one of text.split(/[^\p{L}\p{M}]+/u)) add(one, token);
    if (/\s\p{L}$/u.test(text)) names.push([nameOf(text), 'glued']);
  };
  const about = { calendar: 'gregory', timeZone: 'UTC' };
  for (const month of ['long', 'short'] as const)
    for (const others of [{}, { day: 'numeric', year: 'numeric' }] as const) {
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
  little(new Intl.ListFormat(locale).formatToParts(['1', '2'])[1].value, 'and');
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  for (const unit of ['year', 'quarter', 'month', 'week'] as const)
    for (const [at, turn] of ['last', 'this', 'next'].entries())
      add(relative.format(at - 1, unit), { span: turn + '-' + unit });
  for (let away = -60; away <= 60; away++)
    add(relative.format(away, 'day'), { span: 'today' + (away < 0 ? away : '+' + away) });
  add(relative.format(0, 'second'), { span: 'today' });
  for (const weekday of ['long', 'short'] as const) {
    const format = new Intl.DateTimeFormat(locale, { ...about, weekday });
    for (let day = 1; day < 8; day++) little(format.format(noon(5, day)), 'weekday');
  }
  languages.set(locale, names);
  return names;
}

// Words of these scripts stand together without a space.
const packed =
  /[\p{sc=Han}\p{sc=Hangul}\p{sc=Hira}\p{sc=Kana}\p{sc=Thai}\p{sc=Laoo}\p{sc=Khmr}\p{sc=Mymr}]/u;
/** Whether a name ends here, and is not the beginning of a longer word or figure. */
function isWhole([name, token]: Named, next = '') {
  const last = name.at(-1)!;
  if (/\d/.test(last)) return !/\d/.test(next);
  if (last === "'") return true;
  return token === 'glued' || !/[\p{L}\p{M}]/u.test(next) || packed.test(last) || packed.test(next);
}

const span = (name: string) => (count: number) => ({ span: name.replace('#', String(count)) });
const counted = {
  lastDaysWords: span('last-#'),
  lastWeeksWords: (count: number) => ({ span: 'last-' + count * 7 }),
  lastMonthsWords: span('last-#-months'),
  nextDaysWords: span('next-#'),
};
/** The last or the next few days, weeks or months, as "últimos 7 dias" and "7 derniers jours". */
function spansIn(locale: string | undefined) {
  const words = around[locale?.split('-')[0]!]?.split(';') ?? [];
  const oneOf = (names: string[]) => '(?:' + names.map(nameOf).join('|') + ')';
  return ['last', 'next'].flatMap((side) => {
    const names = words[roles.indexOf(side)];
    if (!names) return [];
    const turn = oneOf(names.split(','));
    const units = side === 'last' ? ['day', 'week', 'month'] : ['day', 'week'];
    return units.map((unit): Rule => {
      const format = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' });
      const name = oneOf([7, 1].map((count) => format.format(count).replace(/\d/, '')));
      const count = '([1-9]\\d{0,2})';
      return [
        // In German "in den letzten 7 Tagen" has one more letter.
        new RegExp(`(?:${turn} ${count}|${count} ${turn}) ${name}n?(?!\\p{L})`, 'uy'),
        (_all, one, other) =>
          span(side + '-#' + (unit === 'month' ? '-months' : ''))(
            Number(one ?? other) * (unit === 'week' ? 7 : 1),
          ),
      ];
    });
  });
}
const figures = (y: string, m: string, d?: string) => ({
  y: Number(y),
  m: Number(m),
  ...(d && { d: Number(d) }),
});

/** The languages that `data-typed` names, besides the one of the page. */
const namedBy = ({ dataset }: HTMLElement) =>
  (dataset.typed ?? '').split(/[\s,]+/).flatMap((tag) => {
    try {
      return Intl.DateTimeFormat.supportedLocalesOf(tag.replaceAll('_', '-'));
    } catch {
      return [];
    }
  });

/** Everything that can stand at a place in the text: a pattern, and what it says. */
function rulesOf(root: HTMLElement, locale: string | undefined) {
  const others = namedBy(root);
  const list = (name: string) => word(root, name).split(',').map(nameOf).filter(Boolean);
  // Who writes in another language also writes its figures: with "pt", 3/12 is in December.
  const writes = others[0] ?? locale;
  const orderOf = (month: 'numeric' | 'short') =>
    new Intl.DateTimeFormat(writes, {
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
  // English alone can be from London or New York. Where dates start with the year, nothing on the page
  // says which, so 3/12/2026 is no answer.
  const unsure = writes === 'en' && isIso(root);
  // Whatever the order of the language, there is no month after December.
  const inOrder = (one: string, two: string, y?: string) => {
    const [m, d] = (monthFirst ? Number(one) <= 12 : Number(two) > 12) ? [one, two] : [two, one];
    return {
      m: Number(m),
      d: Number(d),
      ...(y && { y: Number(y.padStart(4, '20')) }),
      either: monthFirst && m !== d && Number(d) <= 12,
      unsure: unsure && m !== d && Math.max(Number(m), Number(d)) <= 12,
    };
  };
  const own = namesIn(locale);
  const names: Named[] = [
    // The words of the page go before the little ones here, but "to" is also a Thursday in Finnish.
    ...own.filter(([, token]) => token === 'weekday' || typeof token === 'object'),
    ...list('joinWords').map((name): Named => [name, 'join']),
    ...list('sinceWords').map((name): Named => [name, 'since']),
    ...own,
    // In Austria January has a name of its own, and the other one is known there as well.
    ...namesIn(locale?.split('-')[0]),
    ...others.flatMap((other) => [...namesIn(other), ...namesIn(other.split('-')[0])]),
    ...namesIn('en'),
  ];
  const months = names.filter(
    (entry): entry is [string, Day] => typeof entry[1] === 'object' && !!entry[1].long,
  );
  // The first of two that are equal counts: the language of the page.
  names.sort(([a], [b]) => b.length - a.length);
  const phrases = Object.entries(counted).flatMap(([name, token]) =>
    list(name).map((phrase): Rule => {
      const parts = phrase.split(/\{count\}/).map((part) => part.replace(/[^\p{L}\d ]/gu, '\\$&'));
      return [
        new RegExp(parts.join('([1-9]\\d{0,2})'), 'y'),
        (_all, count) => token(Number(count)),
      ];
    }),
  );
  function nameAt(text: string, at: number): Named | undefined {
    const found = names.find(
      (name) => text.startsWith(name[0], at) && isWhole(name, text[at + name[0].length]),
    );
    // "mar." is a Tuesday in French, and after a figure it is March.
    const month = found?.[1] === 'weekday' && /\d\.? ?$/.test(text.slice(0, at));
    return (month && shortAt(text, at)) || found;
  }
  /** The beginning of one month only, such as "sept". */
  function shortAt(text: string, at: number): Named | undefined {
    const [start = ''] = /^\p{L}{3,}/u.exec(text.slice(at)) ?? [];
    const found = start && months.filter(([name]) => name.startsWith(start));
    if (found && new Set(found.map(([, { m }]) => m)).size === 1) return [start, found[0][1]];
  }
  const patterns: Pattern[] = [
    ...phrases,
    ...[locale, ...others].flatMap(spansIn),
    [
      /(\d{4})([-/.])(\d\d?)\2(\d\d?)(?:t[\d:.]+(?:z|[+-]\d\d:\d\d|[+-]\d{4}(?!-\d))?)?(?!\d)/y,
      (_all, y, _sign, m, d) => figures(y, m, d),
    ],
    [/(\d{4})(\d\d)(\d\d)(?!\d)/y, (_all, y, m, d) => figures(y, m, d)],
    [/(\d{4})-(\d\d)(?!\d|-\d)/y, (_all, y, m) => figures(y, m)],
    // Between two days. A sign without a space around it can be a part of one, see above.
    [/ ?(?:[–—~〜→]|->|\.\.+)| [-/]|[-/] /y, () => 'join'],
    [/(\d\d?) ?月/y, (_all, m) => ({ m: Number(m) })],
    [nameAt],
    [
      /(\d\d?)([-/.]) ?(\d\d?)\2 ?(\d{4}|\d\d)(?!\d)/y,
      (_all, one, _sign, two, y) => inOrder(one, two, y),
    ],
    [/(\d\d?)([/.]) ?(\d\d?)(?!\d)/y, (_all, one, _sign, two) => inOrder(one, two)],
    [/(\d\d?)[-/.](\d{4})(?!\d)/y, (_all, m, y) => figures(y, m)],
    [/(\d{4})(?!\d)/y, (_all, y) => ({ y: Number(y) })],
    // 3rd, 1er, 3º and 1.º as well.
    [
      /(\d\d?)(?!\d)(?:\.?(?:st|nd|rd|th|er|ro|e|o|a|°)(?!\p{L}))?/uy,
      (_all, d) => ({ d: Number(d) }),
    ],
    [shortAt],
    // As in 3-Jun-2026 and 3/Jun/26. In "June 3-July 10" it stands between two days.
    [/(?<=\d)[-/](?=\p{L})/uy, () => 'sign'],
    [
      /(?<=\p{L})[-/](?=\d{4})|(?<=\d([-/])\p{L}+)\1(?=\d\d(?!\d|[-/.]?\p{L}|[-/.]\d))/uy,
      () => 'nothing',
    ],
    [/[-/]/y, () => 'join'],
    [/(?:(?![-–—/])[\s\p{P}])+/uy, () => 'nothing'],
  ];
  return function next(text: string, at: number): [number, Token] | undefined {
    for (const [pattern, token] of patterns) {
      if (typeof pattern === 'function') {
        const [name, what] = pattern(text, at) ?? [];
        if (name) return [name.length, what!];
        continue;
      }
      pattern.lastIndex = at;
      const found = pattern.exec(text);
      if (found) return [found[0].length, token!(...found)];
    }
  };
}

/** Puts one more piece of a day beside the others. Says whether it has a place there. */
function put(day: Day, piece: Day, loose?: boolean | number) {
  // "3 jun 26": the figures after a day and a month are a year.
  if (piece.d && day.d && day.m && !day.y && !piece.m) piece = { y: 2000 + piece.d };
  const { long, either, unsure, ...said } = piece;
  // "3-10/06" are days of June for many, also where 10/06 is in October.
  const taken = unsure || (either && loose) || Object.keys(said).some((key) => key in day);
  if (taken || (Object.keys(day).length && (piece.span || day.span))) return false;
  Object.assign(day, said);
  return true;
}

const shift = (day: Day, by: number) => {
  day.m! += by;
  if (day.m! > 0 && day.m! < 13) return;
  day.m! -= 12 * by;
  if (day.y) day.y += by;
};
/** The day and the month of an end as one number. Without a day it is the whole month. */
const rank = ({ m, d }: Day, end?: boolean) => (m ?? (end ? 12 : 1)) * 100 + (d ?? (end ? 31 : 1));

/** Fills in what one end leaves out and the other says, and the year that neither has. */
function complete(from: Day, to: Day, { low, high }: { low: string; high: string }) {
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
    const fits = (year: number) =>
      dayIn({ ...from, y: year }) >= low && dayIn({ ...to, y: year + over }, true) <= high;
    // This year, unless the field only takes days of the next or of the last one.
    from.y = [now, now + 1, now - 1].find(fits) ?? now;
    to.y = from.y + over;
  }
  return true;
}
const dayIn = ({ y, m, d }: Day, end?: boolean) => {
  const month = m ?? (end ? 12 : 1);
  const day = d ?? (end ? daysIn(y!, month) : 1);
  return [String(y).padStart(4, '0'), month, day]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
};

/**
 * The first and the last day that a text speaks of, as `days`. Otherwise `text` is the piece that is
 * no date, or `day` one that does not exist, with its year and month.
 */
export function readDays(root: HTMLElement, inputs: HTMLInputElement[], written: string) {
  const text = written.trim().replace(/\s+/g, ' ');
  // Letter by letter, to find the piece again in what was written.
  const letters = Array.from(text, (letter, at) => Array.from(fold(letter), () => at)).flat();
  const folded = Array.from(text, fold)
    .join('')
    // Both days as 03-06, which alone could be the third to the sixth of a month.
    .replace(/^(\D*\d\d?)-(\d\d?\D* \D*\d\d?)-(\d\d?)$/, '$1/$2/$3');
  const named = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-preset]')).find(
    ({ textContent }) => nameOf(textContent) === nameOf(text),
  );
  if (named?.dataset.preset) {
    const [first, last = ''] = daysOf(root, named.dataset).map(dayOf);
    return { days: [first, last || first] };
  }
  const next = rulesOf(root, localeOf(root));
  const ends: Day[] = [{}];
  let start = 0;
  let open = false;
  // Whether there have to be two days, and how the text says so.
  let two;
  const piece = (at: number) => {
    const whole = Array.from(text);
    return whole
      .slice(letters[start] ?? 0, letters[at] ?? whole.length)
      .join('')
      .trim();
  };
  for (let at = 0; at < folded.length;) {
    let [length, token] = next(folded, at) ?? [];
    const [first, second] = ends;
    const empty = !Object.keys(second ?? first).length;
    if (token === 'sign') token = ends.at(-1)!.m ? 'join' : 'nothing';
    // "3 and 10 June" are two days, and between them is a period.
    if (token === 'and') {
      if (two !== 'between') return { text };
      token = 'join';
    }
    if (!length) {
      // Without anything known before it, the first word alone says nothing about what is wrong.
      if (!Object.keys(ends[0]).length) return { text };
      const rest = folded.slice(at).search(/[\s,–—]/);
      return { text: piece(rest < 0 ? folded.length : at + rest) };
    }
    if ((token === 'pair' || token === 'between') && !second && empty) two = token;
    // Two of these words can stand together, as in "até ao dia 10".
    if (token === 'join' && second && empty) token = 'nothing';
    if (token === 'join') {
      ends.push({});
      if (ends.length > 2) return { text };
      start = at + length;
    } else if (token === 'since') open = true;
    else if (typeof token === 'object') {
      // Two whole dates need nothing between them.
      if (!second && first.y && first.d && token.y && token.d) ends.push({});
      if (!put(ends.at(-1)!, token, second && first.d && !first.m))
        return { text: piece(at + length) };
    }
    at += length;
  }
  if (ends.some((end) => !Object.keys(end).length) || (two && !ends[1])) return { text };
  let [from, to = open ? { span: 'today' } : { ...from }] = ends;
  [from, to] = [from, to].map((end, at) => {
    if (!end.span) return end;
    const days = daysOf(root, { preset: end.span });
    const [y, m, d] = (days[at] || days[0]).split('-').map(Number);
    return { y, m, d };
  });
  const limits = { low: dayOf(inputs[0].min), high: dayOf(inputs.at(-1)!.max) || '9999-12-31' };
  // From December to January, but not from July to June: that is a range written the other way.
  const turned = !from.y && !to.y && from.m! > to.m! && from.m! - to.m! < 6;
  if (turned) [from, to] = [to, from];
  if (!complete(from, to, limits)) return { text };
  if (dayIn(from) > dayIn(to, true)) [from, to] = [to, from];
  for (const { y, m, d } of [from, to]) {
    const last = daysIn(y!, m ?? 1);
    if (!last || d === 0 || d! > 31) return { text };
    if (d! > last) return { day: [y!, m!, last] };
  }
  const days = [dayIn(from), dayIn(to, true)];
  if (open && days[0] > days[1]) return { text };
  return inputs.length > 1 || days[0] === days[1] ? { days } : { text };
}
