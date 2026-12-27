import type { Listen } from '../events.js';
import { byKey as isKeyed } from '../by-key.js';
import { applyDirectionIcon } from '../direction-icon.js';
import { focusedIn } from '../focus.js';
import { localeOf } from '../locale.js';
import { onceReleased } from '../validation.js';
import { word } from '../words.js';
import { bindColumns, byKey, fieldNames } from './columns.js';
import { nativesOf } from './date-faces.js';
import { bindTexts } from './date-text.js';
import {
  civilToday,
  dateLocked,
  dayNotes,
  dayOf,
  enhanceRange,
  firstDayOf,
  fitsRule,
  iso,
  lengthRule,
  markEmpty,
  noteOn,
  obstacle,
  onStep,
  parseDay,
  replacePopup,
  unmarkEmpty,
  updateDate,
} from './dates-shared.js';
import { createMonthTrip } from './month-trip.js';
import { focusLeft, formScope } from './shared.js';

interface CalendarOptions {
  inputs: HTMLInputElement[];
  control?: HTMLInputElement;
  view: HTMLElement;
  store?: (value: string) => void;
  fits?: (day: string) => boolean;
  onPick?: (choice: { event: MouseEvent; value: string; complete: boolean }) => void;
}

function daysFrom(date: Date, offset: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + offset);
  return next;
}

/** The same day in another month, or the last one of a month that is too short. */
function monthFrom(date: Date, offset: number) {
  const next = new Date(date);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + offset);
  const last = new Date(next);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  next.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  return next;
}
const monthOf = (day: string) => day.slice(0, 7);
const shift = (month: string, offset: number) =>
  monthOf(iso(monthFrom(parseDay(month + '-01'), offset)));

/**
 * Draw one month or two for date fields. A field with a time as well has its own way to store a
 * day, and `fits` says which days it can take. `inputs` are all the fields of a range and `control`
 * is the one that sets the limits.
 */
