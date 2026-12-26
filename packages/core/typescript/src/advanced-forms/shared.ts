import type { Listen } from '../events.js';
import { atRest } from '../at-rest.js';
import { enhanceAvatarPicture } from '../avatar.js';
import { composing } from '../composing.js';
import { localeOf } from '../locale.js';
import { around, followKeys, openLayers } from '../overlay-state.js';
import { part } from '../part.js';
import { judgeTogether } from '../validation.js';
import { word } from '../words.js';
import { formScope } from '../form-scope.js';
import { faceOf, nativeFields, textOf } from './date-faces.js';
import { passButton } from './firefox-button.js';

interface RowInfo {
  icon?: string;
  flag?: string;
  image?: string;
  description?: string;
}
interface Group {
  key: string | Element;
  name: string;
}
interface DayNote {
  short?: string;
  tone?: string;
  date?: string;
  until?: string;
  weekday?: string;
  blocked: boolean;
  text: string;
  price?: string;
}

export { formScope, part };
export { wordOf } from '../words.js';

/**
 * Mark the date and time fields that hold nothing. Their letters stand in for a value, and look
 * like it. A date without a limit gets the last one of four figures, or Chrome waits for years of
 * six figures and keeps room for them.
 */
export function markEmpty(inputs: HTMLInputElement[]) {
  for (const input of inputs) {
    input.toggleAttribute('data-empty', !input.value && !input.validity.badInput);
    if (!input.max && input.type !== 'time')
      input.max = '9999-12-31' + (input.type === 'date' ? '' : 'T23:59');
  }
}
export function unmarkEmpty(inputs: HTMLInputElement[]) {
  for (const input of inputs) {
    input.removeAttribute('data-empty');
    if (input.max.startsWith('9999-')) input.removeAttribute('max');
  }
}

/**
 * Let Escape close a panel in `root` and nothing behind it, until `signal` ends. The document hears
 * the key before a dialog or a popover does.
 */
export function closeOnEscape(root: HTMLElement, close: () => void, signal: AbortSignal) {
  const doc = root.ownerDocument;
  // What is open now, or around the panel, is behind it.
  const behind = [...openLayers(doc), ...around(root)];
  const isMine = followKeys(root, signal);
  doc.addEventListener(
    'keydown',
    (event) => {
      // An input method closes its own list with it.
      if (event.key !== 'Escape' || event.defaultPrevented || composing(event)) return;
      if (!isMine(event)) return;
      if (openLayers(doc).some((layer) => !behind.includes(layer))) return;
      event.preventDefault();
      close();
    },
    { capture: true, signal },
  );
}

