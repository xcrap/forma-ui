/*
  Reads a date or a time that starts with the year, as people type it and as other programs write
  it: 2026-08-30, 2026/8/30, 20260830, 2026-08-30T17:15:00Z, 17:15, 1715, 5:15 pm.
*/
const two = (figures: string) => figures.padStart(2, '0');

/**
 * The figures of every script as 0 to 9. Unicode keeps each ten of them together. The marks for the
 * direction of a text, which Windows and Excel copy with a date, are left out.
 */
export const plain = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\p{Nd}/gu, (figure) => {
      const at = figure.codePointAt(0)!;
      const block = at & ~15;
      return String(at - (/\p{Nd}/u.test(String.fromCodePoint(block)) ? block : block + 6));
    });

/** The number of days in a month, or 0 for a month that does not exist. */
export const daysIn = (year: number, month: number) =>
  month >= 1 && month <= 12 ? new Date(Date.UTC(2000 + (year % 400), month, 0)).getUTCDate() : 0;

const dates = /^(\d{4})(?:([-/. ])(\d\d?)\2(\d\d?)|(\d\d)(\d\d))(?!\d(?!\d{3}))/;
const clocks =
  /^(?:(\d\d?)(?:h|[:.h](\d\d)(?:[:.](\d\d)(?:[.,]\d+)?)?( ?[+-]\d\d:?\d\d)?)?|(\d\d?)(\d\d)(\d\d)?) ?(?:([ap])\.?m?\.?)?z?$/;

/** `written` says that a program has written the text, with a T between the day and the time. */
function timeIn(text: string, seconds: boolean, written?: boolean | null) {
  const found = clocks.exec(text);
  if (!found) return undefined;
  const [, h = found[5], m = found[6] ?? '00', s = found[7], away, , , , half] = found;
  // The distance to Greenwich changes nothing. But in 08:00-12:30 it would be another time.
  if (away?.includes('-') && !s && !written) return undefined;
  // Twelve is the first hour of each half.
  const hour = half ? (Number(h) % 12) + (half === 'p' ? 12 : 0) : Number(h);
  if (hour > 23 || (half && !(+h >= 1 && +h <= 12)) || +m > 59 || +s > 59) return undefined;
  return two(String(hour)) + ':' + m + (seconds && s && s !== '00' ? ':' + s : '');
}

/**
 * What a text says to a native date, time or datetime field, as `value`. Otherwise `day` is a date
 * that does not exist, with its year and month, or nothing says that this is no date at all.
 * Seconds only count where the field has them.
 */
export function readDate(type: string, text: string, seconds: boolean) {
  const words = plain(text)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[‐-―−]/g, '-');
  const found = dates.exec(words);
  const rest = found ? words.slice(found[0].length).replace(/^(?:t|, ?| )/, '') : words;
  const time = rest && timeIn(rest, seconds, found && words[found[0].length] === 't');
  if (type === 'time') return time ? { value: time } : {};
  if (!found) return {};
  const [, year, , month = found[5], date = found[6]] = found;
  const last = daysIn(Number(year), Number(month));
  if (!last || !Number(year) || !Number(date) || +date > 31 || (rest && !time)) return {};
  if (+date > last) return { day: [Number(year), Number(month), last] };
  const day = [year, two(month), two(date)].join('-');
  if (type === 'date') return { value: day };
  return time ? { value: day + 'T' + time } : {};
}

const typing: Record<'date' | 'time', [RegExp, string][]> = {
  date: [
    [/^(\d{4})(\d)$/, '$1-$2'],
    [/^(\d{4}-\d\d)(\d)$/, '$1-$2'],
  ],
  time: [
    [/^([01]\d|2[0-3])(\d)$/, '$1:$2'],
    [/^(\d\d:\d\d)(\d)$/, '$1:$2'],
  ],
};
/**
 * Puts in the sign that comes next once a figure is typed after it, so the keys of a phone, which
 * have only figures, are enough. `2026` is still `2026`, and becomes `2026-0` with a zero.
 */
export function spaceOut(type: string, text: string, seconds: boolean) {
  const [, day = '', rest = text] = /^(\d{4}-\d\d-\d\d)( ?\d.*)$/.exec(text) ?? [];
  if (type !== 'time' && !day)
    return typing.date.reduce((now, [sign, wanted]) => now.replace(sign, wanted), text);
  if (type === 'date') return text;
  const [minutes, whole] = typing.time;
  const time = rest.trim().replace(...minutes);
  return (day && day + ' ') + (seconds ? time.replace(...whole) : time);
}
