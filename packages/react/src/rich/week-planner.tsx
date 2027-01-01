'use client';
import { weekPlannerBehaviors, type PlannerChange, type PlannerEvent } from 'formafui/behaviors';
import {
  dayAfter,
  daysAround,
  isDayShown,
  lanesOf,
  minutesOf,
  opensWeek,
  seen,
  weekdayOf,
  weekLike,
  weekText,
} from 'formafui/hydrated';
import {
  Fragment,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Icon } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';
import { useOwnedList } from '../owned-list.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { Button } from '../primitives.js';
import { useBehavior, usePageLanguage } from '../use-behavior.js';
import { useWords } from '../words.js';

export type { PlannerChange, PlannerEvent } from 'formafui/behaviors';

export interface WeekPlannerEvent extends PlannerEvent {
  /** A second line, such as a place or a person. */
  note?: ReactNode;
  /** Makes it a link, which cannot be changed in the planner. */
  href?: string | undefined;
  /** Stays as it is, among others that can be changed. */
  locked?: boolean | undefined;
  /** Attributes for this event alone, such as `data-testid`. */
  props?: PartProps<'li'> | undefined;
}
/** A room, a person, or a day of a week without dates. */
export interface WeekPlannerColumn {
  id: string;
  title: string;
  note?: ReactNode;
}
type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export type WeekPlannerProps = Omit<ComponentPropsWithRef<'section'>, 'children' | 'title'> & {
  /** What it is, for a screen reader, such as `Studio calendar`. */
  label: string;
  /** In place of the days in view. `null` leaves it out. */
  title?: ReactNode;
  events?: readonly WeekPlannerEvent[] | undefined;
  defaultEvents?: readonly WeekPlannerEvent[] | undefined;
  /**
   * Gets the events as they would be, and what somebody has done. With `events`, a list that you do
   * not set is a no, and the event goes back. Return a promise when you answer later.
   */
  onEventsChange?:
    ((next: WeekPlannerEvent[], change: PlannerChange) => void | Promise<unknown>) | undefined;
  /** Called in place of opening the name, for a dialog of your own. */
  onEventOpen?: ((event: WeekPlannerEvent) => void) | undefined;
  /** How many days are side by side. 5 is a week without its days of rest. A phone shows 3 or 1. */
  days?: 1 | 2 | 3 | 5 | 7 | undefined;
  /**
   * The day to show, as `2027-03-10`, or today. Another one goes there. Name it if a server renders
   * the page, because there it can be another day.
   */
  day?: string | undefined;
  /** The first and the last day there is. Without them, somebody can go on and on. */
  first?: string | undefined;
  last?: string | undefined;
  /** What stands side by side in place of days. The events say which one with `column`. */
  columns?: readonly WeekPlannerColumn[] | undefined;
  /** The first and the last full hour, as `08:00`. */
  from?: string | undefined;
  to?: string | undefined;
  /** The minutes that an event moves and grows by. */
  step?: number | undefined;
  /** What the colors mean: the first name is for `kind: 1`, and there are four. */
  kinds?: readonly string[] | undefined;
  /** A line above a day, by its date, such as a holiday. */
  notes?: Readonly<Record<string, ReactNode>> | undefined;
  /** The page's language decides, unless you name a day. */
  weekStartsOn?: Weekday | 'auto' | undefined;
  hourCycle?: 12 | 24 | undefined;
  size?: 'sm' | 'md' | undefined;
  /** A plain timetable. */
  readOnly?: boolean | undefined;
  /** `false` leaves out the message with Undo after a deletion. */
  undo?: boolean | undefined;
  /** The moment to show as now, as `2027-03-10T11:20`, in place of the clock. */
  now?: string | undefined;
  /** More buttons above the days. */
  actions?: ReactNode;
  /** The heading level of the title. The days are one below it. */
  level?: 2 | 3 | 4 | undefined;
  /** Called when other days are in view. */
  onDaysChange?: ((first: string, last: string) => void) | undefined;
  parts?:
    | Parts<{
        header: 'header';
        title: 'h2';
        controls: 'div';
        hours: 'ol';
        columns: 'div';
        column: 'section';
        day: 'h3';
        note: 'p';
        list: 'ul';
        event: 'li';
        kinds: 'ul';
      }>
    | undefined;
};

const today = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
    .toISOString()
    .slice(0, 10);
};

/** The list after a change. What the app has added to an event stays with it. */
function changed(
  events: readonly WeekPlannerEvent[],
  { type, before: _, ...event }: PlannerChange,
  gone: Map<string, WeekPlannerEvent>,
): readonly WeekPlannerEvent[] {
  const old = events.find(({ id }) => id === event.id);
  if (type === 'remove') {
    if (old) gone.set(old.id, old);
    return events.filter((one) => one !== old);
  }
  // The app has taken it away since, so there is nothing to change.
  if (!old && type !== 'add') return events;
  const next = { ...(old ?? gone.get(event.id)), ...event };
  return old ? events.map((one) => (one === old ? next : one)) : [...events, next];
}