export function bindCalendar(
  root: HTMLElement,
  {
    inputs,
    control = inputs[0],
    view,
    store,
    fits = (day) => onStep(control, day),
    onPick,
  }: CalendarOptions,
) {
  const [start, end] = inputs;
  // Date and time panels can have a field each. A shared calendar works as long as one end is free.
  const locked = () => (store ? dateLocked(control) : inputs.every(dateLocked));
  /** The only end of a range that can be written, while the other one is locked. */
  function onlyFree() {
    const free = end && !store ? inputs.filter((input) => !dateLocked(input)) : [];
    return free.length === 1 ? free[0] : undefined;
  }
  /** Whether a day and the locked end of the range make no range together. */
  function against(day: string) {
    const free = onlyFree();
    const other = free && dayOf((free === start ? end : start).value);
    if (!other) return false;
    const [from, to] = free === start ? [day, other] : [other, day];
    return from > to || Boolean(obstacle(root, notes, from, to)) || !fitsRule(root, from, to);
  }
  const doc = root.ownerDocument;
  let today = civilToday();
  const locale = localeOf(root);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
  const headings: Record<string, Intl.DateTimeFormat> = {};
  const weekday = format({ weekday: 'narrow' });
  const fullDay = format({ dateStyle: 'full' });
  const shortDay = format({ dateStyle: 'medium' });
  const monthName = format({ month: 'short' });
  const number = new Intl.NumberFormat(locale, { useGrouping: false });
  const firstDay = firstDayOf(root);
  const lowest = () => dayOf(control.min) || '0001-01-01';
  const highest = () => dayOf(control.max) || '9999-12-31';
  const clamp = (value: string) =>
    value < lowest() ? lowest() : value > highest() ? highest() : value;
  // The field that someone was in last, which says what the next day is for.
  let aim: HTMLInputElement | undefined;
  // An empty field begins where the other end of its range is.
  const begin = () =>
    clamp(dayOf(control.value) || dayOf(inputs.find(({ value }) => value)?.value) || civilToday());
  let cursor = begin();
  // The month of the first pane.
  let first = monthOf(cursor);
  let notes: ReturnType<typeof dayNotes> = [];
  // How long a range may be, in words.
  let rule = '';
  // The finished range that a new one has begun to replace.
  let earlier: string[] | undefined;
  let picking = false;
  let lastState: string | undefined;
  // What the fields held when the days were drawn.
  let held: string | undefined;

  const make = <K extends keyof HTMLElementTagNameMap = 'div'>(
    part: string,
    tag: K = 'div' as K,
  ) => {
    const element = doc.createElement(tag);
    element.dataset.part = part;
    if (tag === 'button') (element as HTMLButtonElement).type = 'button';
    return element;
  };
  const panes = Array.from({ length: root.dataset.months === '2' ? 2 : 1 }, (_, index) => {
    const box = make('pane');
    const header = make('month-header');
    // The name of the first month opens the choice of any other one.
    const name = make('title', 'strong');
    name.setAttribute('aria-live', 'polite');
    const title = index ? name : make('month-title', 'button');
    if (!index) name.append(title);
    const arrow = (part: string, offset: number) => {
      const button = make(part, 'button');
      button.setAttribute('aria-label', word(root, part + 'Label'));
      button.dataset.shift = String(offset);
      button.textContent = offset < 0 ? '‹' : '›';
      applyDirectionIcon(button, part);
      return button;
    };
    const previous = arrow('previous', -1);
    const next = arrow('next', 1);
    header.append(name, previous, next);
    const weekdays = make('weekdays');
    weekdays.setAttribute('aria-hidden', 'true');
    for (let day = 0; day < 7; day++) {
      const cell = doc.createElement('span');
      cell.textContent = weekday.format(daysFrom(parseDay('2023-12-31'), firstDay + day));
      weekdays.append(cell);
    }
    const grid = make('days');
    box.append(header, weekdays, grid);
    const weeks = root.hasAttribute('data-week-numbers') && make('weeks');
    if (weeks) {
      weeks.setAttribute('aria-hidden', 'true');
      grid.before(weeks);
    }
    return { box, title, previous, next, grid, weeks };
  });
  const { title } = panes[0];
  const status = make('range-status', 'small');
  view.replaceChildren(...panes.map(({ box }) => box), status);

  // Any month of any year, in the place of the days.
  const named = fieldNames(locale);
  const jump = make('jump');
  const columns = bindColumns(jump, {
    onPick(cell, index, event) {
      const date = parseDay(cursor);
      const [year, month] = cell.dataset.time!.split('-').map(Number);
      const offset =
        (year - date.getUTCFullYear()) * 12 + (month ? month - 1 - date.getUTCMonth() : 0);
      move(iso(monthFrom(date, offset)));
      // A year is only half of the answer, so the months stay.
      if (index) {
        if (byKey(event)) columns.focus(0);
      } else browse(false, byKey(event));
    },
  });
  panes[0].box.append(jump);
  function drawJump() {
    const now = first.slice(0, 4);
    const [low, high] = [lowest(), highest()];
    // Without limits: everybody who is alive, and the next twenty years.
    const year = Number(today.slice(0, 4));
    const from = Math.min(+now, control.min ? +low.slice(0, 4) : year - 120);
    const to = Math.max(+now, high < '9999' ? +high.slice(0, 4) : year + 20);
    columns.draw([
      {
        name: 'month',
        label: named('month'),
        across: 2,
        cells: Array.from({ length: 12 }, (_, index) => {
          const month = shift(now + '-01', index);
          return [
            monthName.format(parseDay(month + '-01')),
            month,
            month >= monthOf(low) && month <= monthOf(high),
            month === first,
          ];
        }),
      },
      {
        name: 'year',
        label: named('year'),
        cells: Array.from({ length: to - from + 1 }, (_, index) => {
          const value = String(Number(from) + index).padStart(4, '0');
          return [
            number.format(Number(value)),
            value,
            value >= low.slice(0, 4) && value <= high.slice(0, 4),
            value === now,
          ];
        }),
      },
    ]);
  }
  /** Show the choice of a month and a year, or go back to the days. */
  function browse(open: boolean, focus?: boolean) {
    view.toggleAttribute('data-jump', open);
    jump.hidden = !open;
    title.setAttribute('aria-expanded', String(open));
    if (open) {
      drawJump();
      columns.reveal();
      if (focus) columns.focus(1);
    } else if (focus) focusDay();
  }
  const starts = () => root.dataset.startView === 'years' && !control.value;
  const focusDay = () =>
    view
      .querySelector<HTMLElement>('[data-part="days"] [tabindex="0"]')
      ?.focus({ preventScroll: true });

  const currentState = () =>
    JSON.stringify([
      dayNotes(root),
      lengthRule(root),
      ...inputs.map((input) => [
        input.value,
        input.min,
        // markEmpty() puts this one there, when the days have been drawn already.
        input.max.startsWith('9999-') ? '' : input.max,
        input.step,
        input.matches(':disabled'),
        input.readOnly,
      ]),
    ]);
  const values = () => inputs.map((input) => dayOf(input.value));
  const heldNow = () => inputs.map(({ value }) => value).join();
  /** Paint the days between two ends. With one end chosen, the pointer or the focus is the other. */
  function band(from: string, to: string, pending?: boolean) {
    for (const { grid } of panes) {
      for (const button of grid.children as HTMLCollectionOf<HTMLButtonElement>) {
        const value = button.dataset.date!;
        const inside = to > from && !button.hasAttribute('data-outside');
        button.toggleAttribute('data-in-range', inside && value > from && value < to);
        if (inside && value === from) button.dataset.range = 'start';
        else if (inside && value === to) button.dataset.range = 'end';
        else delete button.dataset.range;
      }
      grid.toggleAttribute('data-pending', Boolean(pending));
    }
  }
  /** Follow the pointer or the focus: with the open end of a range, and with what a day has to say. */
  function follow(day?: string) {
    const [from, to] = values();
    // Away from the days, the chosen one speaks.
    if (!end) day ||= from;
    // Once a range is complete, its ends say what it is. The last night of a stay can be taken.
    else if (to && (day === from || day === to)) day = undefined;
    const far = Boolean(day) && outOfReach(day!);
    if (end) {
      if (from && !to && day && !store && !far)
        band(day < from ? day : from, day < from ? from : day, true);
      else band(from, to);
    }
    const note = day && (far ? rule : noteOn(notes, day)?.text);
    let message = '';
    if (far) message = rule;
    else if (note) message = shortDay.format(parseDay(day!)) + ': ' + note;
    else if (end) {
      message = (from && rule) || word(root, from ? 'rangeEndLabel' : 'rangeStartLabel');
      if (from && to >= from && fitsRule(root, from, to)) {
        message = shortDay.formatRange(parseDay(from), parseDay(to));
        const count = (+parseDay(to) - +parseDay(from)) / 864e5;
        if (root.dataset.range === 'nights')
          message += ' · ' + word(root, 'nightsLabel', { count });
        else if (rule) message += ' · ' + word(root, 'daysLabel', { count: count + 1 });
      }
    }
    // The name of the day has the note as well.
    status.setAttribute('aria-live', note ? 'off' : 'polite');
    if (status.textContent !== message) status.textContent = message;
  }
  /** Whether a stay can end on a day that is taken from that night on. */
  function leaves(day: string) {
    const [from, to] = values();
    const open = root.dataset.range === 'nights' && from && (!to || aim === end) && day > from;
    return Boolean(open) && fitsRule(root, from, day) && !obstacle(root, notes, from, day);
  }
  const taken = (day: string) => Boolean(noteOn(notes, day)?.blocked) && !leaves(day);
  /** Where a range has a length, whether this day cannot be the other end of it. */
  function outOfReach(day: string) {
    if (!end || !rule || taken(day)) return false;
    const [from, to] = values();
    const apart = (...ends: [string, string]) =>
      !fitsRule(root, ...ends) || Boolean(obstacle(root, notes, ...ends));
    // The two ends have a panel each. The start is free, or the whole range could never move.
    if (store) return control === end && Boolean(from) && (day < from || apart(from, day));
    // For another end, a day before the start begins again.
    if (from && to) return aim === end && day > from && apart(from, day);
    const other = from || to;
    return Boolean(other) && day !== other && apart(...([other, day].sort() as [string, string]));
  }
  function dayButton(date: Date, month: string, chosen: string[], off: boolean) {
    const value = iso(date);
    const outside = monthOf(value) !== month;
    const note = noteOn(notes, value);
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.date = value;
    button.disabled = off || value !== clamp(value);
    button.tabIndex = value === cursor && !outside ? 0 : -1;
    button.setAttribute('aria-pressed', String(chosen.includes(value)));
    if (value === today) button.setAttribute('aria-current', 'date');
    // The band stays inside the month on show. Days around it are only there for orientation.
    button.toggleAttribute('data-outside', outside);
    button.textContent = number.format(date.getUTCDate());
    if (note) {
      // A day that cannot be chosen can still be reached, or nobody would learn why.
      if (taken(value)) button.setAttribute('aria-disabled', 'true');
      else if (!note.short) button.append(make('mark', 'span'));
      if (note.tone) button.dataset.tone = note.tone;
      if (note.short) {
        const short = doc.createElement('small');
        short.textContent = note.short;
        // It is in the name of the day, which starts with what the day shows.
        short.setAttribute('aria-hidden', 'true');
        button.append(' ', short);
      }
    }
    const far = outOfReach(value);
    if ((far || against(value) || !fits(value)) && !button.hasAttribute('aria-disabled')) {
      // The keys pass over it, on their way to the next one that can be chosen.
      button.setAttribute('aria-disabled', 'true');
      button.dataset[far ? 'outOfReach' : 'offStep'] = '';
    }
    button.setAttribute(
      'aria-label',
      [note?.short && button.textContent, fullDay.format(date), note?.text, far && rule]
        .filter(Boolean)
        .join(', '),
    );
    return button;
  }
  /** The size can change later, and there is no room for a long name in a small one. */
  function entitle() {
    const month = root.dataset.size === 'sm' ? 'short' : 'long';
    const heading = (headings[month] ??= format({ month, year: 'numeric' }));
    panes.forEach((pane, index) => {
      const caption = heading.format(parseDay(shift(first, index) + '-01'));
      if (caption !== pane.title.textContent) pane.title.textContent = caption;
    });
  }
  /** `way` is one month on or back, if somebody has pressed for it. */
  function draw(way = 0) {
    // The months that leave, to go out of sight as the next ones come.
    const old = new Map(way ? panes.map(({ grid }) => [grid, Array.from(grid.children)]) : []);
    lastState = currentState();
    held = heldNow();
    today = civilToday();
    notes = dayNotes(root);
    rule = lengthRule(root);
    status.hidden = !end && !notes.length;
    view.toggleAttribute(
      'data-short-notes',
      notes.some(({ short }) => short),
    );
    const chosen = values();
    const off = locked();
    panes.forEach((pane, index) => {
      const month = shift(first, index);
      const date = parseDay(month + '-01');
      // Not `disabled`, which would drop the focus of whoever has just come to the last month.
      pane.previous.setAttribute('aria-disabled', String(first <= monthOf(lowest())));
      pane.next.setAttribute('aria-disabled', String(month >= monthOf(highest())));
      const beginning = daysFrom(date, -((date.getUTCDay() - firstDay + 7) % 7));
      pane.grid.replaceChildren(
        ...Array.from({ length: 42 }, (_, day) =>
          dayButton(daysFrom(beginning, day), month, chosen, off),
        ),
      );
      (pane.weeks as HTMLDivElement | undefined)?.replaceChildren?.(
        ...Array.from({ length: 6 }, (_, row) => {
          // A week belongs to the year that has its Thursday.
          const thursday = daysFrom(beginning, row * 7 + ((11 - firstDay) % 7));
          const cell = doc.createElement('span');
          const week = (+thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 6048e5;
          cell.textContent = number.format(Math.floor(week) + 1);
          return cell;
        }),
      );
    });
    entitle();
    (title as HTMLButtonElement).disabled = monthOf(lowest()) === monthOf(highest());
    if (view.hasAttribute('data-jump')) drawJump();
    follow();
    if (way && !view.hasAttribute('data-jump')) trip.go(old, way);
    else trip.end();
  }
  /** Draw the month that `value` is in, unless one of the panes has it already. */
  function move(value: string, focus?: boolean, byPress?: boolean) {
    const before = first;
    cursor = clamp(value);
    const month = monthOf(cursor);
    // The second pane only counts where there is room for it.
    const shown = panes[1]?.box.offsetWidth ? 2 : 1;
    if (month < first || month > shift(first, shown - 1)) first = month;
    const way = byPress ? [-1, 1].find((step) => shift(before, step) === first) : 0;
    draw(way);
    if (focus) focusDay();
    if (first !== before) tellMonth();
  }
  const tellMonth = () =>
    root.dispatchEvent(
      new CustomEvent('fui:month-change', { bubbles: true, detail: { month: first } }),
    );
  function refresh() {
    entitle();
    if (lastState === currentState()) return;
    const active = focusedIn(root);
    const focused = view.contains(active) && (active as HTMLElement).dataset.date;
    // Prices that arrive for the month on show must not lead away from it.
    const day = held !== heldNow() && dayOf(control.value);
    move(day || cursor, Boolean(focused));
  }

  const scope = formScope(root, start, refresh, inputs);
  const trip = createMonthTrip(view, scope.options.signal);
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  listen(root, 'change', (event) => {
    if (!inputs.includes(event.target as HTMLInputElement)) return;
    // Safari tells of a typed date as a press on a day takes its focus. That day has to stay for
    // the click.
    if (view.matches(':active')) onceReleased(doc, refresh);
    else if (store) refresh();
    else move(dayOf((event.target as HTMLInputElement).value) || cursor);
  });
  /** What can be chosen as an end depends on the field that somebody comes from. */
  function aimAt(field?: HTMLInputElement) {
    // A text for both ends asks for neither of them.
    const [input, other] = field ? nativesOf(field) : [];
    if (other || aim === input) return;
    aim = input;
    // In Safari the first news of a field can be that a press on a day has just taken its focus.
    // Another button in the place of that day would never hear the click.
    if (rule && !store && !view.matches(':active')) draw();
  }
  // Safari sends no focusin when a script puts the focus in a date field, only the event after it.
  for (const type of ['focusin', 'focusout', 'click'] as const)
    listen(root, type, ({ target }) => {
      if (inputs.includes(nativesOf(target as HTMLInputElement)[0]))
        aimAt(target as HTMLInputElement);
    });
  listen(root, 'focusout', (event) => {
    if (focusLeft(root, event)) aimAt(undefined);
  });
  for (const { grid } of panes) {
    for (const type of ['pointerover', 'focusin'] as const)
      listen(grid, type, ({ target }) =>
        follow((target as HTMLElement).closest('button')?.dataset.date),
      );
    listen(grid, 'pointerleave', () =>
      follow((focusedIn(root) as HTMLElement | null)?.dataset.date),
    );
  }
  /** Put a day where it belongs. Says whether that completes the choice. */
  function pick(value: string) {
    const free = onlyFree();
    if (store) store(value);
    else if (!end) updateDate(start, value);
    else if (free) {
      updateDate(free, value);
      // The page can wait for this one before it lets people choose the other.
      return dateLocked(free === start ? end : start);
    } else if (aim === end && start.value && end.value) {
      // Only the end was asked for. A day before the start cannot be one, so it moves the start,
      // and the end is still to be chosen.
      const whole =
        value >= start.value &&
        !obstacle(root, notes, start.value, value) &&
        fitsRule(root, start.value, value);
      updateDate(whole ? end : start, value);
      if (!whole) return false;
      aim = undefined;
    } else if (start.value && end.value) {
      updateDate(end, '');
      updateDate(start, value);
      return false;
    } else {
      let other = start.value || end.value;
      // Where one day is too short for a range, the same day again takes it back.
      if (rule && other === value && !fitsRule(root, value, value)) {
        for (const input of inputs) updateDate(input, '');
        return false;
      }
      // Nothing can run across a day that is taken, so the choice begins again behind it.
      if (other && obstacle(root, notes, ...([other, value].sort() as [string, string]))) {
        updateDate(end, '');
        other = '';
      }
      updateDate(start, other && other < value ? other : value);
      if (!other) return false;
      updateDate(end, other < value ? value : other);
    }
    return true;
  }
  // What is typed or comes from a preset is meant.
  listen(root, 'input', () => {
    if (!picking) earlier = undefined;
  });
  listen(view, 'click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button || button.disabled) return;
    const { shift: offset, date: value } = button.dataset;
    if (button === title) {
      // Safari does not focus a button that is pressed, and Escape would not be heard here.
      title.focus({ preventScroll: true });
      browse(Boolean(jump.hidden), byKey(event));
    } else if (offset) {
      if (button.ariaDisabled === 'true') return;
      first = shift(first, Number(offset));
      cursor = clamp(iso(monthFrom(parseDay(cursor), Number(offset))));
      draw(isKeyed() ? 0 : Number(offset));
      tellMonth();
    } else if (value) {
      if (locked()) return;
      // The field that somebody comes from can have changed since the days were drawn.
      const blocked = taken(value) || outOfReach(value) || against(value) || !fits(value);
      const before = inputs.map((input) => input.value);
      picking = true;
      const complete = !blocked && pick(value);
      picking = false;
      if (complete) earlier = undefined;
      else if (!blocked && before.every(Boolean)) earlier ??= before;
      // A panel that closes with this day has no need to go anywhere first.
      move(value, true, !onPick && !isKeyed());
      if (!blocked) onPick?.({ event, value, complete });
    }
  });
  listen(view, 'keydown', (event) => {
    const { target, key, shiftKey } = event as typeof event & { target: HTMLElement };
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    // In a panel Escape closes the whole of it first.
    if (key === 'Escape' && !jump.hidden && !event.defaultPrevented) {
      event.preventDefault();
      browse(false);
      title.focus();
    }
    if (!(target as HTMLElement).dataset.date) return;
    const date = parseDay((target as HTMLElement).dataset.date!);
    const weekDay = (date.getUTCDay() - firstDay + 7) % 7;
    const rtl = doc.defaultView!.getComputedStyle(root).direction === 'rtl';
    const step = {
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekDay,
      End: 6 - weekDay,
    }[key];
    const page = { PageUp: -1, PageDown: 1 }[key];
    if (step === undefined && !page) return;
    event.preventDefault();
    move(iso(page ? monthFrom(date, page * (shiftKey ? 12 : 1)) : daysFrom(date, step!)), true);
  });
  draw();
  browse(starts());
  return {
    status,
    get noted() {
      return Boolean(end || notes.length);
    },
    /** Go to where the choice begins: the chosen day, or the years for a birth date. */
    focus() {
      // Safari tells of a date that was typed when its field is left. That draws the days again,
      // so it has to come before one of them gets the focus. The arrow stays as it is, and to the
      // page the focus has not left. Without a day to go to it stays in the field.
      if (!locked()) panes[0].previous.focus({ preventScroll: true });
      cursor = begin();
      first = monthOf(cursor);
      draw();
      browse(starts(), true);
    },
    /** Whether a day can be chosen now. */
    takes(day: string) {
      notes = dayNotes(root);
      rule = lengthRule(root);
      return day === clamp(day) && !taken(day) && !outOfReach(day) && fits(day);
    },
    /** Put a finished range back when the one in its place has only one day, or breaks a rule. */
    restore() {
      const whole = inputs.every((input) => input.value && input.validity.valid);
      if (!whole && !locked()) earlier?.forEach((value, index) => updateDate(inputs[index], value));
      earlier = undefined;
    },
    /** Show a day without choosing it. */
    show(day?: string) {
      browse(false);
      move(day!, true);
    },
    dispose() {
      scope.dispose();
      view.replaceChildren();
    },
  };
}

/** A calendar on the page. Its fields say what is chosen, and take the same days when typed. */
export function enhanceCalendar(root: HTMLElement) {
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="date"]'));
  const view = root.querySelector<HTMLElement>('[data-part="month"]');
  if (!inputs.length || !view) return () => {};
  const stopTexts = bindTexts(root);
  const calendar = bindCalendar(root, { inputs, view });
  const stopRange = enhanceRange(root);
  const mark = () => markEmpty(inputs);
  const scope = formScope(root, inputs[0], mark);
  for (const input of inputs) {
    // The month is already on the page, so the keys that would open a popup go to its day.
    const listen: Listen = (node, type, handler) =>
      node.addEventListener(type, handler as EventListener, scope.options);
    replacePopup(input, listen, calendar.focus);
    for (const type of ['input', 'change', 'blur'] as const) listen(input, type, mark);
  }
  mark();
  return () => {
    calendar.dispose();
    stopRange();
    scope.dispose();
    unmarkEmpty(inputs);
    stopTexts();
  };
}
