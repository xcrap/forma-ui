import { localeOf } from '../locale.js';
import { civilToday, dayOf, enhanceCalendar } from './calendar.js';
import { bindPicker, pickerFooter } from './picker.js';
import { enhanceRange, updateInput, wordOf } from './shared.js';

/** Whether a click came from a key. */
const byKey = (event) => event.detail === 0;

const two = (number) => String(number).padStart(2, '0');
const range = (length) => Array.from({ length }, (_, index) => index);
const minute = 60_000;

/** Milliseconds for "09:30" or "2026-11-30T09:30", the same way the browser counts its steps. */
const stamp = (value) => Date.parse((value.includes('T') ? value : '1970-01-01T' + value) + 'Z');

/**
 * Whether the field itself shows AM and PM. That follows the browser's language or the system's
 * settings, which a script cannot ask for, so measure an empty copy of the field.
 */
function showsHalves(input) {
  const doc = input.ownerDocument;
  const field = doc.createElement('input');
  field.type = 'time';
  field.dataset.ui = 'input';
  field.value = '10:00';
  const text = doc.createElement('span');
  text.textContent = '10:00';
  for (const node of [field, text])
    node.style.cssText =
      'position:absolute;visibility:hidden;inline-size:max-content;min-inline-size:0;padding:0;border:0;font:100px/1 sans-serif';
  input.after(field, text);
  const wide = field.offsetWidth > text.offsetWidth * 1.4;
  field.remove();
  text.remove();
  return wide;
}

/**
 * Columns of hours and minutes, or one list of times where the steps are long. Seconds and
 * AM/PM join when the field has them.
 */