/** A glyph from the shared icon set, for controls that these behaviors create. */
export function glyph(doc: Document, name: string) {
  const icon = doc.createElement('span');
  icon.dataset.fui = 'icon';
  icon.dataset.icon = name;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

/**
 * What stands before the name of an option: a small round picture, a flag or an icon. The name says
 * it all, so none of them is read out. Under a picture, and where it is missing, is the first letter.
 * The styles write the letters, so they are not part of the text of a button or a row.
 */
export function symbolOf(doc: Document, { icon, flag, image }: RowInfo, name = '') {
  const pictured = image !== undefined;
  if (!pictured && !flag && !icon) return undefined;
  const symbol = pictured || flag ? doc.createElement('span') : glyph(doc, icon!);
  if (pictured) {
    symbol.dataset.fui = 'avatar';
    symbol.dataset.letter = (Array.from(name.trim())[0] ?? '').toLocaleUpperCase();
    if (image) {
      const picture = part(doc, 'img', 'picture');
      picture.alt = '';
      // One that the browser has already is there at once, also when the list is drawn again.
      picture.decoding = 'sync';
      enhanceAvatarPicture(picture);
      picture.src = image;
      symbol.append(picture);
    }
  } else if (flag) {
    symbol.dataset.fui = 'flag';
    symbol.dataset.country = flag;
    symbol.dataset.size = 'sm';
  }
  symbol.dataset.part = 'symbol';
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

/** An empty row to copy, by document. A copy is made faster than a row from its parts. */
const blanks = new WeakMap<Document, HTMLDivElement>();
function blankIn(doc: Document) {
  const row = part(doc, 'div', 'option');
  for (const name of ['id', 'data-index'] as const) row.setAttribute(name, '');
  row.setAttribute('role', 'option');
  row.append(part(doc, 'span', 'option-text'));
  blanks.set(doc, row);
  return row;
}

/**
 * A row for an option, with its symbol and the line under its name. The name itself goes first in
 * the text, and the caller puts it there.
 */
export function rowOf(
  doc: Document,
  id: string,
  index: number,
  selected: boolean,
  details: RowInfo = {},
  name?: string,
) {
  const row = (blanks.get(doc) ?? blankIn(doc)).cloneNode(true) as HTMLDivElement;
  row.id = id + '-' + index;
  row.setAttribute('data-index', String(index));
  row.setAttribute('aria-selected', String(selected));
  const symbol = symbolOf(doc, details, name);
  if (symbol) row.prepend(symbol);
  const { description } = details;
  if (description) (row.lastChild as Element).append(part(doc, 'small', 'hint', description));
  return row;
}

/** Fill a list with its rows. Neighbors with the same `key` stand under the name they share. */
export function fillList(
  list: HTMLElement,
  rows: HTMLElement[],
  groupOf: (index: number) => Group | undefined | null | false | '',
) {
  // In one piece, so whoever watches the page hears of one change and not of one for each row.
  const all = list.ownerDocument.createDocumentFragment();
  let last;
  let box: DocumentFragment | HTMLDivElement = all;
  for (const [index, row] of rows.entries()) {
    const { key, name } = (groupOf(index) ?? {}) as Partial<Group>;
    if (key !== last) {
      last = key;
      box = all;
      if (key) {
        box = part(list.ownerDocument, 'div', 'group');
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', name!);
        const title = part(list.ownerDocument, 'span', 'group-label', name);
        title.setAttribute('aria-hidden', 'true');
        box.append(title);
        all.append(box);
      }
    }
    box.append(row);
  }
  list.replaceChildren(all);
}

/**
 * Let the pointer move the highlight that the arrow keys also move, so only one row has it.
 * Rows that scroll under a resting pointer do not count, and neither does a scrolling finger.
 */
export function followPointer(
  list: HTMLElement,
  highlight: (value: number) => void,
  options: AddEventListenerOptions,
) {
  list.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || atRest(event)) return;
      const row = (event.target as HTMLElement).closest<HTMLElement>(
        '[role="option"]:not([aria-disabled="true"])',
      );
      if (row) highlight(Number(row.dataset.index));
    },
    options,
  );
}

/** Whether the first pointer is a finger, which can neither hover nor type into a date. */
export const byFinger = (element: Element) =>
  element.ownerDocument.defaultView!.matchMedia('(pointer: coarse)').matches;

/**
 * Keep the browser's popup of a date or time field shut, whichever way it is asked for, and call
 * `open` instead. The icon that also opens it is hidden by the stylesheet. A text in front of the
 * field takes a press and a space for itself.
 */
export function replacePopup(
  input: HTMLInputElement,
  listen: Listen,
  open: (event: Event) => void,
) {
  if (textOf(input)) {
    listen(faceOf(input), 'keydown', (event) => {
      if (!(event.altKey ? event.key === 'ArrowDown' : event.key === 'F4')) return;
      event.preventDefault();
      open(event);
    });
    return;
  }
  passButton(input, listen);
  // Safari opens it for any click in the field. A finger has no other use for the field, and on
  // iOS the press has to be stopped as well, or the focus brings up the wheels.
  listen(input, 'mousedown', (event) => {
    if (byFinger(input)) event.preventDefault();
  });
  listen(input, 'click', (event) => {
    event.preventDefault();
    if (byFinger(input)) open(event);
  });
  listen(input, 'keydown', (event) => {
    const { key, altKey, ctrlKey, metaKey } = event;
    if (altKey ? key !== 'ArrowDown' : key !== 'F4' && (key !== ' ' || ctrlKey || metaKey)) return;
    event.preventDefault();
    open(event);
  });
}

