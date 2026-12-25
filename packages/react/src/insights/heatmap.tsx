'use client';
import { heatmapBehaviors } from 'formafui/behaviors';
import { useId, useImperativeHandle, type ComponentPropsWithRef, type ReactNode } from 'react';
import type { Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export type HeatmapProps = Omit<ComponentPropsWithRef<'figure'>, 'children' | 'title'> & {
  title: ReactNode;
  /** The first day, as `YYYY-MM-DD`. Of a date and time, only the date is read. */
  start: string;
  /** One number per day from `start`, without gaps. `null` leaves a day blank. */
  values: readonly (number | null)[];
  /** What is counted, named beside the number, such as `Stories filed`. */
  measure: string;
  /** The smallest value of each of the four colored steps. Defaults to quarters of the highest. */
  levels?: readonly [number, number, number, number] | undefined;
  summary?: ReactNode;
  legend?: readonly [less: string, more: string] | undefined;
  weekStartsOn?: 'monday' | 'sunday' | undefined;
  size?: ComponentSize | undefined;
  /** The color of the steps, when the number is good or bad news. */
  tone?: Tone | undefined;
  /** Makes the days selectable. It gets the day as `YYYY-MM-DD` and its value. */
  onDaySelect?: ((day: { date: string; value: number }) => void) | undefined;
  /** The chosen day, as `YYYY-MM-DD`, when your code decides which one it is. */
  selected?: string | undefined;
  /**
   * The language of the dates. It is not read from the browser, so the server uses the same one.
   * Their exact wording can still differ between the two, and then the server's stays.
   */
  locale?: string | undefined;
  parts?:
    | Parts<{
        title: 'figcaption';
        scroll: 'div';
        table: 'table';
        footer: 'div';
        summary: 'p';
        legend: 'div';
      }>
    | undefined;
};

// Every date is midnight UTC, where all days have the same length.
const dayLength = 864e5;
const week = [0, 1, 2, 3, 4, 5, 6];

export function Heatmap({
  title,
  start,
  values,
  measure,
  levels,
  summary,
  legend,
  weekStartsOn,
  size,
  tone,
  onDaySelect,
  selected,
  locale = 'en',
  parts,
  id,
  ref,
  ...props
}: HeatmapProps) {
  const say = useWords('heatmap');
  const root = useBehavior<HTMLElement>(heatmapBehaviors, {
    event: 'fui:day-select',
    onEvent:
      onDaySelect &&
      ((event) => {
        if (selected !== undefined) event.preventDefault();
        onDaySelect({ date: event.detail.date, value: Number(event.detail.value) });
      }),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const generated = useId();
  const caption = (id ?? generated) + '-title';

  const first = Date.parse(start.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(first))
    throw new RangeError(`Heatmap needs a start such as "2025-10-01", not "${start}".`);
  const lead = (new Date(first).getUTCDay() + (weekStartsOn === 'sunday' ? 0 : 6)) % 7;
  const day = (index: number) => new Date(first + (index - lead) * dayLength);
  const language = locale.replaceAll('_', '-');
  const name = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' });
    return (date: Date) => format.format(date);
  };
  const monthName = name({ month: 'short' });
  const weekName = name({ month: 'short', day: 'numeric' });
  const weekdayName = name({ weekday: 'short' });

  // Before the first value arrives, an empty quarter shows what the space is for.
  const length = values.length ? Math.ceil((lead + values.length) / 7) : 13;
  const weeks = Array.from({ length }, (_, index) => index * 7);
  const months: { opens: Date; span: number }[] = [];
  for (const index of weeks) {
    // The first week can open in the month before. Its first day on show decides.
    const opens = day(Math.max(index, lead));
    if (months.at(-1)?.opens.getUTCMonth() === opens.getUTCMonth()) months.at(-1)!.span++;
    else months.push({ opens, span: 1 });
  }

  const highest = Math.max(...values.map((value) => value || 0));
  const level = (value: number) => {
    if (levels) return levels.filter((least) => value >= least).length;
    return value > 0 ? Math.ceil((value / highest) * 4) : 0;
  };

  return (
    <figure
      {...props}
      {...styleOptions({ size, tone, measure, locale: language, selectable: !!onDaySelect })}
      id={id}
      ref={root}
      data-fui="heatmap"
    >
      <figcaption {...parts?.title} id={caption}>
        {title}
      </figcaption>
      <div {...parts?.scroll} data-part="scroll">
        <table {...parts?.table} aria-labelledby={caption}>
          <colgroup>
            <col />
            <col span={weeks.length} />
          </colgroup>
          <thead>
            <tr>
              <td />
              {months.map(({ opens, span }, index) => (
                <th scope="col" colSpan={span} key={index}>
                  <span suppressHydrationWarning>{monthName(opens)}</span>
                </th>
              ))}
            </tr>
            <tr data-part="weeks">
              <td />
              {weeks.map((index) => (
                <th scope="col" key={index}>
                  <time dateTime={day(index).toISOString().slice(0, 10)} suppressHydrationWarning>
                    {weekName(day(index))}
                  </time>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {week.map((row) => (
              <tr key={row}>
                <th scope="row" suppressHydrationWarning>
                  {weekdayName(day(row))}
                </th>
                {weeks.map((index) => {
                  const value = values[index + row - lead];
                  return value == null || Number.isNaN(value) ? (
                    <td key={index} />
                  ) : (
                    <td
                      key={index}
                      data-level={level(value)}
                      aria-selected={
                        (selected &&
                          day(index + row)
                            .toISOString()
                            .startsWith(selected)) ||
                        undefined
                      }
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div {...parts?.footer} data-part="footer">
        {summary != null && <p {...parts?.summary}>{summary}</p>}
        <div {...parts?.legend} data-part="legend" aria-hidden="true">
          {legend?.[0] ?? say('lessLabel')}
          {[0, 1, 2, 3, 4].map((step) => (
            <span key={step} data-level={step} />
          ))}
          {legend?.[1] ?? say('moreLabel')}
        </div>
      </div>
    </figure>
  );
}
