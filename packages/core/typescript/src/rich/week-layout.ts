/*
  Where the events of a week stand, and how its days and hours are written. Nothing here reads a page,
  so React writes the same on a server. A day is a text such as 2027-03-10 and a time is a number of
  minutes, so a night in which the clocks change is as long as any other.
*/
export interface Span {
  start: number;
  end: number;
}
/** The share of a day's width that is before an event, and the share that it takes. */
export interface Lane {
  lane: number;
  wide: number;
}

/** A shorter event is drawn as high as half an hour, so that its name can be read. */
export const LEAST = 30;
const DAY = 864e5;

export const minutesOf = (time: string | undefined) => {
  const [hour, minute = 0] = (time ?? '').split(':').map(Number);
  return hour * 60 + minute || 0;
};
/** A day ends at 24:00. What goes on after that is on the clock of the next one. */
export const clockOf = (minutes: number) => {
  const at = minutes === 1440 ? minutes : (minutes + 1440) % 1440;
  return [Math.floor(at / 60), at % 60].map((part) => String(part).padStart(2, '0')).join(':');
};

const dateOf = (day: string) => new Date(day + 'T12:00Z');
export const dayAfter = (day: string, days: number) =>
  new Date(+dateOf(day) + days * DAY).toISOString().slice(0, 10);
/** 0 for Sunday, as the browser counts. */
export const weekdayOf = (day: string) => dateOf(day).getUTCDay();
/** The day that opens the week around this one. */
export const weekStart = (day: string, first: number) =>
  dayAfter(day, -((weekdayOf(day) - first + 7) % 7));

interface Week {
  firstDay: number;
  weekend: number[];
}
/** The first day of a week and the days of rest where this language is at home. */
export function weekOf(locale: string | undefined): Week {
  const { locale: found } = new Intl.DateTimeFormat(locale).resolvedOptions();
  const about = new Intl.Locale(found) as Intl.Locale & { weekInfo?: Week };
  const { firstDay, weekend } = about.getWeekInfo?.() ?? about.weekInfo ?? {};
  return { firstDay: (firstDay ?? 1) % 7, weekend: (weekend ?? [6, 7]).map((day) => day % 7) };
}
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** The same with a first day that the page has named. */
export function weekLike(locale: string | undefined, named?: string) {
  const week = weekOf(locale);
  const at = WEEK.indexOf(named!);
  return at < 0 ? week : { ...week, firstDay: at };
}

/** Five days leave out two. Where only one is a day of rest, the one before it goes too. */
const isLeftOut = (weekday: number, { weekend }: Week) =>
  weekend.includes(weekday) || (weekend.length < 2 && weekend.includes((weekday + 1) % 7));
/** Whether a day is on show in a week of so many days. */
export const isDayShown = (day: string, count: number, week: Week) =>
  count !== 5 || !isLeftOut(weekdayOf(day), week);
/** Whether it is the first one on show in its week, which need not be the day that opens the week. */
export function opensWeek(day: string, count: number, week: Week) {
  let first = week.firstDay;
  if (count === 5) while (isLeftOut(first, week)) first = (first + 1) % 7;
  return weekdayOf(day) === first;
}

/** The days on show around one of them: a week of 7, or of 5 without its days of rest, or 3, or 1. */
export function daysAround(day: string, count: number, week: Week) {
  const isWeek = count > 3;
  const from = isWeek ? weekStart(day, week.firstDay) : day;
  return Array.from({ length: isWeek ? 7 : count }, (_, at) => dayAfter(from, at)).filter((one) =>
    isDayShown(one, count, week),
  );
}

/**
 * Where an event is seen between the first and the last hour. One that is too short to read takes
 * half an hour, and one outside of these hours stands at their edge.
 */
export function seen({ start, end }: Span, { from, to }: { from: number; to: number }): Span {
  const top = Math.max(from, Math.min(start, to - LEAST));
  return { start: top, end: Math.min(to, Math.max(end, top + LEAST)) };
}

/**
 * Events that overlap share the width of their day, and one that has nobody beside it for its whole
 * time takes what is left. The answers come in the order of the events.
 */