function timeView(root, input, view, onComplete) {
  const doc = input.ownerDocument;
  const dated = input.type !== 'time';
  const locale = localeOf(input);
  const names = new Intl.DisplayNames(locale, { type: 'dateTimeField' });
  const named = (field) => {
    const name = names.of(field);
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };
  const anyTime = wordOf(root, 'timeLabel', 'Time');
  let halves;
  let columns = [];
  // The time that the columns were last moved to, and whether a press in them is changing it.
  let seen;
  let picking = false;
  // Stands beside the name of the month and says the time as the field does.
  const title = doc.createElement('strong');

  const parts = () => {
    const time = input.value.split('T').pop();
    return { date: dayOf(input.value), time };
  };
  const step = () => (Number(input.step) || 60) * 1000;
  /** The day that a time belongs to while the field is still empty. */
  function day() {
    const { date } = parts();
    if (!dated || date) return date;
    const today = civilToday();
    const [min, max] = [dayOf(input.min), dayOf(input.max)];
    return min && today < min ? min : max && today > max ? max : today;
  }
  const whole = (time, date = day()) => (dated ? date + 'T' + time : time);
  /** Whether any moment from `from` to `to` lies between min and max. Hours can go past midnight. */
  function within(from, to = from) {
    const [min, max] = [input.min, input.max].map((value) => (value ? stamp(value) : NaN));
    const late = !(to < min);
    const early = !(from > max);
    return min > max ? late || early : late && early;
  }
  /** Where the browser starts to count the steps. */
  const base = () => stamp(input.min || input.defaultValue || '00:00') || 0;
  const onStep = (moment) => (moment - base()) % step() === 0;
  /** The closest moment that the field accepts. */
  function settle(time, date) {
    const near = (moment, round) => base() + round((moment - base()) / step()) * step();
    let moment = near(stamp(whole(time, date)), Math.round);
    if (!within(moment)) {
      const min = input.min && stamp(input.min);
      moment = min && moment < min ? min : near(stamp(input.max), Math.floor);
    }
    const text = new Date(moment).toISOString();
    const seconds = moment % minute ? text.slice(16, 19) : '';
    return (dated ? text.slice(0, 11) : '') + text.slice(11, 16) + seconds;
  }
  /** What to start from in an empty field: the next full hour. */
  function soon() {
    const now = new Date();
    return two(Math.min(now.getHours() + 1, 23)) + ':00';
  }

  function column(name, label) {
    const element = doc.createElement('div');
    element.dataset.part = 'time-column';
    element.dataset.unit = name;
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', label);
    const heading = doc.createElement('small');
    heading.textContent = label;
    heading.setAttribute('aria-hidden', 'true');
    const list = doc.createElement('div');
    list.dataset.part = 'times';
    element.append(heading, list);
    let shown;
    return {
      element,
      list,
      /** Each cell is [text, the time it stands for, whether it can be picked, whether it is on]. */
      draw(cells) {
        const key = cells.map(([text]) => text).join();
        if (key !== shown) {
          shown = key;
          list.replaceChildren(
            ...cells.map(([text]) => {
              const button = doc.createElement('button');
              button.type = 'button';
              button.textContent = text;
              return button;
            }),
          );
        }
        // One stop for the Tab key: the chosen cell, or the closest to it that can be picked.
        const wanted = cells.findIndex(([, , , on]) => on);
        let now = -1;
        for (const [index, [, , open]] of cells.entries())
          if (open && (now < 0 || Math.abs(index - wanted) < Math.abs(now - wanted))) now = index;
        if (now < 0) now = Math.max(0, wanted);
        cells.forEach(([, time, open, on], index) => {
          const button = list.children[index];
          button.dataset.time = time;
          button.disabled = !open;
          button.setAttribute('aria-pressed', String(on === true));
          button.tabIndex = index === now ? 0 : -1;
        });
      },
    };
  }

  const clock = (options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  const digits = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });

  function draw() {
    halves ??= showsHalves(input);
    const { time } = parts();
    const chosen = Boolean(time);
    const read = (text) => [text.slice(0, 2), text.slice(3, 5), text.slice(6, 8)].map(Number);
    // What is marked, and what the other columns go with. A time that is out of bounds is marked
    // all the same, but a minute beside it has to give one that the field takes.
    let start = time || soon();
    if (!within(stamp(whole(start)))) start = settle(start).split('T').pop();
    const [hour, min, second] = read(start);
    const marked = read(time || start);
    const at = (h, m, s = 0) => stamp(whole(two(h) + ':' + two(m) + ':' + two(s)));
    const short = clock({
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: halves ? 'h12' : 'h23',
    });
    // Long steps leave few enough times to read down one list, and one press picks one.
    const every = step() / minute;
    let times = [];
    if (every >= 1 && (every >= 15 || (!dated && input.min && input.max))) {
      times = range(1440)
        .map((index) => [index, at(Math.floor(index / 60), index % 60)])
        .filter(([, moment]) => onStep(moment) && within(moment));
      if (times.length > 96) times = [];
    }
    const units = [];
    if (times.length) {
      // A night shift is listed from its beginning.
      const first = input.min > input.max && input.max ? stamp(input.min) : -Infinity;
      if (!dated) times.sort(([, a], [, b]) => (a < first) - (b < first) || a - b);
      const near = times.reduce((best, item) =>
        Math.abs(item[1] - at(hour, min)) < Math.abs(best[1] - at(hour, min)) ? item : best,
      );
      units.push([
        'time',
        anyTime,
        times.map((item) => {
          const [index, moment] = item;
          const text = two(Math.floor(index / 60)) + ':' + two(index % 60);
          const on = chosen && text === time.slice(0, 5) && !marked[2];
          return [short.format(moment), text, true, on || (item === near && 'near')];
        }),
      ]);
    } else {
      const late = hour >= 12;
      const seconds = every % 1 || second || marked[2] ? ':' + two(second) : '';
      const name = (h) => (halves ? digits.format(h % 12 || 12) : digits.format(h));
      const on = (same) => (same ? chosen || 'near' : false);
      units.push([
        'hour',
        named('hour'),
        range(halves ? 12 : 24)
          .map((index) => index + (halves && late ? 12 : 0))
          .map((h) => [
            name(h),
            two(h) + ':' + two(min) + seconds,
            within(at(h, 0), at(h, 59, 59)),
            on(h === marked[0]),
          ]),
      ]);
      units.push([
        'minute',
        named('minute'),
        range(60)
          .filter((m) => every % 1 || onStep(at(hour, m)) || (chosen && m === marked[1]))
          .map((m) => [
            digits.format(m),
            two(hour) + ':' + two(m) + seconds,
            within(at(hour, m), at(hour, m, 59)),
            on(m === marked[1]),
          ]),
      ]);
      if (seconds)
        units.push([
          'second',
          named('second'),
          range(60)
            .filter((s) => onStep(at(hour, min, s)) || (chosen && s === marked[2]))
            .map((s) => [
              digits.format(s),
              two(hour) + ':' + two(min) + ':' + two(s),
              within(at(hour, min, s)),
              on(s === marked[2]),
            ]),
        ]);
      if (halves) {
        const half = (h) =>
          clock({ hour: 'numeric', hourCycle: 'h12' })
            .formatToParts(at(h, 0))
            .find(({ type }) => type === 'dayPeriod').value;
        units.push([
          'half',
          names.of('dayPeriod'),
          [0, 12].map((h) => [
            half(h),
            two((hour % 12) + h) + ':' + two(min) + seconds,
            within(at(h, 0), at(h + 11, 59, 59)),
            on(marked[0] >= 12 === h > 0),
          ]),
        ]);
      }
    }
    if (units.map(([unit]) => unit).join() !== columns.map(({ unit }) => unit).join()) {
      columns = units.map(([unit, label]) => ({ unit, ...column(unit, label) }));
      view.replaceChildren(title, ...columns.map(({ element }) => element));
      view.toggleAttribute('data-single', columns.length === 1);
      view.style.setProperty('--ui-time-columns', columns.length);
    }
    units.forEach(([, , cells], index) => columns[index].draw(cells));
    title.textContent = chosen ? short.format(at(marked[0], marked[1])) : anyTime;
  }
  const current = (list) => list.querySelector('[tabindex="0"]');
  /** The stylesheet leaves room before the first cell and after the last, so any one can get here. */
  function center(list) {
    const cell = current(list);
    if (!cell) return;
    list.scrollTop = cell.offsetTop - (list.clientHeight - cell.offsetHeight) / 2;
    list.scrollLeft = cell.offsetLeft - (list.clientWidth - cell.offsetWidth) / 2;
  }
  function reveal() {
    seen = parts().time;
    for (const { list } of columns) center(list);
  }
  /** Go along with what is typed. What the pointer picks stays under the pointer. */
  function follow() {
    const { time } = parts();
    if (time === seen) return;
    if (time && !picking) reveal();
    else seen = time;
  }
  const focus = (index) => {
    const { list } = columns[index];
    const cell = current(list);
    cell?.focus({ preventScroll: true });
    center(list);
  };

  view.addEventListener('click', (event) => {
    const cell = event.target.closest('button');
    if (!cell) return;
    const index = columns.findIndex(({ list }) => list.contains(cell));
    picking = true;
    updateInput(input, settle(cell.dataset.time));
    picking = false;
    // Enter goes on to the next column and finishes after the last one.
    const last = index === columns.length - 1;
    if (byKey(event) && !last) focus(index + 1);
    else if (columns.length === 1 || byKey(event)) onComplete();
  });
  view.addEventListener('keydown', (event) => {
    const cell = event.target;
    const index = columns.findIndex(({ list }) => list.contains(cell));
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    // On a narrow screen the columns lie on their side.
    const flat = columns[index].list.scrollWidth > columns[index].list.clientWidth;
    const [back, on, up, down] = flat
      ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
      : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    const cells = Array.from(columns[index].list.querySelectorAll('button:enabled'));
    const place = cells.indexOf(cell);
    if (event.key === back || event.key === on) {
      const other = index + (event.key === on ? 1 : -1);
      if (!columns[other]) return;
      event.preventDefault();
      focus(other);
      return;
    }
    const target = {
      [up]: cells.at(place - 1),
      [down]: cells[(place + 1) % cells.length],
      Home: cells[0],
      End: cells.at(-1),
    }[event.key];
    if (!target) return;
    event.preventDefault();
    cell.tabIndex = -1;
    target.tabIndex = 0;
    focus(index);
  });
  return { draw, reveal, follow, focus, settle, soon, parts };
}

