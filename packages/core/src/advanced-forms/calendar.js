import { localeOf } from '../locale.js';
import { applyDirectionIcon } from '../direction-icon.js';
import {
  enhanceRange,
  focusLeft,
  formScope,
  markEmpty,
  replacePopup,
  updateInput,
  wordOf,
} from './shared.js';

// Calendar keys are civil dates, independent of the host timezone or DST.
const iso = (date) => date.toISOString().slice(0, 10);
const parse = (value) => new Date(value + 'T12:00:00Z');

function daysFrom(date, offset) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + offset);
  return next;
}

function monthFrom(date, offset) {
  const next = new Date(date);
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + offset);
  const last = new Date(next);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  next.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  return next;
}

/** The day in the value of a field. A year that is still being typed can have too many digits. */
export const dayOf = (value) => /^\d{4}-\d\d-\d\d/.exec(value)?.[0] ?? '';

/** Today where the reader is, as YYYY-MM-DD. */
export function civilToday() {
  const now = new Date();
  return iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

/**
 * Draw a month for the date fields in `root`. A field with a time as well passes itself as
 * `control`, all the fields of its range as `inputs`, and its own way to store a day as `store`.
 */
export function enhanceCalendar(
  root,
  {
    onPick,
    inputs = Array.from(root.querySelectorAll('input[type="date"]')),
    control = inputs[0],
    view = root.querySelector('[data-part="month"]'),
    store,
  } = {},
) {
  const [start, end] = inputs;
  if (!start || !view) return () => {};
  const doc = root.ownerDocument;
  const localToday = civilToday();
  const locale = localeOf(root);
  const format = (options) =>
    new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
  const heading = format({ month: 'long', year: 'numeric' });
  const weekday = format({ weekday: 'narrow' });
  const fullDay = format({ dateStyle: 'full' });
  const shortDay = format({ dateStyle: 'medium' });
  const number = new Intl.NumberFormat(locale);
  function clamp(value) {
    if (control.min && value < dayOf(control.min)) return dayOf(control.min);
    if (control.max && value > dayOf(control.max)) return dayOf(control.max);
    return value;
  }
  const inPage = root.dataset.ui === 'calendar';
  // The field that someone was in last, which says what the next day is for.
  let aim;
  let cursor = clamp(dayOf(control.value) || localToday);

  const bar = doc.createElement('div');
  bar.dataset.part = 'month-header';
  const title = doc.createElement('strong');
  title.setAttribute('aria-live', 'polite');
  function arrow(label, offset) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.dataset.shift = String(offset);
    button.textContent = offset < 0 ? '‹' : '›';
    applyDirectionIcon(button, offset < 0 ? 'previous' : 'next');
    return button;
  }
  const previous = arrow(wordOf(root, 'previousLabel', 'Previous month'), -1);
  const next = arrow(wordOf(root, 'nextLabel', 'Next month'), 1);
  bar.append(previous, title, next);
  const grid = doc.createElement('div');
  grid.dataset.part = 'days';
  const firstDay = root.dataset.weekStart === 'sunday' ? 0 : 1;
  const weekdays = doc.createElement('div');
  weekdays.dataset.part = 'weekdays';
  weekdays.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 7; index++) {
    const cell = doc.createElement('span');
    cell.textContent = weekday.format(daysFrom(parse('2023-12-31'), firstDay + index));
    weekdays.append(cell);
  }
  const status = doc.createElement('small');
  status.dataset.part = 'range-status';
  status.setAttribute('aria-live', 'polite');
  view.replaceChildren(bar, weekdays, grid);
  if (end && !store) view.append(status);
  let lastState;
  const currentState = () =>
    inputs
      .map((input) =>
        [
          input.value,
          input.min,
          input.max,
          input.step,
          input.matches(':disabled'),
          input.readOnly,
        ].join('/'),
      )
      .join('|');
  /** Paint the days between two ends. With one end chosen, the pointer or the focus is the other. */
  function band(from, to, pending) {
    for (const button of grid.children) {
      const value = button.dataset.date;
      const inside = to > from && !button.hasAttribute('data-outside');
      button.toggleAttribute('data-in-range', inside && value > from && value < to);
      if (inside && value === from) button.dataset.range = 'start';
      else if (inside && value === to) button.dataset.range = 'end';
      else delete button.dataset.range;
    }
    grid.toggleAttribute('data-pending', Boolean(pending));
  }
  function drawBand(hovered) {
    const [from, to] = inputs.map((input) => dayOf(input.value));
    if (!end) return;
    if (from && !to && hovered && !store)
      band(hovered < from ? hovered : from, hovered < from ? from : hovered, true);
    else band(from, to);
  }
  function draw() {
    lastState = currentState();
    if (end) {
      const [from, to] = inputs.map((input) => dayOf(input.value));
      let message = wordOf(root, 'rangeStartLabel', 'Choose the start of a range');
      if (from && !to) message = wordOf(root, 'rangeEndLabel', 'Choose the end of the range');
      else if (from && to >= from) message = shortDay.formatRange(parse(from), parse(to));
      if (status.textContent !== message) status.textContent = message;
    }
    const date = parse(cursor);
    const month = cursor.slice(0, 7);
    date.setUTCDate(1);
    const caption = heading.format(date);
    if (caption !== title.textContent) title.textContent = caption;
    previous.disabled = month <= (control.min || '0001-01').slice(0, 7);
    next.disabled = month >= (control.max || '9999-12').slice(0, 7);
    const beginning = daysFrom(date, -((date.getUTCDay() - firstDay + 7) % 7));
    const days = doc.createDocumentFragment();
    for (let index = 0; index < 42; index++) {
      const date = daysFrom(beginning, index);
      const value = iso(date);
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.date = value;
      button.disabled = control.matches(':disabled') || control.readOnly || value !== clamp(value);
      button.tabIndex = value === cursor ? 0 : -1;
      button.setAttribute('aria-label', fullDay.format(date));
      button.setAttribute(
        'aria-pressed',
        String(inputs.some((input) => dayOf(input.value) === value)),
      );
      if (value === localToday) button.setAttribute('aria-current', 'date');
      // The band stays inside the month on show. Days around it are only there for orientation.
      button.toggleAttribute('data-outside', value.slice(0, 7) !== month);
      button.textContent = number.format(date.getUTCDate());
      days.append(button);
    }
    grid.replaceChildren(days);
    drawBand();
  }
  function refresh() {
    if (lastState === currentState()) return;
    const focused = grid.contains(doc.activeElement);
    cursor = clamp(dayOf(control.value) || cursor);
    draw();
    if (focused) grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }
  const scope = formScope(root, start, () => {
    refresh();
    if (inPage) markEmpty(inputs);
  });
  const disposeRange = store ? () => {} : enhanceRange(root);
  const listen = (node, type, handler) => node.addEventListener(type, handler, scope.options);
  function move(value, focus) {
    cursor = clamp(value);
    draw();
    if (focus) grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }
  listen(root, 'change', (event) => {
    if (!inputs.includes(event.target)) return;
    if (store) refresh();
    else move(dayOf(event.target.value) || cursor, false);
  });
  // The month is already on the page, so the keys that would open a popup go to its day.
  if (inPage) {
    for (const input of inputs) {
      replacePopup(input, listen, () => move(cursor, true));
      for (const type of ['input', 'change', 'blur']) listen(input, type, () => markEmpty(inputs));
    }
    markEmpty(inputs);
  }
  // Safari sends no focusin when a script puts the focus in a date field, only the event after it.
  for (const type of ['focusin', 'focusout', 'click'])
    listen(root, type, ({ target }) => {
      if (inputs.includes(target)) aim = target;
    });
  listen(root, 'focusout', (event) => {
    if (focusLeft(root, event)) aim = undefined;
  });
  for (const type of ['pointerover', 'focusin'])
    listen(grid, type, (event) => drawBand(event.target.dataset.date));
  listen(grid, 'pointerleave', () => drawBand(doc.activeElement?.dataset.date));
  listen(view, 'click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.shift) {
      move(iso(monthFrom(parse(cursor), Number(button.dataset.shift))), false);
      return;
    }
    const value = button.dataset.date;
    if (!value) return;
    let complete = true;
    if (store) store(value);
    else if (!end) updateInput(start, value);
    else if (aim === end && start.value && end.value) {
      // Only the end was asked for. A day before the start cannot be one, so it moves the start,
      // and the end is still to be chosen.
      complete = value >= start.value;
      updateInput(complete ? end : start, value);
      if (complete) aim = undefined;
    } else if (start.value && end.value) {
      complete = false;
      updateInput(end, '');
      updateInput(start, value);
    } else {
      const other = start.value || end.value;
      complete = Boolean(other);
      updateInput(start, other && other < value ? other : value);
      if (other) updateInput(end, other < value ? value : other);
    }
    move(value, true);
    onPick?.({ event, value, complete });
  });
  listen(grid, 'keydown', (event) => {
    if (!event.target.dataset.date || event.altKey || event.metaKey || event.ctrlKey) return;
    const date = parse(event.target.dataset.date);
    const weekDay = (date.getUTCDay() - firstDay + 7) % 7;
    const rtl = getComputedStyle(root).direction === 'rtl';
    const steps = {
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekDay,
      End: 6 - weekDay,
    };
    let target;
    if (Object.hasOwn(steps, event.key)) target = daysFrom(date, steps[event.key]);
    else if (event.key === 'PageUp' || event.key === 'PageDown') {
      target = monthFrom(date, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
    } else return;
    event.preventDefault();
    move(iso(target), true);
  });
  draw();
  return () => {
    scope.dispose();
    disposeRange();
    if (inPage) for (const input of inputs) input.removeAttribute('data-empty');
    view.replaceChildren();
  };
}