export function lanesOf(spans: Span[]): Lane[] {
  const answers: Lane[] = spans.map(() => ({ lane: 0, wide: 1 }));
  let lanes: number[][] = [];
  let until = -Infinity;
  const meets = (a: number, b: number) =>
    spans[a].start < spans[b].end && spans[b].start < spans[a].end;
  function close() {
    lanes.forEach((lane, at) => {
      for (const one of lane) {
        let wide = 1;
        while (lanes[at + wide]?.every((other) => !meets(one, other))) wide++;
        answers[one] = { lane: at / lanes.length, wide: wide / lanes.length };
      }
    });
    lanes = [];
  }
  const inOrder = Array.from(spans.keys()).sort(
    (a, b) => spans[a].start - spans[b].start || spans[b].end - spans[a].end || a - b,
  );
  for (const one of inOrder) {
    const { start, end } = spans[one];
    if (start >= until) close();
    until = Math.max(lanes.length ? until : -Infinity, end);
    const free = lanes.find((lane) => spans[lane.at(-1)!].end <= start);
    if (free) free.push(one);
    else lanes.push([one]);
  }
  close();
  return answers;
}

/** The days and the hours in the words of a language. */
export function weekText(locale: string | undefined, hourCycle?: number | string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', calendar: 'gregory', ...options });
  const cycle = { 12: 'h12', 24: 'h23' }[String(hourCycle)] as 'h12' | 'h23' | undefined;
  const clock = format({
    hour: 'numeric',
    minute: '2-digit',
    ...(cycle && { hourCycle: cycle }),
  });
  const isHalf = clock.resolvedOptions().hour12!;
  const long = format({ weekday: 'long', day: 'numeric', month: 'long' });
  const dates = format({ day: 'numeric', month: 'long' });
  const brief = format({ day: 'numeric', month: 'short' });
  const weekday = format({ weekday: 'short' });
  const number = format({ day: 'numeric' });
  // Browsers and servers disagree on which narrow spaces belong here.
  const plain = (text: string) => text.replace(/\u2009/g, ' ').replace(/\u202f/g, '\u00a0');
  /** In the morning or after noon is clear from the place of a time beside the hours. */
  const short = (minutes: number) =>
    clock
      .formatToParts(minutes * 6e4)
      .filter(({ type }) => type !== 'dayPeriod')
      .map(({ value }) => value)
      .join('')
      .trim()
      // 9:00 is calmer than 09:00 in a small block.
      .replace(/^0(?=\d)/, '');
  const onTheHour = /[:.]00(?!\d)/;
  /** And so is 9 AM than 9:00 AM. */
  const time = (minutes: number) =>
    isHalf ? plain(clock.format(minutes * 6e4)).replace(onTheHour, '') : short(minutes);
  const bare = (minutes: number) => short(minutes).replace(onTheHour, '');
  const isBefore = clock.formatToParts(0)[0].type === 'dayPeriod';
  // Midnight at the end of a day is no longer its evening.
  const halfOf = (minutes: number) => Math.floor(minutes / 720);
  return {
    time,
    short,
    /** The start of an event and what follows it, which can go to a second line. */
    span({ start, end }: Span) {
      // The half of the day is said once if it is the same one, where this language puts it.
      const isOnce = isHalf && halfOf(start) === halfOf(end);
      return [
        isOnce && !isBefore ? bare(start) : time(start),
        '– ' + (isOnce && isBefore ? bare(end) : time(end)),
      ];
    },
    /** The short name of a day and its number. */
    head: (day: string) => [weekday.format(dateOf(day)), number.format(dateOf(day))],
    day: (day: string) => long.format(dateOf(day)),
    range(first: string, last = first, isBrief = false) {
      const form = isBrief ? brief : dates;
      const [from, to] = [form.format(dateOf(first)), form.format(dateOf(last))];
      if (first === last) return plain(from);
      const words = form.formatRange(dateOf(first), dateOf(last));
      // Japanese and Chinese have no range with the name of a month, and answer 03/08～03/14. At the
      // turn of the year all languages add both years, which takes too much room in a narrow place.
      const isOwn = /\d\/\d/.test(words) || (isBrief && /\p{Nd}{4}/u.test(words));
      return plain(isOwn ? from + ' – ' + to : words);
    },
  };
}
export type WeekText = ReturnType<typeof weekText>;
