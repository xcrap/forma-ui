import type { Unit, Cell } from './columns.js';
import { localeOf } from '../locale.js';
import { word } from '../words.js';
import { bindCalendar } from './calendar.js';
import { bindColumns, byKey, fieldNames } from './columns.js';
import { faceOf } from './date-faces.js';
import { bindTexts } from './date-text.js';
import { isIso } from './day-text.js';
import { bindPicker, emptyDate, holdsDate, pickerFooter } from './picker.js';
import { civilToday, enhanceRange, updateDate } from './dates-shared.js';

const DAY = 86_400;
const mod = (value: number, size: number) => ((value % size) + size) % size;
/** A moment in seconds as "09:30", or "09:30:15" where it has seconds. */
const clock = (moment: number) =>
  new Date(moment * 1000).toISOString().slice(11, moment % 60 ? 19 : 16);

/**
 * Whether the field itself shows AM and PM. That follows the browser's language or the system's
 * settings, which a script cannot ask for, so measure an empty copy of the field.
 */
function showsHalves(input: HTMLInputElement) {
  const doc = input.ownerDocument;
  const field = doc.createElement('input');
  field.type = 'time';
  field.dataset.fui = 'input';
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
 * AM/PM join when the field has them. Moments are seconds, counted the way the browser does it.
 */
function timeView(
  root: HTMLElement,
  input: HTMLInputElement,
  view: HTMLElement,
  onComplete: () => void,
) {
  const dated = input.type !== 'time';
  const locale = localeOf(input);
  const named = fieldNames(locale);
  const anyTime = word(root, 'timeLabel');
  const { hourCycle } = root.dataset;
  let halves = hourCycle ? hourCycle === '12' : isIso(root) ? false : undefined;
  // The time that the columns were last moved to, and whether a press in them is changing it.
  let seen: string | undefined;
  let picking = false;
  // Stands beside the name of the month and says the time as the field does.
  const title = view.ownerDocument.createElement('strong');
  title.dataset.part = 'time-title';

  const read = (value: string) => Date.parse((dated ? value : '1970-01-01T' + value) + 'Z') / 1000;
  const step = () => Number(input.step) || 60;
  /** To a moment that the field can step to. The browser counts from here as well. */
  function onStep(moment: number, round: (value: number) => number) {
    const base = read(input.min || input.defaultValue) || 0;
    return round((moment - base) / step()) * step() + base;
  }
  /** The first and the last moment. A night shift ends on the next day. */
  function limits() {
    const [low, high] = [read(input.min), read(input.max)];
    if (dated) return [low || -Infinity, high || Infinity];
    // A field that only has a time to start from still ends with its day.
    const end = Number.isNaN(high) ? DAY - 1 : high;
    return [low || 0, end < low ? end + DAY : end];
  }
  /** The moment between `from` and `to` that the field takes and that is closest to this one. */
  function settle(moment: number, from = -Infinity, to = Infinity): number | undefined {
    const [low, high] = limits();
    if (!dated && high >= DAY && to < low) return settle(moment + DAY, from + DAY, to + DAY);
    const first = onStep(Math.max(from, low), Math.ceil);
    const last = onStep(Math.min(to, high), Math.floor);
    return first <= last ? Math.min(Math.max(onStep(moment, Math.round), first), last) : undefined;
  }
  /** What is chosen, or what an empty field starts from: the next full hour. */
  function start() {
    const chosen = read(input.value);
    if (chosen === chosen) return chosen;
    const hour = Math.min(new Date().getHours() + 1, 23);
    return read((dated ? civilToday() + 'T' : '') + String(hour).padStart(2, '0') + ':00');
  }
  const write = (time: string, day?: string) => updateDate(input, (dated ? day + 'T' : '') + time);
  const dayAt = (moment: number) => new Date(moment * 1000).toISOString().slice(0, 10);

  const short = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  const digits = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });

  const columns = bindColumns(view, {
    lead: [title],
    onPick(cell, index, event) {
      picking = true;
      write(cell.dataset.time!, cell.dataset.day);
      picking = false;
      // Enter goes on to the next column and finishes after the last one.
      const last = index === columns.count - 1;
      if (byKey(event) && !last) columns.focus(index + 1);
      else if (columns.count === 1 || byKey(event)) onComplete();
    },
  });

  function draw() {
    halves ??= showsHalves(input);
    const chosen = Boolean(input.value);
    // What is marked, and what the other columns go with. A time that is out of bounds is marked
    // all the same, but a minute beside it has to give one that the field takes.
    const marked = start();
    const [low, high] = limits();
    // The hours of a night shift after midnight are on the next day.
    const later = !dated && marked < low && marked + DAY <= high ? marked + DAY : marked;
    const closest = settle(later) ?? later;
    const now = dated ? closest : mod(closest, DAY);
    const face = short({
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: halves ? 'h12' : 'h23',
    });
    const midnight = now - mod(now, DAY);
    const day = dated ? dayAt(now) : '';
    const units: Unit[] = [];
    // Long steps leave few enough times to read down one list, and one press picks one.
    const times = [];
    if (step() >= 900 || (step() >= 60 && !dated && input.min && input.max)) {
      const last = Math.min(high, midnight + (dated ? 1 : 2) * DAY - 1);
      for (let at = onStep(Math.max(low, midnight), Math.ceil); at <= last; at += step()) {
        times.push(at);
        if (times.length > 96) break;
      }
    }
    if (times.length && times.length <= 96) {
      const near = times.reduce((best, at) =>
        Math.abs(at - closest) < Math.abs(best - closest) ? at : best,
      );
      units.push({
        name: 'time',
        label: anyTime,
        cells: times.map((at) => [
          face.format(at * 1000),
          clock(at),
          true,
          (chosen && clock(at) === clock(marked)) || (at === near && 'near'),
        ]),
      });
    } else {
      /** A column of `count` cells that are `size` seconds apart. */
      const unit = (name: string, size: number, count: number, text: (at: number) => string) => {
        const from = now - mod(now, size * count);
        const cells: Cell[] = [];
        for (let index = 0; index < count; index++) {
          const at = from + index * size;
          const on = Math.floor(mod(marked, size * count) / size) === index;
          // Minutes between two steps are left out, unless one of them is what the field holds.
          if (onStep(at, Math.ceil) >= at + size && !(on && chosen)) continue;
          const moment = settle(at + mod(now, size), at, at + size - 1);
          cells.push([
            text(at),
            moment === undefined ? '' : clock(moment),
            moment !== undefined,
            on && (chosen || 'near'),
          ]);
        }
        units.push({ name, label: name === 'half' ? named('dayPeriod') : named(name), cells });
      };
      const count = (size: number, wrap: number) => (at: number) =>
        digits.format(Math.floor(mod(at, size * wrap) / size));
      unit('hour', 3600, halves ? 12 : 24, (at) =>
        halves ? digits.format(Math.floor(mod(at, DAY / 2) / 3600) || 12) : count(3600, 24)(at),
      );
      unit('minute', 60, 60, count(60, 60));
      if (step() % 60 || now % 60 || marked % 60) unit('second', 1, 60, count(1, 60));
      if (halves)
        unit(
          'half',
          DAY / 2,
          2,
          (at) =>
            short({ hour: 'numeric', hourCycle: 'h12' })
              .formatToParts(at * 1000)
              .find(({ type }) => type === 'dayPeriod')!.value,
        );
    }
    columns.draw(units);
    for (const cell of view.querySelectorAll('button')) cell.dataset.day = day;
    title.textContent = chosen ? face.format(marked * 1000) : anyTime;
  }

  function reveal() {
    seen = input.value.split('T').pop();
    columns.reveal();
  }
  return {
    draw,
    reveal,
    focus: columns.focus,
    /** Go along with what is typed. What the pointer picks stays under the pointer. */
    follow() {
      const time = input.value.split('T').pop();
      if (time === seen) return;
      if (time && !picking) reveal();
      else seen = time;
    },
    /** Whether a day has a time that the field takes. */
    has(day: string) {
      const from = read(day + 'T00:00');
      return settle(from, from, from + DAY - 1) !== undefined;
    },
    /** Keep the time, or take the closest one that this day has. */
    choose(day: string) {
      const wanted = read(day + 'T' + clock(start()));
      const from = read(day + 'T00:00');
      const moment = settle(wanted, from, from + DAY - 1) ?? wanted;
      write(clock(moment), day);
    },
  };
}

