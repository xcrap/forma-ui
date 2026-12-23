import { localeOf } from '../locale.js';
import { applyDirectionIcon } from '../direction-icon.js';
import { formScope, updateInput, enhanceRange } from './shared.js';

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

export function enhanceCalendar(root, { onPick } = {}) {
  const inputs = Array.from(root.querySelectorAll('input[type="date"]'));
  const [start, end] = inputs;
  const view = root.querySelector('[data-part="month"]');
  if (!start || !view) return () => {};
  const doc = root.ownerDocument;
  const today = new Date();
  const localToday =
    today.getFullYear() +
    '-' +
    String(today.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(today.getDate()).padStart(2, '0');
  const locale = localeOf(root);
  const format = (options) =>
    new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
  const heading = format({ month: 'long', year: 'numeric' });
  const weekday = format({ weekday: 'narrow' });
  const fullDay = format({ dateStyle: 'full' });
  const shortDay = format({ dateStyle: 'medium' });
  const number = new Intl.NumberFormat(locale);
  function clamp(value) {
    if (start.min && value < start.min) return start.min;
    if (start.max && value > start.max) return start.max;
    return value;
  }
  let cursor = clamp(start.value || localToday);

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
  const previous = arrow('Previous month', -1);
  const next = arrow('Next month', 1);
  bar.append(previous, title, next);
  const grid = doc.createElement('div');
  grid.dataset.part = 'days';
  const firstDay = root.dataset.weekStart === 'sunday' ? 0 : 1;
  const weekdays = doc.createElement('div');
  weekdays.dataset.part = 'weekdays';
  weekdays.setAttribute('aria-hidden', 'true');
  for (let day = 0; day < 7; day++) {
    const cell = doc.createElement('span');
    cell.textContent = weekday.format(daysFrom(parse('2023-12-31'), firstDay + day));
    weekdays.append(cell);
  }
  const status = doc.createElement('small');
  status.dataset.part = 'range-status';
  status.setAttribute('aria-live', 'polite');
  view.replaceChildren(bar, weekdays, grid);
  if (end) view.append(status);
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
  function draw() {
    lastState = currentState();
    if (end) {
      let message = 'Choose the start of a range';
      if (start.value && !end.value) message = 'Choose the end of the range';
      else if (start.value && end.value >= start.value)
        message = shortDay.formatRange(parse(start.value), parse(end.value));
      if (status.textContent !== message) status.textContent = message;
    }
    const date = parse(cursor);
    const month = cursor.slice(0, 7);
    date.setUTCDate(1);
    const caption = heading.format(date);
    if (caption !== title.textContent) title.textContent = caption;
    previous.disabled = month <= (start.min || '0001-01').slice(0, 7);
    next.disabled = month >= (start.max || '9999-12').slice(0, 7);
    const beginning = daysFrom(date, -((date.getUTCDay() - firstDay + 7) % 7));
    const days = doc.createDocumentFragment();
    for (let index = 0; index < 42; index++) {
      const day = daysFrom(beginning, index);
      const value = iso(day);
      const button = doc.createElement('button');
      const selected = inputs.some((input) => input.value === value);
      button.type = 'button';
      button.dataset.date = value;
      button.disabled = start.matches(':disabled') || start.readOnly || value !== clamp(value);
      button.tabIndex = value === cursor ? 0 : -1;
      button.setAttribute('aria-label', fullDay.format(day));
      button.setAttribute('aria-pressed', String(selected));
      if (value === localToday) button.setAttribute('aria-current', 'date');
      const outside = value.slice(0, 7) !== month;
      button.toggleAttribute('data-outside', outside);
      // The band stays inside the month on show. Days around it are only there for orientation.
      if (end && start.value && end.value > start.value && !outside) {
        button.toggleAttribute('data-in-range', value > start.value && value < end.value);
        if (value === start.value) button.dataset.range = 'start';
        else if (value === end.value) button.dataset.range = 'end';
      }
      button.textContent = number.format(day.getUTCDate());
      days.append(button);
    }
    grid.replaceChildren(days);
  }
  function refresh() {
    if (lastState === currentState()) return;
    const focused = grid.contains(doc.activeElement);
    cursor = clamp(start.value || cursor);
    draw();
    if (focused) grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }
  const scope = formScope(root, start, refresh);
  const disposeRange = enhanceRange(root);
  function move(value, focus) {
    cursor = clamp(value);
    draw();
    if (focus) grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }
  root.addEventListener(
    'change',
    (event) => {
      if (inputs.includes(event.target)) move(event.target.value || cursor, false);
    },
    scope.options,
  );
  view.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.shift) {
        move(iso(monthFrom(parse(cursor), Number(button.dataset.shift))), false);
        return;
      }
      const value = button.dataset.date;
      if (!value) return;
      if (!end) updateInput(start, value);
      else if (!start.value || end.value) {
        updateInput(end, '');
        updateInput(start, value);
      } else {
        const first = start.value;
        updateInput(start, value < first ? value : first);
        updateInput(end, value < first ? first : value);
      }
      move(value, true);
      onPick?.({ value, complete: !end || Boolean(end.value) });
    },
    scope.options,
  );
  grid.addEventListener(
    'keydown',
    (event) => {
      if (!event.target.dataset.date || event.altKey || event.metaKey || event.ctrlKey) return;
      const day = parse(event.target.dataset.date);
      const weekDay = (day.getUTCDay() - firstDay + 7) % 7;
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
      if (Object.hasOwn(steps, event.key)) target = daysFrom(day, steps[event.key]);
      else if (event.key === 'PageUp' || event.key === 'PageDown') {
        target = monthFrom(day, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
      } else return;
      event.preventDefault();
      move(iso(target), true);
    },
    scope.options,
  );
  draw();
  return () => {
    scope.dispose();
    disposeRange();
    view.replaceChildren();
  };
}