/** Some days with their hours, and events that can be made, moved and stretched. */
export function WeekPlanner({
  label,
  title,
  events,
  defaultEvents = [],
  onEventsChange,
  onEventOpen,
  days = 7,
  day,
  first,
  last,
  columns,
  from = '08:00',
  to = '18:00',
  step,
  kinds = [],
  notes,
  weekStartsOn,
  hourCycle,
  size,
  readOnly,
  undo,
  now,
  actions,
  level = 2,
  onDaysChange,
  parts,
  ref,
  ...props
}: WeekPlannerProps) {
  const say = useWords('week-planner');
  const id = useId();
  const { current, latest, change } = useOwnedList(events, defaultEvents);
  const gone = useRef(new Map<string, WeekPlannerEvent>());
  const root = useBehavior<HTMLElement>(weekPlannerBehaviors, {
    event: 'fui:before-events-change',
    onEvent(event) {
      event.preventDefault();
      const next = changed(latest.current, event.detail, gone.current);
      // The planner looks for the answer until it is there, or until it hears that this was all.
      const answered = () =>
        root.current?.dispatchEvent(new CustomEvent('fui:answered', { detail: event.detail }));
      if (next === latest.current) return answered();
      let answer: void | Promise<unknown>;
      change(next, () => (answer = onEventsChange?.(next as WeekPlannerEvent[], event.detail)));
      if (answer! instanceof Promise) answer.then(answered, answered);
      else answered();
    },
    structure: [from, to, step, hourCycle, weekStartsOn, readOnly].join(),
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const language = usePageLanguage(root);
  const week = weekLike(language, weekStartsOn);
  const text = weekText(language, hourCycle);

  // The days that are there. They become more before somebody comes to the last one.
  const [start] = useState(() => now?.slice(0, 10) ?? today());
  const middle = day ?? start;
  const clamp = (date: string) =>
    first && date < first ? first : last && date > last ? last : date;
  const around = daysAround(middle, days, week);
  const [reach, setReach] = useState({ middle, from: middle, to: middle });
  const isKnown = reach.middle === middle;
  const [low, high] = [
    clamp(isKnown && reach.from < around[0] ? reach.from : around[0]),
    clamp(isKnown && reach.to > around.at(-1)! ? reach.to : around.at(-1)!),
  ];
  const shown: string[] = [];
  if (!columns)
    for (let date = low; date <= high; date = dayAfter(date, 1))
      if (isDayShown(date, days, week)) shown.push(date);
  /** At least a week on both sides of what is in view. */
  const grow = (from: string, to: string) =>
    setReach((old) => {
      const isSame = old.middle === middle;
      const next = { middle, from: dayAfter(from, -7), to: dayAfter(to, 7) };
      if (isSame && old.from < next.from) next.from = old.from;
      if (isSame && old.to > next.to) next.to = old.to;
      return isSame && next.from === old.from && next.to === old.to ? old : next;
    });
  useEffect(() => {
    if (!columns) grow(around[0], around.at(-1)!);
  }, [middle, days, !columns]);

  const handlers = useRef({ onEventOpen, grow, onDaysChange });
  useLayoutEffect(() => {
    handlers.current = { onEventOpen, grow, onDaysChange };
  });
  useLayoutEffect(() => {
    const element = root.current!;
    const life = new AbortController();
    element.addEventListener(
      'fui:event-open',
      (event) => {
        const pressed = latest.current.find((one) => one.id === event.detail.id);
        if (event.target !== element || !handlers.current.onEventOpen || !pressed) return;
        event.preventDefault();
        handlers.current.onEventOpen(pressed);
      },
      { signal: life.signal },
    );
    element.addEventListener(
      'fui:days-change',
      (event) => {
        if (event.target !== element) return;
        const { first, last } = event.detail;
        if (!columns) handlers.current.grow(first, last);
        handlers.current.onDaysChange?.(first, last);
      },
      { signal: life.signal },
    );
    return () => life.abort();
  }, [!columns]);

  const Title = `h${level}` as 'h2';
  const DayTitle = `h${level + 1}` as 'h3';
  const hours = { from: minutesOf(from), to: minutesOf(to) };
  const eventsOf = (items: WeekPlannerEvent[]) => {
    const inOrder = items
      .map((event) => ({
        event,
        span: { start: minutesOf(event.start), end: minutesOf(event.end) },
      }))
      .sort((a, b) => a.span.start - b.span.start);
    const lanes = lanesOf(inOrder.map(({ span }) => seen(span, hours)));
    return inOrder.map(({ event, span }, at) => {
      const isButton = onEventOpen || !(readOnly || event.locked);
      const kind = event.kind && kinds[event.kind - 1];
      const [starts, ends] = text.span(span);
      const words = (
        <>
          {event.name}
          {event.note != null && <small>{event.note}</small>}
          <small data-part="time" suppressHydrationWarning>
            {` ${starts} `}
            <span suppressHydrationWarning>{ends}</span>
          </small>
          {kind && <span data-part="kind">{kind}</span>}
        </>
      );
      const { lane, wide } = lanes[at];
      return (
        <li
          {...join(parts?.event, event.props)}
          style={
            {
              ...parts?.event?.style,
              ...event.props?.style,
              '--_lane': lane,
              '--_wide': wide,
            } as CSSProperties
          }
          key={event.id}
          data-event={event.id}
          data-start={event.start}
          data-end={event.end}
          data-kind={event.kind}
          data-locked={event.locked ? '' : undefined}
        >
          {event.href ? (
            <a href={event.href}>{words}</a>
          ) : isButton ? (
            <button type="button">{words}</button>
          ) : (
            <span>{words}</span>
          )}
        </li>
      );
    });
  };
  const column = (
    name: ReactNode,
    items: WeekPlannerEvent[],
    note: ReactNode,
    { date, column }: { date?: string | undefined; column?: string },
  ) => {
    const key = column ?? date!;
    return (
      <section
        {...parts?.column}
        key={key}
        data-date={date}
        data-column={column}
        data-rest={date && !column && week.weekend.includes(weekdayOf(date)) ? '' : undefined}
        data-first={date && !column && opensWeek(date, days, week) ? '' : undefined}
        data-today={date && date === now?.slice(0, 10) ? '' : undefined}
      >
        <DayTitle {...parts?.day} id={id + key} suppressHydrationWarning>
          {name}
        </DayTitle>
        {note != null && (
          <p {...parts?.note} data-part="note">
            {note}
          </p>
        )}
        <ul role="list" {...parts?.list} aria-labelledby={id + key}>
          {eventsOf(items)}
        </ul>
      </section>
    );
  };
  const inView = columns
    ? day && text.range(day)
    : text.range(clamp(around[0]), clamp(around.at(-1)!));
  const heading = title === undefined ? inView : title;
  const isMovable = !columns || columns.length > 1;
  const control = (part: 'today' | 'previous' | 'next', icon?: string) => (
    <Button
      variant="ghost"
      size="sm"
      data-part={part}
      iconOnly={Boolean(icon)}
      aria-label={icon && say(part + 'Label')}
    >
      {icon ? <Icon name={icon as 'chevron-left'} /> : say(part + 'Label')}
    </Button>
  );
  return (
    <section
      aria-label={label}
      {...props}
      {...styleOptions({
        days: columns ? Math.min(columns.length, 7) : days,
        day,
        from,
        to,
        step,
        now,
        size,
        'hour-cycle': hourCycle,
        'week-start': weekStartsOn,
        readonly: readOnly,
        undo: undo === false && 'none',
        whole: columns && true,
      })}
      ref={root}
      data-fui="week-planner"
    >
      <header {...parts?.header} data-part="header">
        {heading != null && heading !== '' && (
          <Title
            {...parts?.title}
            data-part={title === undefined ? 'title' : 'heading'}
            aria-live={title === undefined ? 'polite' : undefined}
            suppressHydrationWarning
          >
            {heading}
          </Title>
        )}
        <div {...parts?.controls} data-part="controls">
          {!columns && control('today')}
          {isMovable && control('previous', 'chevron-left')}
          {isMovable && control('next', 'chevron-right')}
          {actions}
          {!readOnly && (
            <Button size="sm" data-part="add" aria-label={say('newLabel')}>
              <Icon name="plus" />
              <span>{say('newLabel')}</span>
            </Button>
          )}
        </div>
      </header>
      <ol {...parts?.hours} data-part="hours" aria-hidden="true">
        {Array.from({ length: Math.floor((hours.to - hours.from) / 60) + 1 }, (_, at) => (
          <li key={at} suppressHydrationWarning>
            {text.time(hours.from + at * 60)}
          </li>
        ))}
      </ol>
      <div {...parts?.columns} data-part="columns">
        {columns
          ? columns.map(({ id, title, note }) =>
              column(
                title,
                current.filter(
                  (event) => event.column === id && (!day || !event.day || event.day === day),
                ),
                note,
                { date: day, column: id },
              ),
            )
          : shown.map((date) => {
              const [name, number] = text.head(date);
              const head = (
                <Fragment>
                  {name} <b suppressHydrationWarning>{number}</b>
                </Fragment>
              );
              return column(
                head,
                current.filter((event) => event.day === date),
                notes?.[date],
                { date },
              );
            })}
      </div>
      {kinds.length > 0 && (
        <ul role="list" {...parts?.kinds} data-part="kinds" aria-label={say('kindLabel')}>
          {kinds.map((name, at) => (
            <li key={name} data-kind={at + 1}>
              {name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
