/*
  How a date reads in a text field. React writes the same on a server, so nothing here needs a page.
*/
type Say = (word: string) => string;
const formats = new Map<string, Intl.DateTimeFormat>();
/** Days in the words of a language. */
/** @internal */
export function daysFormat(locale: string | undefined, withYear = true) {
  const key = locale + ' ' + withYear;
  let format = formats.get(key);
  if (!format) {
    let tag;
    try {
      // Server templates often write en_US.
      [tag] = Intl.getCanonicalLocales(locale?.replaceAll('_', '-') || undefined);
    } catch {}
    format = new Intl.DateTimeFormat(tag, {
      day: 'numeric',
      month: 'short',
      year: withYear ? 'numeric' : undefined,
      calendar: 'gregory',
      timeZone: 'UTC',
    });
    formats.set(key, format);
  }
  return format;
}
const noon = (day: string) => new Date(day + 'T12:00:00Z');

/** The value of a native field as `2026-08-30`, `2026-08-30 17:15` or `17:15`. */
export const isoText = (value: unknown) => String(value ?? '').replace('T', ' ');

/** A server and each browser put other spaces around the dash, or none. */
const rangeIn = (format: Intl.DateTimeFormat, from: string, to: string) =>
  format.formatRange(noon(from), noon(to)).replace(/\s*–\s*/, ' – ');

/** One day or two, as "3 Jun – 10 Jul 2026" in a language, or with `iso` in figures. */
export function daysText(values: readonly string[], locale: string | undefined, iso: boolean) {
  const [from, to = from] = values.filter(Boolean).toSorted();
  if (!from) return '';
  if (iso) return from === to ? from : from + ' – ' + to;
  return rangeIn(daysFormat(locale), from, to);
}

/** Whether a field has seconds, by its `step`. */
/** @internal */
export const hasSeconds = (step: unknown) => step === 'any' || Number(step ?? 0) % 60 > 0;

/** The letters in an empty field of this type. `say` gives the words of a language. */
export function lettersOf(type: string, step: unknown, say: Say) {
  const date = type !== 'time' && say('dateLetters');
  const time =
    type !== 'date' && say('timeLetters') + (hasSeconds(step) ? say('secondLetters') : '');
  return [date, time].filter(Boolean).join(' ');
}

/** What people can write, for an empty field that reads words: one day, or a range of them. */
export function exampleOf(count: number, locale: string | undefined, iso: boolean, say: Say) {
  if (iso) return Array.from({ length: count }, () => say('dateLetters')).join(' – ');
  // Nobody has to write a year.
  const format = daysFormat(locale, false);
  return rangeIn(format, '2026-06-03', count > 1 ? '2026-07-10' : '2026-06-03');
}

/** The `size` of a field for days in words, where a language needs more room than the styles give. */
export function sizeOf(count: number, locale: string | undefined, iso: boolean) {
  const { length } = daysText(['2026-09-28', '2027-12-30'].slice(0, count), locale, iso);
  return length > (count > 1 ? 28 : 12) ? length : undefined;
}

/** Whether a component shows its dates with the year first. The closest choice around it counts. */
/** @internal */
export const isIso = (root: Element) =>
  root.closest<HTMLElement>('[data-format="iso"], [data-format="system"]')?.dataset.format ===
  'iso';