function bindField(root, input, inputs) {
  const doc = root.ownerDocument;
  const dated = input.type !== 'time';
  const fields = root.querySelector('[data-part="fields"]');
  const field = input.parentElement;
  const label = input.labels[0]?.textContent.trim();
  const kind = dated ? 'date and time' : 'time';
  const picker = bindPicker(root, {
    inputs: [input],
    home: field.parentElement === fields ? field : root,
    // Two fields have two buttons, which need names of their own.
    name:
      wordOf(root, 'chooseLabel', 'Choose ' + kind) +
      (inputs.length > 1 && label ? ', ' + label : ''),
    icon: dated ? 'calendar' : 'clock',
    reference: input,
    refresh,
    focus() {
      // Inside a narrow column of a wide window, a panel in the flow has less room.
      if (dated && view.offsetTop >= month.offsetTop + month.offsetHeight)
        panel.toggleAttribute('data-stacked', true);
      times.reveal();
      if (dated) month.querySelector('button[tabindex="0"]')?.focus({ preventScroll: true });
      else times.focus(0);
    },
  });
  const { panel, flyout } = picker;
  const body = doc.createElement('div');
  body.dataset.part = 'picker-body';
  const view = doc.createElement('div');
  view.dataset.part = 'time';
  const times = timeView(root, input, view, () => flyout.close('pick'));
  const month = dated && doc.createElement('div');
  let stop = () => {};
  if (dated) {
    month.dataset.part = 'month';
    body.append(month);
    stop = enhanceCalendar(root, {
      inputs,
      control: input,
      view: month,
      store: (date) => updateInput(input, times.settle(times.parts().time || times.soon(), date)),
      // The keys go on to the time. The pointer is free to.
      onPick({ event }) {
        if (byKey(event)) times.focus(0);
      },
    });
  }
  body.append(view);
  const { bar, clear, done } = pickerFooter(root, {
    onClear() {
      updateInput(input, '');
      flyout.close('pick');
    },
    onDone: () => flyout.close('pick'),
  });
  panel.append(body, bar);
  const narrow = doc.defaultView.matchMedia(
    '(max-width: 29.99rem), (max-width: 33.99rem) and (pointer: coarse)',
  );
  /** Whether the hours and minutes lie down under the month. */
  const stack = () => panel.toggleAttribute('data-stacked', narrow.matches);
  picker.listen(narrow, 'change', stack);
  function refresh() {
    if (!flyout.isOpen) stack();
    times.draw();
    if (flyout.isOpen) times.follow();
    clear.hidden = input.required || !input.value;
    // One list closes by itself.
    done.hidden = !dated && view.hasAttribute('data-single');
    bar.hidden = clear.hidden && done.hidden;
  }
  return () => {
    stop();
    picker.dispose();
  };
}

/** Panels for time and datetime fields. Each field has its own. */
export function enhanceTimePicker(root) {
  const inputs = Array.from(
    root.querySelectorAll('input[type="time"], input[type="datetime-local"]'),
  );
  const stops = inputs.map((input) => bindField(root, input, inputs));
  // The rule that a range ends after it starts, and the shortcuts.
  stops.push(enhanceRange(root));
  return () => {
    for (const stop of stops) stop();
  };
}