/** Bring the row that the keys reached into view, clear of the fade at the edge of the list. */
export function scrollToRow(list: HTMLElement, row: HTMLElement) {
  const edge = 24;
  const top = row.offsetTop - edge;
  const bottom = row.offsetTop + row.offsetHeight + edge;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export function emitChange(input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** With the built-in setter, so framework change tracking sees this as user input. */
export function writeInput(input: HTMLInputElement, value: string) {
  const { set } = Object.getOwnPropertyDescriptor(
    input.ownerDocument.defaultView!.HTMLInputElement.prototype,
    'value',
  )!;
  set!.call(input, value);
}

export function updateInput(input: HTMLInputElement, value: string) {
  if (input.value === value) return;
  writeInput(input, value);
  emitChange(input);
}

export const dateLocked = (input: HTMLInputElement) => input.matches(':disabled') || input.readOnly;

/** A listener on the first change of a range can lock the other field before its turn. */
export function updateDate(input: HTMLInputElement, value: string) {
  if (!dateLocked(input)) updateInput(input, value);
}

// The keys of a calendar are civil dates, independent of time zones and of daylight saving time.
export const iso = (date: Date) => date.toISOString().slice(0, 10);
export const parseDay = (value: string) => new Date(value + 'T12:00:00Z');

/** Whether a date field takes a day, when its `step` lets it have only every seventh, for example. */
export function onStep({ type, step, min, defaultValue }: HTMLInputElement, day: string) {
  const size = type === 'date' ? Math.round(Number(step)) : 1;
  // The browser counts from here as well.
  const from = dayOf(min) || dayOf(defaultValue) || '1970-01-01';
  return !(size > 1) || ((+parseDay(day) - +parseDay(from)) / 864e5) % size === 0;
}

/** The day in the value of a field. A year that is still being typed can have too many digits. */
export const dayOf = (value: string | undefined) => /^\d{4}-\d\d-\d\d/.exec(value!)?.[0] ?? '';

/** Today where the reader is, or a day that many months and days away, as YYYY-MM-DD. */
export function civilToday(months = 0, days = 0, date: number | undefined = undefined) {
  const now = new Date();
  return iso(
    new Date(Date.UTC(now.getFullYear(), now.getMonth() + months, (date ?? now.getDate()) + days)),
  );
}

/**
 * What the page says about some days, read from its list: a price, a mark, or why a day cannot be
 * chosen. An item is about a date, about all days until another one, or about days of the week.
 */
export const dayNotes = (root: HTMLElement): DayNote[] =>
  Array.from(root.querySelectorAll<HTMLLIElement>('[data-part="day-notes"] > li'), (item) => ({
    ...item.dataset,
    blocked: item.hasAttribute('data-disabled'),
    text: item.textContent.trim(),
  }));

/** The note on one day. One that blocks it goes before the others. */
export function noteOn(notes: DayNote[], day: string) {
  const about = notes.filter(({ date, until = date, weekday }) =>
    weekday
      ? weekday.split(' ').includes(String(parseDay(day).getUTCDay()))
      : date! <= day && day <= until!,
  );
  return about.find(({ blocked }) => blocked) ?? about[0];
}

const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** The day that starts the week: a name, or "auto" for the one of the language. Else Monday. */
export function firstDayOf(root: HTMLElement) {
  const { weekStart } = root.dataset;
  if (weekStart === 'auto') {
    const { locale } = new Intl.DateTimeFormat(localeOf(root)).resolvedOptions();
    const about = new Intl.Locale(locale) as Intl.Locale & { weekInfo?: { firstDay: number } };
    return ((about.getWeekInfo?.() ?? about.weekInfo)?.firstDay ?? 1) % 7;
  }
  return Math.max(0, WEEK.indexOf(weekStart ?? 'monday'));
}

/** The first and the last day of a word that counts from today. Only one for "today+7". */
function spanOf(root: HTMLElement, name: string) {
  const day = civilToday();
  const month = new Date().getMonth();
  const find = (shape: RegExp) => shape.exec(name)?.slice(1) ?? [];
  const [away] = find(/^today([+-]\d+)$/);
  if (away) return [civilToday(0, Number(away))];
  // Today is one of the last seven days, and one of the next.
  const [side, count] = find(/^(last|next)-(\d+)$/);
  if (count)
    return side === 'last' ? [civilToday(0, 1 - +count), day] : [day, civilToday(0, +count - 1)];
  const [months] = find(/^last-(\d+)-months$/);
  if (months) {
    // From the day after this one, that many months ago. A short month ends before the 31st.
    const [same] = [civilToday(-months), civilToday(1 - +months, 0, 0)].sort();
    return [iso(new Date(+parseDay(same) + 864e5)), day];
  }
  const [turn, unit] = find(/^(last|this|next)-(week|month|quarter|year)$/);
  if (unit) {
    const by = ['last', 'this', 'next'].indexOf(turn) - 1;
    if (unit === 'week') {
      const from = 7 * by - ((parseDay(day).getUTCDay() - firstDayOf(root) + 7) % 7);
      return [civilToday(0, from), civilToday(0, from + 6)];
    }
    const size = { month: 1, quarter: 3, year: 12 }[unit]!;
    const from = size * by - (month % size);
    return [civilToday(from, 0, 1), civilToday(from + size, 0, 0)];
  }
  const yesterday = civilToday(0, -1);
  return {
    today: [day, day],
    yesterday: [yesterday, yesterday],
    'year-to-date': [civilToday(-month, 0, 1), day],
  }[name];
}

/** The first and the last day of a preset. Each end is a date, or a word that counts from today. */
export function daysOf(root: HTMLElement, { preset, end }: { preset?: string; end?: string }) {
  const [from = preset, to = ''] = spanOf(root, preset!) ?? [];
  return [from!, end ? (spanOf(root, end)?.at(-1) ?? end) : to];
}

/**
 * What stands in the way of a range: a day between its ends that cannot be chosen. Of a stay, with
 * `data-range="nights"`, the last day is free again, because its night is not part of it.
 */
export function obstacle(root: HTMLElement, notes: DayNote[], from: string, to: string) {
  const after = (day: string, count: number) => iso(new Date(+parseDay(day) + count * 864e5));
  const last = root.dataset.range === 'nights' ? after(to, -1) : to;
  let first;
  for (const note of notes) {
    const { blocked, date, until = date, weekday } = note;
    if (!blocked) continue;
    // Only its first day in the range counts. A year that is being typed starts as 0002, and from
    // there to now are far too many days to look at each of them.
    const day = weekday
      ? Array.from({ length: 7 }, (_, count) => after(from, count)).find((one) =>
          noteOn([note], one),
        )
      : date! > from
        ? date
        : from;
    if (day! <= last && (weekday || day! <= until!) && !(first?.day! <= day!))
      first = { day: day!, note };
  }
  return first?.note;
}

/** The rule about the length of a range in words, or nothing where the page has none. */
export function lengthRule(root: HTMLElement) {
  const { minDays, maxDays, range } = root.dataset;
  const nights = range === 'nights';
  const say = (count: number) => word(root, nights ? 'nightsLabel' : 'daysLabel', { count });
  const max = Number(maxDays);
  // There is no range without a day, but there is one without a night.
  const min = Number(minDays) > (nights ? 0 : 1) && Number(minDays);
  if (min && min === max) return word(root, 'rangeExactLabel', { length: say(min) });
  if (min && max) return word(root, 'rangeLimitsLabel', { min, max: say(max) });
  if (min) return word(root, 'rangeMinLabel', { min: say(min) });
  return max ? word(root, 'rangeMaxLabel', { max: say(max) }) : '';
}
/** Whether a range is as long as that rule wants it: in nights, or in days with both of its ends. */
export function fitsRule(root: HTMLElement, from: string, to: string) {
  const { minDays, maxDays, range } = root.dataset;
  const count = (+parseDay(to) - +parseDay(from)) / 864e5 + (range === 'nights' ? 0 : 1);
  return count >= (Number(minDays) || 0) && count <= (Number(maxDays) || Infinity);
}

const shapes: Record<string, RegExp> = {
  date: /^\d{4,}-\d\d-\d\d$/,
  'datetime-local': /^\d{4,}-\d\d-\d\dT\d\d:\d\d/,
  time: /^\d\d:\d\d/,
};
/** Whether a preset says only a day, for a field that has a time as well. */
const dayOnly = ({ type }: HTMLInputElement, preset: string) =>
  type === 'datetime-local' && shapes.date.test(preset);
/**
 * What a preset puts into a field, or undefined if the field cannot hold it. With only a day the
 * time stays. An empty field starts with the day, and as the end of a range it ends with it.
 */
function valueFor(input: HTMLInputElement, preset: string, ends: number) {
  if (!dayOnly(input, preset))
    return !preset || shapes[input.type]?.test(preset) ? preset : undefined;
  const time = input.value.split('T')[1] ?? (ends ? '23:59' : '00:00');
  const copy = input.cloneNode() as HTMLInputElement;
  copy.value = preset + 'T' + time;
  if (copy.validity.stepMismatch) copy[ends ? 'stepDown' : 'stepUp']();
  for (const [limit, broken] of [
    [input.min, 'rangeUnderflow'],
    [input.max, 'rangeOverflow'],
  ] as const)
    if (copy.validity[broken] && dayOf(limit) === preset) return limit;
  return copy.value;
}

/** The rules of date and time fields, of one or of a range, and the shortcuts beside them. */
export function enhanceRange(root: HTMLElement) {
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>(nativeFields)).slice(0, 2);
  const [start, end] = inputs;
  if (!start) return () => {};
  const presets = root.querySelector<HTMLElement>('[data-part="presets"]');
  // Leaves the message of an application alone, unless there is something to say.
  const said = new Set<HTMLInputElement>();
  function say(input: HTMLInputElement, message: string) {
    if (!message && !said.has(input)) return;
    input.setCustomValidity(message);
    if (message) said.add(input);
    else said.delete(input);
  }
  function validate() {
    const notes = dayNotes(root);
    // A shift can end on the next day, where the page allows it.
    const overnight = root.dataset.range === 'overnight' && start.type === 'time';
    for (const input of inputs) {
      const day = dayOf(input.value);
      const stay = root.dataset.range === 'nights' && input === end;
      const reversed = input === end && !overnight && end.valueAsNumber < start.valueAsNumber;
      const whole = input === end && start.value && day && !reversed;
      const length = whole && !fitsRule(root, dayOf(start.value), day) && lengthRule(root);
      const note = whole
        ? !length && obstacle(root, notes, dayOf(start.value), day)
        : day && !stay && noteOn(notes, day);
      say(
        input,
        textOf(input)?.trouble(input) ||
          (reversed
            ? word(root, 'errorRange')
            : length
              ? length
              : note && note.blocked
                ? note.text || word(root, 'blockedLabel')
                : ''),
      );
    }
    const off = inputs.some(dateLocked);
    for (const button of root.querySelectorAll<HTMLButtonElement>('button[data-preset]')) {
      const wanted = daysOf(root, button.dataset);
      const [from, to] = wanted.map(dayOf);
      const on = inputs.every(
        (input, index) =>
          (dayOnly(input, wanted[index]) ? dayOf(input.value) : input.value) === wanted[index],
      );
      button.setAttribute('aria-pressed', String(on));
      button.disabled =
        off ||
        inputs.some((input, index) => valueFor(input, wanted[index], index) === undefined) ||
        Boolean(end && from && to >= from && !fitsRule(root, from, to));
    }
  }
  const scope = formScope(root, start, validate, inputs);
  root.addEventListener('input', validate, scope.options);
  root.addEventListener('change', validate, scope.options);
  root.addEventListener(
    'click',
    (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        'button[data-preset]',
      );
      if (!button || button.disabled || inputs.some(dateLocked)) return;
      const wanted = daysOf(root, button.dataset);
      const values = inputs.map((input, index) => valueFor(input, wanted[index], index));
      values.forEach((value, index) => updateDate(inputs[index], value!));
    },
    scope.options,
  );
  if (end) judgeTogether(root, inputs, scope.options.signal);
  if (presets) presets.dataset.enhanced = '';
  validate();
  return () => {
    for (const input of said) input.setCustomValidity('');
    if (presets) delete presets.dataset.enhanced;
    scope.dispose();
  };
}

/**
 * Whether focus moved to something else on the page. A press on plain text gives it to the nearest
 * focusable parent, such as `<main tabindex="-1">`, and in Safari so does a press on a button or
 * checkbox. That is still a press in here, so it does not count.
 */
export const focusLeft = (root: Element, { relatedTarget: next }: FocusEvent) =>
  Boolean(next) && !root.contains(next as Node) && !(next as Node).contains(root);
