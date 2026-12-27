import type { Listen } from '../events.js';
/*
  A text field in front of native date and time fields. Those keep the value, the rules and the name
  in the form, and are out of sight. This one shows the value and reads what is typed: with the year
  first (`data-format="iso"`), or a day or a range as people write it (`data-typed`).
*/
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { formScope } from '../form-scope.js';
import { focusedIn } from '../focus.js';
import { localeOf } from '../locale.js';
import { dateWrites, onWrite } from '../on-write.js';
import { clearProblem, readFor, saidFor } from '../validation.js';
import { speak } from '../voice.js';
import { word } from '../words.js';
import { nativeFields, putInFront } from './date-faces.js';
import { daysText, exampleOf, hasSeconds, isIso, isoText, lettersOf, sizeOf } from './day-text.js';
import { readDate, spaceOut } from './read-date.js';
import { readDays } from './read-days.js';
import { civilToday, dateLocked } from './dates-shared.js';
import { writeInput } from './shared.js';

let count = 0;
const idOf = (element: Element) => (element.id ||= 'fui-date-label-' + ++count);
function set(element: HTMLElement, name: string, value: string | number | null | undefined) {
  if (element.getAttribute(name) === value) return;
  if (value === null || value === undefined) element.removeAttribute(name);
  else element.setAttribute(name, String(value));
}

/** The field itself, unless the page has written it, as React does on a server. */
function makeFace(root: HTMLElement, inputs: HTMLInputElement[], _typed: boolean) {
  const doc = root.ownerDocument;
  const [first] = inputs;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, part?: string) => {
    const element = doc.createElement(tag);
    if (part) element.dataset.part = part;
    return element;
  };
  const alone = inputs.length < 2;
  const own = (
    alone
      ? first.nextElementSibling?.matches('[data-part="date-text"]') && first.nextElementSibling
      : root.querySelector<HTMLElement>('[data-part="typed"] > [data-part="date-text"]')
  ) as HTMLInputElement | null;
  if (own) return { face: own, mine: false, part: own };
  const face = make('input', 'date-text');
  face.type = 'text';
  face.dataset.fui = 'input';
  if (alone) {
    first.after(made(face));
    return { face, mine: true, part: face };
  }
  const box = make('div', 'typed');
  const names = inputs.map(({ labels }) => labels![0]?.textContent.trim());
  const name = root.dataset.label ?? (names.every(Boolean) ? names.join(' – ') : '');
  const hidden = inputs.map((input) => input.getAttribute('aria-label'));
  if (!name && hidden.every(Boolean)) face.setAttribute('aria-label', hidden.join(' – '));
  if (name) {
    const label = make('label');
    face.id = 'fui-typed-' + ++count;
    label.htmlFor = face.id;
    label.textContent = name;
    box.append(label);
  }
  box.append(face);
  (root.querySelector<HTMLElement>('[data-part="fields"]') ?? root).append(made(box));
  return { face, mine: true, part: box };
}

const copied = ['aria-label', 'aria-invalid', 'aria-describedby', 'class', 'style', 'form'];

/** The parts of a date, by the place in the text where each one ends. */
const units = [
  [0, 4, 'FullYear'],
  [5, 7, 'Month'],
  [8, 10, 'Date'],
  [11, 13, 'Hours'],
  [14, 16, 'Minutes'],
  [17, 19, 'Seconds'],
] as const;

/**
 * Puts one text field in front of `inputs`. With `typed` it reads days in words, for one field or
 * for both ends of a range. Otherwise it stands for one field and has the year first.
 */
