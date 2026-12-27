import type { Listen } from '../events.js';
import { byKey } from '../by-key.js';
import { composing } from '../composing.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { fold } from '../fold.js';
import { onInput } from '../form-scope.js';
import {
  emptyWords,
  judgeTogether,
  onceReleased,
  saidFor,
  showProblem,
  standFor,
} from '../validation.js';
import { speak } from '../voice.js';
import { arrivalOf, notedInEntry, noteInEntry } from '../way-back.js';
import { word } from '../words.js';
import { partId } from './flyout.js';
import { byFinger, formScope, glyph, part, updateInput } from './shared.js';
import { bindSuggestions, nameOf } from './suggestions.js';
import { joinTags, separator, splitTags } from './tag-list.js';
import { createTagTrip } from './tag-trip.js';

/** What the field that people type in takes over from the one of the page. */
const passedOn = [
  'autocapitalize',
  'autocorrect',
  'dir',
  'form',
  'inputmode',
  'lang',
  'spellcheck',
];
/** The keyboard of a phone for a type that the field with the commas has. */
const keyboards: Record<string, string> = { email: 'email', url: 'url', tel: 'tel' };
/** How many values a screen reader hears by name when it comes to the field. */
const NAMED = 10;
/** A piece in quotes with a comma in it. */
const quotedPiece = new RegExp(`"[^"]*${separator.source}[^"]*"`);
/** What was being typed when a field stopped. It starts again when the page replaces its datalist. */
interface Draft {
  text: string;
  searched: string;
  focused?: boolean;
  caret: [number | null, number | null];
}
const drafts = new WeakMap<HTMLInputElement, Draft>();

/** The input of the page, which holds all values with commas between them. */
const holderIn = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input:not([data-part="draft"])');
export const tagParts = (root: HTMLElement) => {
  const holder = holderIn(root)!;
  return [holder, holder?.list, root.querySelector<HTMLElement>(':scope > [data-part="pills"]')];
};

/**
 * The input of the page stays in the form and holds the values, as it does without this script. In
 * front of it stand the pills and a field of our own, the draft, for the next value.
 */