function bindField(root: HTMLElement, input: HTMLInputElement, inputs: HTMLInputElement[]) {
  const doc = root.ownerDocument;
  const dated = input.type !== 'time';
  const label = input.labels![0]?.textContent.trim();
  const picker = bindPicker(root, {
    inputs: [input],
    field: input,
    // Two fields have two buttons, which need names of their own.
    name: word(root, 'chooseLabel') + (inputs.length > 1 && label ? ', ' + label : ''),
    icon: dated ? 'calendar' : 'clock',
    reference: faceOf(input),
    refresh,
    focus() {
      // Inside a narrow column of a wide window, a panel in the flow has less room.
      if (dated && view.offsetTop >= month.offsetTop + month.offsetHeight)
        panel.toggleAttribute('data-stacked', true);
      times.reveal();
      if (dated) calendar!.focus();
      else times.focus(0);
    },
  });
  const { panel, flyout } = picker;
  const body = doc.createElement('div');
  body.dataset.part = 'picker-body';
  const view = doc.createElement('div');
  view.dataset.part = 'time';
  const times = timeView(root, input, view, () => flyout.close('pick'));
  const month = (dated && doc.createElement('div')) as HTMLDivElement;
  let calendar: ReturnType<typeof bindCalendar> | undefined;
  if (dated) {
    month.dataset.part = 'month';
    body.append(month);
    calendar = bindCalendar(root, {
      inputs,
      control: input,
      view: month,
      store: times.choose,
      fits: times.has,
      // The keys go on to the time. The pointer is free to.
      onPick({ event }) {
        if (byKey(event)) times.focus(0);
      },
    });
  }
  body.append(view);
  const { bar, today, clear, done } = pickerFooter(root, {
    onToday: dated && (() => (times.choose(civilToday()), calendar!.show(civilToday()))),
    onClear() {
      emptyDate(input);
      flyout.close('pick');
    },
    onDone: () => flyout.close('pick'),
  });
  if (calendar) bar.prepend(calendar.status);
  panel.append(body, bar);
  const narrow = doc.defaultView!.matchMedia(
    '(max-width: 29.99rem), (max-width: 33.99rem) and (pointer: coarse)',
  );
  /** Whether the hours and minutes lie down under the month. */
  const stack = () => panel.toggleAttribute('data-stacked', narrow.matches);
  picker.listen(narrow, 'change', stack);
  function refresh(shown: boolean) {
    if (!shown) return;
    if (!flyout.isOpen) stack();
    times.draw();
    if (flyout.isOpen) times.follow();
    if (today) today.disabled = !calendar!.takes(civilToday());
    clear!.hidden = input.required || !holdsDate(input);
    // One list closes by itself.
    done!.hidden = !dated && view.hasAttribute('data-single');
    bar.hidden = clear!.hidden && done!.hidden;
  }
  picker.sync();
  return () => {
    calendar?.dispose();
    picker.dispose();
  };
}

/** Panels for time and datetime fields. Each field has its own. */
export function enhanceTimePicker(root: HTMLElement) {
  const inputs = Array.from(
    root.querySelectorAll<HTMLInputElement>('input[type="time"], input[type="datetime-local"]'),
  );
  const stopTexts = bindTexts(root);
  const stops = inputs.map((input) => bindField(root, input, inputs));
  // The rule that a range ends after it starts, and the shortcuts.
  stops.push(enhanceRange(root), stopTexts);
  return () => {
    for (const stop of stops) stop();
  };
}