export function bindText(root: HTMLElement, inputs: HTMLInputElement[], typed: boolean) {
  const [first] = inputs;
  const { type } = first;
  const iso = isIso(root);
  const { face, mine, part } = makeFace(root, inputs, typed);
  // Between other filters its label is out of sight, and stands in the empty field.
  const inToolbar =
    root.closest<HTMLElement>('[data-fui="filter-bar"][data-layout="toolbar"]') &&
    (face.labels![0]?.textContent.trim() || face.getAttribute('aria-label'));
  const say = (name: string, values?: Record<string, string | number>) => word(root, name, values);
  // The values that the text stands for, and those that the page has heard of with `change`.
  let agreed: string | undefined;
  let told: string[];
  let trouble = '';
  // Whether a person has changed the text since, and whether the page is hearing of it now.
  let edited = false;
  let telling = false;
  let waiting = false;
  // Whether the text is being written here, and nobody has to read it.
  let quiet = false;

  const values = () => inputs.map(({ value }) => value);
  const now = () => values().join();
  const seconds = () => hasSeconds(first.step) || /:\d\d:/.test(first.value);

  function understand(text: string) {
    if (!text) return { found: inputs.map(() => '') };
    const {
      days,
      value,
      day,
      text: piece = text,
    }: { days?: string[]; value?: string; day?: number[]; text?: string } = typed
      ? readDays(root, inputs, text)
      : readDate(type, text, seconds());
    const found = typed ? days && inputs.map((_input, at) => days[at]) : value && [value];
    return found ? { found } : { words: wordsFor(piece, day) };
  }
  /** Why a text is no date: in the words of the page, or in ours. */
  function wordsFor(piece: string, day?: number[]) {
    const own = saidFor(first, 'bad');
    if (own) return own;
    const locale = localeOf(root);
    if (day) {
      const [year, month, count] = day;
      const date = new Date(Date.UTC(2000, month - 1, 1));
      date.setUTCFullYear(year);
      const format: Intl.DateTimeFormatOptions = {
        month: 'long',
        year: 'numeric',
        calendar: 'gregory',
        timeZone: 'UTC',
      };
      return say('errorDay', { month: date.toLocaleDateString(locale, format), count });
    }
    const today = civilToday();
    if (!typed) {
      const example = { date: today, time: '17:15' }[type] ?? today + ' 17:15';
      return say('errorFormat', { example });
    }
    const example = iso
      ? daysText(
          inputs.map((_input, at) => civilToday(0, at * 7)),
          locale,
          iso,
        )
      : 0;
    return say('errorTyped', {
      text: piece,
      example: example || exampleOf(inputs.length, locale, false, say),
    });
  }
  /** Values as a text that can be read again. In a few languages the browser writes one that cannot. */
  function write(days: string[]) {
    if (!typed) return isoText(days[0]);
    const text = daysText(days, localeOf(root), iso);
    if (iso || !text) return text;
    const [from, to = from] = days.filter(Boolean).toSorted();
    const read = readDays(root, [first, inputs.at(-1)!], text).days;
    return read?.join() === [from, to].join() ? text : daysText(days, '', true);
  }

  /**
   * Puts in a text as something that a person has typed, so an undo finds what was there before. A
   * value from a script mixes up all that the browser can undo.
   */
  const insert = (text: string) => root.ownerDocument.execCommand('insertText', false, text);
  /** From the values to the text. `live` says that somebody is in the field, and has asked for it. */
  function show(live?: boolean) {
    trouble = '';
    edited = false;
    agreed = now();
    const text = write(values());
    if (live && text && face.value !== text && focusedIn(face) === face) {
      quiet = true;
      face.select();
      insert(text);
      quiet = false;
    }
    if (face.value !== text) face.value = text;
  }
  /** The page can answer with another value, also while it hears of this one. */
  function answer() {
    if (now() === agreed) return;
    show();
    told = values();
    if (!waiting) queueMicrotask(follow);
    waiting = true;
  }
  function tell(input: HTMLInputElement, name: string) {
    telling = true;
    input.dispatchEvent(new Event(name, { bubbles: true }));
    telling = false;
  }
  /**
   * From the text to the values. While somebody types, the last whole date stays in the form, which
   * cannot be sent with it. It goes once they are `done`.
   */
  function take(done?: boolean) {
    const text = face.value.trim();
    const { found, words = '' } = understand(text);
    trouble = words;
    const wanted = found ?? (done ? inputs.map(() => '') : values());
    // One after the other, because React puts back a value that it has not heard of yet.
    inputs.forEach((input, at) => {
      const { value } = input;
      if (value !== wanted[at]) writeInput(input, wanted[at]);
      // The browser does not take every date, such as one in the year 0.
      if (input.value !== wanted[at]) trouble ||= wordsFor(text);
      wanted[at] = input.value;
      if (!done || input.value !== value) tell(input, 'input');
    });
    agreed = wanted.join();
    answer();
  }
  /** What is typed is done: tidy it up, or say that it is no date. */
  function settle(live?: boolean) {
    if (!edited) return;
    edited = false;
    const typedText = face.value;
    take(true);
    if (!trouble) {
      show(live);
      // Nobody else says what has become of the words.
      if (typed && face.value !== typedText) speak(face, face.value);
    }
    const changed = inputs.filter(({ value }, at) => value !== told[at]);
    told = values();
    for (const input of changed) tell(input, 'change');
    answer();
  }
  function clear() {
    face.value = '';
    edited = true;
    // The message goes as well, which only hears of what is typed.
    take();
    settle();
  }

  /** The closest value that `step` lets the field have: the next one, or the last before the end. */
  function stepped(value: string, open?: boolean | '') {
    const copy = first.cloneNode() as HTMLInputElement;
    // The browser does not step where the end is before the start.
    if (open) copy.removeAttribute('max');
    copy.value = value;
    if (!copy.validity.stepMismatch) return value;
    copy.stepUp();
    if (copy.value <= value) {
      copy.value = value;
      copy.stepDown();
    }
    return copy.value;
  }
  /** The arrow keys change the part that the caret is in, as in the field of the browser. */
  function turn(by: number) {
    take();
    if (trouble) return;
    const skipped = type === 'time' ? 11 : 0;
    const { length } = first.value || (type === 'date' ? '' : '     ');
    const caret = (face.selectionStart ?? 0) + skipped;
    let at = units.findIndex(([, end]) => caret <= end && end <= skipped + length);
    if (at < 0) at = units.findLastIndex(([, end]) => end <= skipped + length);
    const [start, end, unit] = units[at] ?? units[type === 'time' ? 3 : 2];
    const { min, max } = first;
    // A night can begin after it ends.
    const open = type === 'time' && max && min > max;
    let next;
    if (!first.value) {
      const hour = String(Math.min(new Date().getHours() + 1, 23)).padStart(2, '0') + ':00';
      next = { date: civilToday(), time: hour }[type] ?? civilToday() + 'T' + hour;
      // Today can be too early or too late, and the first key has to do something.
      if (!open && max && next > max) next = max;
      if (!open && min && next < min) next = min;
      next = stepped(next, open);
    } else {
      const date = new Date(
        (type === 'time' ? '2000-01-01T' : '') + first.value + (type === 'date' ? '' : 'Z'),
      );
      const day = date.getUTCDate();
      const step = Number(first.step) || (type === 'date' ? 1 : 60);
      const size =
        (
          {
            Date: type === 'date' ? step : 1,
            Hours: step / 3600,
            Minutes: step / 60,
            Seconds: step,
          } as Record<string, number>
        )[unit] ?? 1;
      const early = unit === 'FullYear' || unit === 'Month';
      if (early) date.setUTCDate(1);
      date[('setUTC' + unit) as `setUTC${typeof unit}`](
        date[('getUTC' + unit) as `getUTC${typeof unit}`]() + by * Math.max(1, Math.round(size)),
      );
      if (early) {
        const last = new Date(date);
        last.setUTCMonth(last.getUTCMonth() + 1, 0);
        date.setUTCDate(Math.min(day, last.getUTCDate()));
      }
      if (!(date.getUTCFullYear() > 0 && date.getUTCFullYear() < 10000)) return;
      next = date.toISOString().slice(skipped, skipped + length);
    }
    if (!open && ((min && next < min) || (max && next > max))) return;
    writeInput(first, next);
    show(true);
    edited = true;
    face.setSelectionRange(start - skipped, end - skipped);
    tell(first, 'input');
    answer();
  }

  /** The dates in a sentence of the browser are in the format of the system. */
  function spell(message: string) {
    const input = inputs.find(({ validationMessage }) => validationMessage === message) ?? first;
    const { validity, min, max } = input;
    const near = (direction: 'stepUp' | 'stepDown') => {
      const copy = input.cloneNode() as HTMLInputElement;
      copy[direction]();
      return copy.value;
    };
    const dates = validity.rangeUnderflow
      ? [min]
      : validity.rangeOverflow
        ? [max]
        : validity.stepMismatch
          ? [near('stepDown'), near('stepUp')]
          : [];
    const figures = /\d[\d\s/.,:-]*\d(?:\s?[ap]m)?/gi;
    if (message.match(figures)?.length !== dates.length) return message;
    return message.replace(figures, () => write([dates.shift()!]));
  }

  /** What the native field says about itself, for the one that people meet. */
  const seen = new Map<string, string | null>();
  function mirror() {
    for (const name of copied) {
      const value = first.getAttribute(name);
      // An error under the field has written to the text itself, which stays until this changes.
      if ((seen.get(name) ?? null) === value) continue;
      seen.set(name, value);
      // React has written its own class and style there, and a range has a name for both ends.
      if (name === 'aria-label' ? inputs.length < 2 : mine || !['class', 'style'].includes(name))
        set(face, name, value);
    }
    if (!face.labels!.length && !face.hasAttribute('aria-label')) {
      const own = Array.from(first.labels!, (label) =>
        idOf(label.querySelector<HTMLElement>('[data-part="label"], strong') ?? label),
      );
      set(
        face,
        'aria-labelledby',
        first.getAttribute('aria-labelledby') ?? (own.join(' ') || null),
      );
    }
    set(face, 'aria-required', inputs.some(({ required }) => required) ? 'true' : null);
    face.disabled = inputs.every((input) => input.matches(':disabled'));
    face.readOnly = inputs.some(dateLocked) && !face.disabled;
    const letters = typed
      ? inToolbar || exampleOf(inputs.length, localeOf(root), iso, say)
      : lettersOf(type, first.step, say);
    set(face, 'placeholder', first.getAttribute('placeholder') ?? letters);
  }

  face.autocomplete = 'off';
  face.spellcheck = false;
  face.setAttribute('autocapitalize', 'off');
  face.inputMode = typed ? 'text' : 'numeric';
  if (typed) set(face, 'size', sizeOf(inputs.length, localeOf(root), iso));
  // Out of sight, but a label and a script can still give it the focus, which goes on from there.
  const tabs = inputs.map(
    (input) => input.getAttribute('data-behind') ?? input.getAttribute('tabindex') ?? '',
  );
  if (tabs[0]) face.setAttribute('tabindex', tabs[0]);
  inputs.forEach((input, at) => {
    input.setAttribute('data-behind', tabs[at]);
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;
  });
  if (inputs.length > 1) root.dataset.typedReady = '';

  const scope = formScope(root, first, refresh, inputs);
  const listen: Listen = (node, name, handler) =>
    node.addEventListener(name, handler as EventListener, scope.options);
  function refresh(reset?: boolean) {
    mirror();
    // React asks for this while it hears of a value. See answer() for what it made of it.
    if (reset === true || (!telling && now() !== agreed)) show();
    if (reset === true) told = values();
  }
  // A script writes both ends of a range one after the other. The calendar follows once.
  function follow() {
    waiting = false;
    if (scope.options.signal.aborted) return;
    root.dispatchEvent(new Event('fui:refresh'));
    for (const input of inputs) if (input.validity.valid) clearProblem(input);
  }
  const stops = [
    putInFront(
      { face, clear, trouble: (input: HTMLInputElement) => (input === first ? trouble : '') },
      inputs,
    ),
    readFor(face, inputs, spell),
    ...inputs.map((input) =>
      onWrite(input, dateWrites, () => {
        if (telling) return;
        // The field is empty behind a text that is no date, and a page that empties it means both.
        if (trouble) agreed = undefined;
        answer();
      }),
    ),
  ];
  const observer = new MutationObserver(mirror);
  for (const input of inputs) {
    observer.observe(input, {
      attributeFilter: [...copied, 'aria-labelledby', 'placeholder', 'required', 'step'],
    });
    // The calendar and the presets have written.
    for (const name of ['input', 'change'] as const)
      listen(input, name, () => {
        if (telling) return;
        if (now() !== agreed) show();
        told = values();
      });
    listen(input, 'focus', () => face.focus());
    // A click on the label ends here, and would open the calendar of the browser.
    listen(input, 'click', (event) => event.preventDefault());
  }

  // The sign goes in together with the figure, so one undo takes both of them.
  if (!typed)
    listen(face, 'beforeinput', (event) => {
      const { inputType, data, isComposing } = event;
      const { value, selectionStart } = face;
      if (isComposing || inputType !== 'insertText' || !data || selectionStart !== value.length)
        return;
      const spaced = spaceOut(type, value + data, seconds());
      if (spaced === value + data || !spaced.startsWith(value)) return;
      if (insert(spaced.slice(value.length))) event.preventDefault();
    });
  // The page hears of what is typed from the native field, as it always has.
  listen(face, 'input', (event) => {
    event.stopPropagation();
    if (quiet) return;
    edited = true;
    const { inputType, isComposing } = event;
    const { value } = face;
    if (
      !typed &&
      !isComposing &&
      inputType === 'insertText' &&
      face.selectionStart === value.length
    ) {
      const spaced = spaceOut(type, value, seconds());
      if (spaced !== value) face.value = spaced;
    }
    take();
    // What was pasted is done, unless it is a part of something.
    if (!typed && !trouble && /^insertFrom/.test(inputType)) {
      show(true);
      edited = true;
    }
  });
  listen(face, 'change', (event) => {
    event.stopPropagation();
    settle();
  });
  // The browser is silent about a change where a script has written in between.
  listen(face, 'blur', () => settle());
  // While the focus is still here, or an undo would not find what was typed.
  listen(root.ownerDocument, 'mousedown', (event) => {
    if (event.composedPath()[0] !== face) settle(true);
  });
  listen(face, 'keydown', (event) => {
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event;
    if (composing(event)) return;
    // Before the form is sent, the panel opens with what is chosen, or the focus goes on.
    if (['Enter', 'F4', 'Tab'].includes(key) || (altKey && key === 'ArrowDown')) settle(true);
    const by = { ArrowUp: 1, ArrowDown: -1 }[key];
    if (!by || typed || altKey || ctrlKey || metaKey || shiftKey || face.readOnly) return;
    event.preventDefault();
    turn(by);
  });

  mirror();
  told = values();
  // What somebody has typed before this file came is read. Then the text says what the field holds.
  const last = pasts.get(face);
  if (last ? last === now() && face.value : face.value !== face.defaultValue) {
    take(true);
    if (!trouble) show();
    edited = now() !== told.join() || Boolean(trouble);
    if (edited && focusedIn(face) !== face) settle();
  } else show();
  if (inputs.includes(focusedIn(root) as HTMLInputElement)) face.focus();

  return {
    dispose() {
      pasts.set(face, now());
      scope.dispose();
      observer.disconnect();
      for (const stop of stops) stop();
      inputs.forEach((input, at) => {
        input.removeAttribute('data-behind');
        input.removeAttribute('aria-hidden');
        set(input, 'tabindex', tabs[at] || null);
      });
      delete root.dataset.typedReady;
      if (!mine) return;
      // Whoever is in the text goes on in the field behind it.
      const here = focusedIn(face) === face;
      part.remove();
      if (here) first.focus();
    },
  };
}
// The values that a text stood for when its component stopped, which can start again.
const pasts = new WeakMap<HTMLInputElement, string>();

/** Without a text, only the calendar and the button follow what a script has written. */
function followWrites(root: HTMLElement, inputs: HTMLInputElement[]) {
  let waiting = false;
  let ended = false;
  function follow() {
    waiting = false;
    if (!ended) root.dispatchEvent(new Event('fui:refresh'));
  }
  const stops = inputs.map((input) =>
    onWrite(input, dateWrites, () => {
      if (!waiting) queueMicrotask(follow);
      waiting = true;
    }),
  );
  return () => {
    ended = true;
    for (const stop of stops) stop();
  };
}

/**
 * The texts that a component asks for: one for each of its fields, one for all, or none, as where a
 * `button` stands for the fields.
 */
export function bindTexts(root: HTMLElement, button?: { trigger: HTMLButtonElement }) {
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>(nativeFields));
  const typed = root.hasAttribute('data-typed') && inputs.every(({ type }) => type === 'date');
  const groups = typed ? [inputs] : isIso(root) ? inputs.map((input) => [input]) : [];
  if (button || !groups.length) return followWrites(root, inputs);
  const texts = groups.map((group) => bindText(root, group, typed));
  return () => {
    for (const text of texts) text.dispose();
  };
}