export function enhanceTags(root: HTMLElement) {
  const holder = holderIn(root)!;
  if (!holder) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  // A page can write the pills as well, for the first paint. Then their box is there already.
  const written = root.querySelector<HTMLElement>(':scope > [data-part="pills"]');
  const box = written ?? made(part(doc, 'div', 'pills'));
  const draft = part(doc, 'input', 'draft');
  draft.type = 'text';
  draft.autocomplete = 'off';
  draft.id = partId('draft');
  const clear = made(part(doc, 'button', 'clear'));
  clear.type = 'button';
  clear.append(glyph(doc, 'x'));
  const counter = made(part(doc, 'small', 'selection-count'));
  // Words in another language can run the other way than the page.
  counter.append(part(doc, 'bdi', 'count-text'));
  const about = made(part(doc, 'span', 'about'));
  about.id = draft.id + '-about';
  about.hidden = true;
  // Knows the rules of the browser for one value, which the holder has for all of them.
  const probe = doc.createElement('input');

  let values: string[] = [];
  /** The values as `plain` has them, to find one among thousands. */
  let keys = new Set<string>();
  /** The pill of each value, and the names of those that have one. */
  const pills = new Map<string, HTMLElement>();
  const names = new Map<string, string>();
  for (const pill of box.querySelectorAll<HTMLElement>('[data-value]'))
    names.set(pill.dataset.value!, pill.textContent.trim());
  // A text that could not be added, and why. It stays in the field until somebody changes it.
  let refused: { text: string; message?: string } | undefined;
  // What the page was asked for last, if it had not agreed by then, and the text it stands for. It
  // had these values at the time.
  let asked: string[] = [];
  let askedOf = new Set<string>();
  let askedText = '';
  let said = '';
  let searched = '';
  let described: string[] = [];
  let suggestions: ReturnType<typeof bindSuggestions> | undefined;
  // Which neighbor gets the focus when the pill that has it goes.
  let backwards = false;
  // Whether somebody changes the values by hand now. Tab leaves the field, and its word becomes a
  // pill just after the key.
  let byHand = false;
  let tabbed = false;
  // A word that is being typed goes along with the pills before it.
  const trip = createTagTrip(() =>
    (Array.from(box.children) as HTMLElement[]).filter((node) => node !== draft || draft.value),
  );
  const named: HTMLElement[] = [];

  const has = (name: string) => root.hasAttribute('data-' + name);
  const locked = () => holder.matches(':disabled') || holder.readOnly;
  const limitOf = () => Math.max(0, Number(root.dataset.limit)) || Infinity;
  // Firefox leaves the ones that cannot be chosen out of `options`.
  const optionsOf = () =>
    Array.from(holder.list?.querySelectorAll('option') ?? []).filter((option) => option.value);
  const plain = (text: string) => (has('ignore-case') ? fold(text) : text.normalize());
  const holds = (value: string) => keys.has(plain(value));
  const isChosen = (option: HTMLOptionElement) => holds(option.value);
  /**
   * What each value is. The browser knows a list of email addresses, but takes one of web addresses
   * for a single wrong one, so the page says that beside the input.
   */
  const kind = () => root.dataset.type ?? holder.type;
  const label = () => holder.labels![0];
  const send = (name: string, detail: unknown, cancelable?: boolean) =>
    root.dispatchEvent(new CustomEvent('fui:' + name, { bubbles: true, cancelable, detail }));
  /**
   * Whether the page has taken what it was asked for. It may write a value in its own way, such as in
   * small letters. A list without anything new is a refusal.
   */
  const answered = () => {
    const now = new Set(values.map(fold));
    return (
      asked.every((value) => now.has(fold(value))) || values.some((value) => !askedOf.has(value))
    );
  };

  /** The suggestion with this name. One from a list that has the last word may be written loosely. */
  function optionFor(text: string) {
    const options = optionsOf();
    const find = (like: (name: string) => string) =>
      options.find((option) =>
        [option.label, option.value].some((name) => like(name) === like(text)),
      );
    return (
      find((name) => name) ?? (has('known-only') || has('ignore-case') ? find(fold) : undefined)
    );
  }
  /** Why a text cannot be a value, or nothing if it can. */
  function faultOf(text: string) {
    const { minLength, maxLength, pattern = '' } = root.dataset;
    const { length } = Array.from(text);
    if (has('known-only')) return word(root, 'unknownLabel');
    if (length < Number(minLength))
      return saidFor(holder, 'short') ?? word(root, 'shortLabel', { count: Number(minLength) });
    if (length > (Number(maxLength) || Infinity))
      return saidFor(holder, 'long') ?? word(root, 'longLabel', { count: Number(maxLength) });
    probe.type = Object.hasOwn(keyboards, kind()) ? kind() : 'text';
    probe.pattern = pattern;
    if (!pattern) probe.removeAttribute('pattern');
    probe.value = text;
    const { typeMismatch, patternMismatch } = probe.validity;
    if (!typeMismatch && !patternMismatch) return '';
    return saidFor(holder, typeMismatch ? 'type' : 'pattern') ?? probe.validationMessage;
  }
  const limitWords = () => word(root, 'limitLabel', { limit: limitOf() });

  /** What is wrong with the whole field. The message of an application stays. */
  function judge() {
    const { validity, validationMessage } = holder;
    if (validity.customError && validationMessage !== said) return;
    if (draft.value !== refused?.text) refused = undefined;
    said =
      refused?.message ??
      (values.length > limitOf()
        ? limitWords()
        : holder.required && !values.length
          ? (saidFor(holder, 'required') ?? emptyWords(doc))
          : '');
    if (validationMessage !== said) holder.setCustomValidity(said);
  }

  function pillFor(value: string) {
    const pill = part(doc, 'span', 'pill');
    pill.dataset.value = value;
    // The value can run the other way than the page.
    const text = part(doc, 'bdi', 'pill-text');
    const remove = part(doc, 'button', 'remove');
    remove.type = 'button';
    // The arrow keys lead to it, so two hundred of them are not two hundred stops.
    remove.tabIndex = -1;
    remove.append(glyph(doc, 'x'));
    pill.append(text, remove);
    return pill;
  }
  const say = (node: Node, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };
  const describe = (node: HTMLElement, name: string, text: string | null | undefined) => {
    if ((node.getAttribute(name) ?? '') === (text ?? '')) return;
    if (text) node.setAttribute(name, text);
    else node.removeAttribute(name);
  };
  const pillsNow = () =>
    Array.from(box.querySelectorAll<HTMLElement>(':scope > [data-part="pill"]'));
  const focusPill = (pill?: HTMLElement) => (pill?.querySelector('button') ?? draft).focus();
  function drawPills() {
    const off = locked();
    const held = pillsNow().findIndex((pill) => pill.contains(focusedIn(root)));
    const holding = pillsNow()[held];
    const wanted = new Set(values);
    const going = [...pills].filter(([value]) => !wanted.has(value));
    const follow = byHand && going.length && values.length ? trip.note() : trip.end;
    for (const [value, pill] of going) {
      pill.remove();
      pills.delete(value);
    }
    const fresh: HTMLElement[] = [];
    values.forEach((value, index) => {
      let pill = pills.get(value);
      if (!pill) {
        pills.set(value, (pill = pillFor(value)));
        fresh.push(pill);
      }
      const [text, remove] = pill.children as HTMLCollectionOf<HTMLElement>;
      const name = names.get(value) ?? value;
      say(text, name);
      describe(remove, 'aria-label', word(root, 'removeLabel', { name }));
      if (remove.hidden !== off) remove.hidden = off;
      if (box.children[index] !== pill) box.insertBefore(pill, box.children[index] ?? null);
    });
    if (box.lastElementChild !== draft) box.append(draft);
    if (going.length || fresh.length) follow();
    if (byHand) trip.arrive(fresh);
    // The focus goes on to a neighbor, whoever has taken the pill away.
    if (!holding || holding.isConnected) return;
    const left = pillsNow();
    focusPill(backwards ? (left[held - 1] ?? left[0]) : left[held]);
  }
  /** The draft has the name of the field, its state and what is said about it. */
  function drawDraft() {
    for (const name of passedOn) describe(draft, name, holder.getAttribute(name));
    if (!holder.hasAttribute('inputmode')) describe(draft, 'inputmode', keyboards[kind()]);
    describe(draft, 'enterkeyhint', holder.getAttribute('enterkeyhint') ?? 'enter');
    // Beside the first pill the field has said what it is for. The mark without a width tells the
    // styles that the draft is empty.
    const placeholder = values.length ? '\u200b' : holder.placeholder;
    if (draft.placeholder !== placeholder) draft.placeholder = placeholder;
    if (draft.disabled !== holder.matches(':disabled')) draft.disabled = !draft.disabled;
    if (draft.readOnly !== holder.readOnly) draft.readOnly = holder.readOnly;
    describe(draft, 'aria-required', holder.required ? 'true' : '');
    describe(draft, 'aria-invalid', String(holder.getAttribute('aria-invalid') === 'true'));
    const own = ['aria-labelledby', 'aria-label'].find((name) => holder.getAttribute(name)?.trim());
    const labels = Array.from(holder.labels!);
    for (const one of labels)
      if (!one.id) {
        one.id = partId('tags-label');
        named.push(one);
      }
    describe(draft, 'aria-label', own === 'aria-label' ? holder.ariaLabel : '');
    describe(
      draft,
      'aria-labelledby',
      own === 'aria-labelledby'
        ? holder.getAttribute(own)
        : own
          ? ''
          : labels.map(({ id }) => id).join(' '),
    );
    const { length } = values;
    const first = values.slice(0, NAMED).map((value) => names.get(value) ?? value);
    const all = first.join(', ') + (length > NAMED ? ', …' : '');
    const words = [length && word(root, 'valuesLabel', { count: length, names: all })];
    if (length && !locked()) words.push(word(root, 'keysLabel'));
    say(about, words.filter(Boolean).join(' '));
    // Leaves alone the message of a problem, which adds itself.
    const others = (draft.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id && !described.includes(id));
    described = (holder.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    if (length) described.push(about.id);
    describe(draft, 'aria-describedby', [...new Set([...described, ...others])].join(' '));
  }
  function sync(reset?: boolean | Event) {
    if (reset === true) {
      draft.value = '';
      refused = undefined;
    }
    for (const option of optionsOf()) names.set(option.value, nameOf(option));
    values = [];
    keys = new Set<string>();
    for (const value of splitTags(holder.value)) {
      if (holds(value)) continue;
      keys.add(plain(value));
      values.push(value);
    }
    // The page has agreed a little later, so the text is not needed any more. Another one is.
    if (asked.length && answered()) {
      if (draft.value === askedText) draft.value = '';
      asked = [];
    }
    drawPills();
    drawDraft();
    const limit = limitOf();
    counter.hidden = limit === Infinity;
    if (!counter.hidden)
      say(counter.firstChild!, word(root, 'countLabel', { count: values.length, limit }));
    clear.hidden = !has('clearable') || locked() || !values.length;
    describe(
      clear,
      'aria-label',
      word(root, 'clearLabel', { name: label()?.textContent.trim() ?? '' }).trim(),
    );
    judge();
    if (locked()) suggestions?.close();
  }

  /** The server may look for suggestions, also when the field is empty again. */
  function search() {
    const query = draft.value.trim();
    if (query === searched) return;
    searched = query;
    send('search', { query });
  }
  function write(text: string, picked?: boolean) {
    if (draft.value !== text) draft.value = text;
    search();
    // After a pick the list stays for the next one. After a word it leaves what is below it free.
    if (suggestions?.isOpen) {
      if (picked || (text && !refused)) suggestions.show();
      else suggestions.close();
    }
    // The line with the draft stays in view where the box scrolls.
    if (focusedIn(root) === draft) box.scrollTop = box.scrollHeight;
  }
  /** Ask the page for these values. Returns whether the field has them now. */
  function change(next: string[]) {
    const [before, after] = [new Set(values), new Set(next)];
    const added = next.filter((value) => !before.has(value));
    const removed = values.filter((value) => !after.has(value));
    const detail = { value: next, added, removed };
    if (!send('before-tags-change', detail, true)) return false;
    asked = [];
    byHand = !byKey() && !tabbed;
    updateInput(holder, joinTags(next));
    sync();
    byHand = false;
    if (joinTags(values) !== joinTags(next)) {
      asked = added;
      askedOf = before;
      if (!added.length || !answered()) return false;
      asked = [];
      detail.value = values;
      detail.added = values.filter((value) => !before.has(value));
      detail.removed = [...before].filter((value) => !values.includes(value));
    }
    send('tags-change', detail);
    const calls = (
      [
        ['addedLabel', detail.added],
        ['removedLabel', detail.removed],
      ] as [string, string[]][]
    ).filter(([, list]) => list.length);
    const callOf = ([call, list]: [string, string[]]) =>
      word(root, call, { count: list.length, name: names.get(list[0]) ?? list[0] });
    speak(draft, calls.map(callOf).join(', '));
    return true;
  }
  /** Point at a pill that is there already. */
  function point(value: string) {
    const twin = values.find((one) => plain(one) === plain(value))!;
    const pill = pills.get(twin);
    if (!pill) return;
    pill.removeAttribute('data-twice');
    // Read, so that the second time in a row starts again.
    void pill.offsetWidth;
    pill.setAttribute('data-twice', '');
    pill.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    speak(draft, word(root, 'doubleLabel', { name: names.get(twin) ?? twin }));
  }
  /**
   * Add texts, each of them the name of a suggestion or a new value. What cannot be added stays in the
   * field with `rest`, and the field says why. `picked` is for a row of the list.
   */
  function add(texts: string[], rest: string = '', picked: boolean = false) {
    const next = [...values];
    const taken = new Set(keys);
    const kept = [];
    let message;
    let twice;
    for (const text of texts) {
      const option = optionFor(text);
      const value = option?.value ?? text;
      if (taken.has(plain(value))) {
        twice ??= value;
        continue;
      }
      const fault = option
        ? option.disabled && (option.dataset.description ?? word(root, 'unknownLabel'))
        : faultOf(text);
      const full = next.length >= limitOf();
      const own = !fault && !full && !option && !send('create', { value }, true);
      if (fault || full || own) {
        kept.push(text);
        if (!own) message ??= full ? limitWords() : (fault as string);
        continue;
      }
      next.push(value);
      taken.add(plain(value));
    }
    if (next.length > values.length && !change(next)) kept.unshift(...texts);
    // One with a comma needs its quotes, or it would be two values the next time.
    const shown = Array.from(new Set(kept), (one) => (separator.test(one) ? joinTags([one]) : one));
    const text = [...shown, rest].filter(Boolean).join(', ');
    askedText = text;
    // Nobody is asked twice about the same text, or a page that opens a dialog would open another one.
    refused = kept.length ? { text, message } : undefined;
    write(text, picked);
    judge();
    if (message) speak(draft, showProblem(holder, { focus: false }));
    else if (twice !== undefined && !kept.length) point(twice);
  }
  /** Add what is in the field. */
  function commit() {
    if (locked()) return;
    const { value } = draft;
    const texts = quotedPiece.test(value)
      ? splitTags(value)
      : value.split(separator).map((text) => text.replace(/\s+/g, ' ').trim());
    if (value !== refused?.text) add(texts.filter(Boolean));
  }

  /** Take a pill away, by a key that goes forwards or `back`. */
  function remove(pill: HTMLElement, back: boolean = false) {
    if (locked()) return;
    backwards = back;
    change(values.filter((value) => value !== pill.dataset.value));
  }
  /** The pill in the line above or below that is closest to this one. */
  function acrossFrom(pill: HTMLElement, step: number) {
    const { left, right, top, bottom } = pill.getBoundingClientRect();
    const middle = (left + right) / 2;
    const beyond = pillsNow()
      .map((one) => ({ one, at: one.getBoundingClientRect() }))
      .filter(({ at }) => (step < 0 ? at.bottom <= top + 1 : at.top >= bottom - 1));
    const line = step < 0 ? beyond.at(-1)?.at.top : beyond[0]?.at.top;
    const away = ({ at }: { at: DOMRect }) => Math.abs((at.left + at.right) / 2 - middle);
    return beyond
      .filter(({ at }) => Math.abs(at.top - line!) < at.height / 2)
      .sort((a, b) => away(a) - away(b))[0]?.one;
  }
  function walk(event: KeyboardEvent, pill: HTMLElement) {
    const { key } = event;
    const all = pillsNow();
    const index = all.indexOf(pill);
    const rtl = win.getComputedStyle(box).direction === 'rtl';
    const places = {
      [rtl ? 'ArrowRight' : 'ArrowLeft']: () => all[index - 1] ?? pill,
      // After the last one comes the draft.
      [rtl ? 'ArrowLeft' : 'ArrowRight']: () => all[index + 1],
      ArrowUp: () => acrossFrom(pill, -1) ?? pill,
      ArrowDown: () => acrossFrom(pill, 1),
      Home: () => all[0],
      End: () => all.at(-1),
    };
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      // A key that is held down has emptied the draft, and must not go on with the pills.
      if (!event.repeat) remove(pill, key === 'Backspace');
    } else if (Object.hasOwn(places, key)) {
      event.preventDefault();
      focusPill(places[key]());
    }
    // A letter is meant for the draft. It arrives there, because the key is only going down now.
    else if (key.length === 1 && key !== ' ') draft.focus();
  }

  holder.after(box);
  box.replaceChildren(draft);
  box.after(clear, counter, about);
  holder.tabIndex = -1;
  holder.setAttribute('aria-hidden', 'true');
  root.dataset.enhanced = '';
  // Problems with the values show on the field that people see.
  const stand = standFor(holder, draft);

  const scope = formScope(root, holder, sync);
  const { signal } = scope.options;
  const listen: Listen = (node, type, handler, options) =>
    node.addEventListener(type, handler as EventListener, { signal, ...options });
  sync();
  // Before the list hears of the key, which closes it for Tab.
  listen(draft, 'keydown', (event) => {
    if (composing(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key, shiftKey, repeat } = event;
    if (key === 'Enter') {
      // One too many must not send a form that is half filled in.
      event.preventDefault();
      // The list takes its marked row itself.
      if (!suggestions?.isMarked) commit();
    } else if (key === 'Tab') suggestions?.take();
    else if (!shiftKey && !draft.selectionStart && !draft.selectionEnd && values.length) {
      const back =
        win.getComputedStyle(box).direction === 'rtl' ? key === 'ArrowRight' : key === 'ArrowLeft';
      if (!locked() && (back || (key === 'Backspace' && !draft.value && !repeat))) {
        event.preventDefault();
        suggestions?.close();
        focusPill(pillsNow().at(-1));
      }
    }
  });
  if (holder.list)
    suggestions = bindSuggestions(root, draft, {
      nativeList: holder.list,
      label,
      signal,
      reference: box,
      options: () =>
        values.length < limitOf() ? optionsOf().filter((option) => !isChosen(option)) : [],
      isKnown: (text) => Boolean(optionFor(text.trim())),
      create: (text) =>
        values.length < limitOf() && text && !holds(text) && !faultOf(text) ? text : '',
      empty: () =>
        (has('known-only') || has('empty-label')) && draft.value.trim() && values.length < limitOf()
          ? word(root, 'emptyLabel')
          : '',
      eager: () => has('known-only'),
      pick: (option, value) => add([option ? option.value : value], '', true),
    });
  // The browser brings back the text of a field in the markup, and nothing of the draft. So its text
  // comes back with the entry of the history, where and when the browser does the same: after a
  // reload only in Firefox, and never with `autocomplete="off"`.
  const place =
    'draft ' +
    Array.from(doc.querySelectorAll<HTMLElement>('[data-fui="tags-input"]')).indexOf(root);
  const isFirefox = 'mozInnerScreenX' in win;
  const back =
    (isFirefox || arrivalOf(win) === 'back_forward') && !drafts.has(holder)
      ? (notedInEntry(win, place) ?? '')
      : '';
  noteInEntry(win, place);
  const last: Draft = drafts.get(holder) ?? {
    text: back,
    searched: '',
    caret: [back.length, back.length],
  };
  drafts.delete(holder);
  if (last.text) {
    searched = last.searched;
    draft.value = last.text;
    draft.setSelectionRange(...(last.caret as [number, number]));
    judge();
  }
  // Coming back to it opens the new list.
  if (last.focused) draft.focus();
  onInput(holder, sync, scope.options);
  listen(holder, 'change', sync);
  // Its label, `autofocus` and a script can still give it the focus.
  listen(holder, 'focus', () => draft.focus());
  if (focusedIn(root) === holder) draft.focus();

  function typed({ data, inputType = '' }: { data?: string | null; inputType?: string }) {
    // Words that are still being written, and a correction in a text that was refused.
    if (separator.test(data ?? (inputType.startsWith('delete') ? '' : draft.value))) {
      const parts = draft.value.split(separator);
      const rest = parts.pop()!.trimStart();
      add(parts.map((text) => text.replace(/\s+/g, ' ').trim()).filter(Boolean), rest);
      // The comma was in the middle of the text, and so is the caret.
      if (!refused) draft.setSelectionRange(0, 0);
      return;
    }
    judge();
    search();
  }
  listen(draft, 'input', (event) => {
    if (!event.isComposing) return typed(event);
    judge();
    search();
  });
  listen(draft, 'compositionend', () => typed({ data: draft.value }));
  // The lines of a list are gone once the text is in the field.
  listen(draft, 'paste', (event) => {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (locked() || !separator.test(text.trim())) return;
    event.preventDefault();
    const { value, selectionStart, selectionEnd } = draft;
    add(splitTags(value.slice(0, selectionStart!) + text + value.slice(selectionEnd!)));
  });
  listen(box, 'keydown', (event) => {
    const pill = (event.target as HTMLElement).closest<HTMLElement>('[data-part="pill"]');
    if (!pill || composing(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    walk(event, pill);
  });
  // The pointer leaves the focus where it is, so a finger that removes one brings up no keyboard.
  for (const node of [box, clear])
    listen(node, 'mousedown', (event) => {
      if (event.target !== draft) event.preventDefault();
    });
  listen(box, 'click', (event) => {
    if (event.target === draft) return;
    const pill = (event.target as HTMLElement).closest<HTMLElement>('[data-part="pill"]');
    if ((event.target as HTMLElement).closest<HTMLButtonElement>('[data-part="remove"]'))
      remove(pill!);
    else if (pill && !byFinger(root) && !locked()) focusPill(pill);
    else draft.focus();
  });
  listen(box, 'animationend', ({ target }) =>
    (target as HTMLElement).removeAttribute?.('data-twice'),
  );
  listen(clear, 'click', () => {
    const had = focusedIn(root) === clear;
    if (change([]) && had) draft.focus();
  });
  // Whoever leaves is done with the word. So Tab needs no rule of its own: it goes on to the next
  // field, as everywhere, and what was typed is a pill by then.
  listen(root, 'focusout', ({ relatedTarget: next }) => {
    if (root.contains(next as Node)) return;
    const keyed = byKey();
    onceReleased(doc, () => {
      tabbed = keyed;
      if (!signal.aborted && !root.contains(focusedIn(root))) commit();
      tabbed = false;
    });
  });
  // A press on the button of the form, or a script, can come before that. The window hears of it
  // before the document, where the form is checked.
  listen(
    win,
    'submit',
    ({ target }) => {
      if (target === holder.form) commit();
    },
    { capture: true },
  );
  const keep = () => {
    const off = (holder.autocomplete || holder.form?.autocomplete) === 'off';
    noteInEntry(win, place, (!off && draft.value) || undefined);
  };
  listen(win, 'pagehide', keep);
  // Before a reload Firefox does not wait for the other one.
  if (isFirefox) listen(win, 'beforeunload', keep);
  listen(root.getRootNode(), 'formdata', ({ target, formData }) => {
    const { name } = holder;
    if (target !== holder.form || !name || has('joined') || holder.matches(':disabled')) return;
    const all = formData.getAll(name);
    const at = all.indexOf(holder.value);
    // Without a value its entry stays, empty, so the server hears that there is none.
    if (at < 0 || !values.length) return;
    all.splice(at, 1, ...values);
    formData.delete(name);
    for (const one of all) formData.append(name, one);
  });
  judgeTogether(root, [holder], signal);
  const observer = new win.MutationObserver(() => sync());
  observer.observe(holder, {
    attributeFilter: ['aria-describedby', 'aria-invalid', 'aria-label', 'placeholder', 'required'],
  });
  if (holder.list) observer.observe(holder.list, { childList: true });
  observer.observe(root, {
    attributeFilter: ['data-clearable', 'data-ignore-case', 'data-known-only', 'data-limit'],
  });
  return () => {
    drafts.set(holder, {
      ...{ text: draft.value, searched, focused: focusedIn(root) === draft },
      caret: [draft.selectionStart, draft.selectionEnd],
    });
    suggestions?.dispose();
    observer.disconnect();
    stand();
    scope.dispose();
    if (said && holder.validationMessage === said) holder.setCustomValidity('');
    for (const node of [clear, counter, about]) node.remove();
    for (const one of named) one.removeAttribute('id');
    // As the page would write them: without a cross that does nothing now.
    if (written)
      box.replaceChildren(
        ...Array.from(pills.values(), (pill) => {
          pill.lastChild!.remove();
          return pill;
        }),
      );
    else box.remove();
    holder.removeAttribute('tabindex');
    holder.removeAttribute('aria-hidden');
    delete root.dataset.enhanced;
  };
}
