import type { Listen } from '../events.js';
import type { Plan, Country, CountryPlan } from './phone-numbers.js';
import type { BehaviorList } from '../enhance.js';
import { composing } from '../composing.js';
import { made, share } from '../enhance.js';
import { localeOf } from '../locale.js';
import { focusedIn } from '../focus.js';
import { saidFor } from '../validation.js';
import { note, noted } from '../way-back.js';
import { word } from '../words.js';
import {
  countryOf,
  exampleOf,
  figuresOf,
  groupUp,
  namesIn,
  plans,
  read,
  spell,
} from './phone-numbers.js';
import { enhanceSelectMenu } from './select-menu.js';
import { emitChange, formScope, part, updateInput, writeInput } from './shared.js';

/** Says what is wrong with the number. The message of an application stays, unless there is one. */
function judgeOf(root: HTMLElement, input: HTMLInputElement) {
  let said = false;
  return (fault?: string) => {
    if (!fault && !said) return;
    said = Boolean(fault);
    input.setCustomValidity(fault ? (saidFor(input, 'pattern') ?? word(root, fault)) : '');
  };
}

/** What an option of a list that the page has written says about its country. */
function planOf({
  value,
  dataset: { prefix, nationalPrefix } = {},
}: Partial<HTMLOptionElement> = {}): Plan | undefined {
  if (!prefix) return undefined;
  const known = [plans.get(value!.toUpperCase()), countryOf(prefix)];
  const plan = known.find((one) => one?.code === prefix) ?? {
    code: prefix,
    trunks: [],
    lengths: Array.from({ length: 11 }, (_, index) => index + 4),
    rules: [{ shape: '3334' }],
  };
  return nationalPrefix ? { ...plan, trunks: [nationalPrefix] } : plan;
}

/** What the list needs on the button and in its rows, besides the options that the page has written. */
function dressOptions(root: HTMLElement, countries: HTMLSelectElement) {
  for (const { value, dataset } of countries.options) {
    const { prefix } = dataset;
    if (!prefix) continue;
    dataset.shortLabel ??= prefix;
    const id = value!.toUpperCase();
    if (plans.get(id)?.code === prefix) dataset.flag ??= id;
  }
  if (Array.from(countries.options).some(({ value }) => !value)) return;
  // For a number from elsewhere. It is disabled, so a list with a name still sends nothing then.
  const none = made(countries.ownerDocument.createElement('option'));
  none.value = '';
  none.hidden = none.disabled = true;
  none.label = word(root, 'chooseLabel');
  Object.assign(none.dataset, { icon: 'globe', shortLabel: '+' });
  const { selectedIndex } = countries;
  countries.append(none);
  countries.selectedIndex = selectedIndex < 0 ? none.index : selectedIndex;
}
/**
 * The list of the page opens as ours do, and never as one of the system. Its select stays the field.
 * React writes the element around it itself, because it has to find its select where it was.
 */
function bindMenu(root: HTMLElement, countries: HTMLSelectElement) {
  const doc = root.ownerDocument;
  const written = countries.closest<HTMLElement>('[data-fui="select-menu"]');
  const menu = written ?? part(doc, 'div', 'country');
  if (!written) {
    menu.dataset.fui = 'select-menu';
    countries.replaceWith(menu);
    menu.append(countries);
  }
  menu.dataset.search ??= 'auto';
  for (const name of ['searchLabel', 'emptyLabel'] as const)
    menu.dataset[name] ??= word(root, name);
  const named = countries.labels.length || countries.matches('[aria-label], [aria-labelledby]');
  if (!named) countries.setAttribute('aria-label', word(root, 'countryLabel'));
  dressOptions(root, countries);
  const release = share(menu, ['[data-fui="select-menu"]', enhanceSelectMenu, ['select']]);
  return {
    menu,
    release() {
      release();
      for (const option of countries.querySelectorAll<HTMLOptionElement>('option[data-made]'))
        option.remove();
      if (!written && menu.contains(countries)) menu.replaceWith(countries);
    },
  };
}

/** With a list that the page has written, the number itself turns into E.164 in the field. */
function followList(root: HTMLElement, input: HTMLInputElement, countries: HTMLSelectElement) {
  const { menu, release } = bindMenu(root, countries);
  const plan = () => planOf(countries.selectedOptions[0]);
  const say = judgeOf(root, input);
  let previous = plan();
  let told = countries.value;
  let locked = false;
  /** The number in E.164, or undefined where that would be a guess. */
  function numberOf(text: string) {
    const number = read(text, plan());
    const { code = '', trunks = [] } = plan() ?? {};
    const bare = code.slice(1);
    // It seems to have the code without its plus. Only the writer can say, but for the 1 of the US,
    // which people also dial at home.
    const long = !number.whole && number.text.length > 10;
    const coded = long && bare && !trunks.includes(bare) && number.text.startsWith(bare);
    return coded ? undefined : number.value;
  }
  /** A country also changes with the code that someone types, and the browser is silent then. */
  function tell() {
    if (countries.value === told) return;
    told = countries.value;
    const detail = { country: told };
    root.dispatchEvent(new CustomEvent('fui:country-change', { bubbles: true, detail }));
  }
  function sync() {
    dressOptions(root, countries);
    if (input.readOnly !== locked && (locked || !countries.disabled)) {
      locked = input.readOnly;
      countries.disabled = locked;
    }
    const { text, whole } = read(input.value, plan());
    if (whole && !text.startsWith(plan()?.code!)) {
      const match = Array.from(countries.options)
        .filter(({ dataset: { prefix } }) => prefix && text.startsWith(prefix))
        .sort((a, b) => b.dataset.prefix!.length - a.dataset.prefix!.length)[0];
      // Better no country than a wrong one, once the code is there and is not in the list.
      if (match) countries.value = match.value;
      else if (countryOf(text) || text.length > 4) countries.value = '';
    }
    previous = plan();
    const fault = previous || whole ? 'errorLabel' : 'errorCountryLabel';
    say(text && !numberOf(input.value) ? fault : '');
    menu.dispatchEvent(new Event('fui:refresh'));
    tell();
  }
  function normalize() {
    if (input.readOnly) return;
    const number = numberOf(input.value);
    if (number) updateInput(input, number);
  }
  const scope = formScope(root, input, sync);
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  listen(input, 'input', sync);
  listen(input, 'blur', normalize);
  listen(input, 'keydown', (event) => {
    if (event.key === 'Enter' && !composing(event)) normalize();
  });
  listen(countries, 'change', () => {
    const { national } = read(input.value, previous);
    previous = plan();
    // The same number under the other code. Without all of its figures it waits for the rest.
    if (national && !input.readOnly) updateInput(input, numberOf(national) ?? national);
    sync();
    if (menu.contains(focusedIn(root))) input.focus();
  });
  sync();
  return () => {
    say('');
    if (locked) countries.disabled = false;
    scope.dispose();
    release();
  };
}

const isSign = (letter: string) => /[^\d+]/.test(letter);

/**
 * Every country, in a list that this script makes. The field shows the number the way its country
 * writes it, and the form gets it in E.164.
 */
function makeList(root: HTMLElement, input: HTMLInputElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const menu = made(part(doc, 'div', 'country'));
  menu.dataset.fui = 'select-menu';
  menu.dataset.search = 'auto';
  const select = doc.createElement('select');
  // Chrome would also fill a hidden list in, with the country of an address.
  select.autocomplete = 'off';
  menu.append(select);
  for (const name of ['searchLabel', 'emptyLabel'] as const) menu.dataset[name] = word(root, name);

  const say = judgeOf(root, input);
  // The pattern of the page is for the number that a form sends without this script.
  const pattern = input.getAttribute('pattern');
  input.removeAttribute('pattern');
  let offered: CountryPlan[] = [];
  let filled: string | undefined;
  // The country of the page, which an empty field goes back to.
  let start: string;
  let told: string | undefined;
  // What the field showed last, to tell what a key has taken away.
  let shown = '';
  let example: string | undefined;
  let edited = false;
  // The country before the one that was just picked, for a page that says no to it.
  let before: string | undefined;
  // The country that was there when somebody left this page.
  let last: string | undefined;

  const plan = () => plans.get(select.value);
  const number = () => read(input.value, plan());
  /** What the form sends. A number that cannot exist goes as it was typed. */
  const valueNow = () => number().value ?? input.value;

  const idsIn = (name: string): string[] =>
    (root.dataset[name] ?? '').toUpperCase().match(/[A-Z]{2}/g) ?? [];
  function optionFor({ plan: { id, code }, name, others }: Country) {
    const option = doc.createElement('option');
    option.value = id;
    option.label = name;
    Object.assign(option.dataset, { flag: id, shortLabel: code, description: code });
    option.dataset.keywords = others;
    return option;
  }
  /** The list is made again when the page asks for other countries, or speaks another language. */
  function fill() {
    const language = localeOf(root);
    select.setAttribute('aria-label', word(root, 'countryLabel'));
    const [wanted, first] = [idsIn('countries'), idsIn('countryOrder')];
    const now = JSON.stringify([language, wanted, first]);
    if (now === filled) return;
    filled = now;
    const chosen = select.value;
    const all = namesIn(language).filter(({ plan }) => !wanted.length || wanted.includes(plan.id));
    const top = first
      .map((id) => all.find(({ plan }) => plan.id === id))
      .filter((one) => one !== undefined);
    const rest = all.filter((one) => !top.includes(one));
    offered = all.map(({ plan }) => plan);
    const none = doc.createElement('option');
    none.value = '';
    none.hidden = true;
    none.label = word(root, 'chooseLabel');
    Object.assign(none.dataset, { icon: 'globe', shortLabel: '+' });
    const groups = [top, rest].map((countries) => {
      const group = doc.createElement('optgroup');
      group.append(...countries.map(optionFor));
      return group;
    });
    select.replaceChildren(none, ...(top.length ? groups : groups[1].children));
    select.value = offered.some(({ id }) => id === chosen) ? chosen : '';
  }
  /** The attribute follows, so a copy of the page that is shown again knows the country as well. */
  function choose(id = '') {
    const country = offered.some((one) => one.id === id) ? id : '';
    if (root.dataset.country !== country) root.dataset.country = country;
    if (select.value === country) return;
    select.value = country;
    menu.dispatchEvent(new Event('fui:refresh'));
  }
  /** A number with its calling code names its country, or shows that it is not in the list. */
  function follow() {
    const { text, whole } = number();
    if (!text && !select.value) choose(start);
    if (!whole) return;
    const listed = countryOf(text, plan(), offered);
    if (listed) choose(listed.id);
    else if (countryOf(text) || text.length > 4) choose();
  }

  function write(text: string, caret?: number) {
    shown = text;
    if (text === input.value) return;
    writeInput(input, text);
    if (caret !== undefined && focusedIn(input) === input) input.setSelectionRange(caret, caret);
  }
  /** Group the figures again. The caret stays at the figure where it was. */
  function regroup(inputType?: string) {
    const { value } = input;
    let figures = figuresOf(value);
    // Letters stay for the writer to see.
    if (figures === undefined) return write(value);
    const caret = input.selectionStart ?? value.length;
    let ahead = (figuresOf(value.slice(0, caret)) ?? '').length;
    // A key that has only taken a space away was meant for the figure beside it.
    if (value.length < shown.length && figures === figuresOf(shown)) {
      if (inputType === 'deleteContentBackward' && ahead) ahead--;
      if (/^deleteContent(Back|For)ward$/.test(inputType!))
        figures = figures.slice(0, ahead) + figures.slice(ahead + 1);
    }
    const text = groupUp(figures, plan());
    let at = 0;
    for (let seen = 0; seen < ahead && at < text.length; at++) if (!isSign(text[at])) seen++;
    if (caret && isSign(value[caret - 1])) while (at < text.length && isSign(text[at])) at++;
    write(text, at);
  }
  /** The code is on the button now, so it leaves the field, and so does a zero before the number. */
  function settle() {
    const { value, plan: home, national } = number();
    if (!value || !home) return regroup();
    const text = spell(home, national);
    write(home.code === plan()?.code ? text : home.code + ' ' + text, text.length);
  }

  function judge() {
    const { text, whole, value } = number();
    // Somebody who is choosing the country is not done yet.
    const wrong = text && !value && !menu.contains(focusedIn(root));
    say(wrong ? (whole || plan() ? 'errorLabel' : 'errorCountryLabel') : '');
  }
  function show() {
    const own = input.getAttribute('placeholder');
    if (own === null || own === example) {
      example = plan() ? exampleOf(plan()!) : '';
      input.placeholder = example;
    }
    select.disabled = input.matches(':disabled') || input.readOnly;
    judge();
  }
  function send(name: string, detail: unknown) {
    root.dispatchEvent(new CustomEvent('fui:' + name, { bubbles: true, detail }));
  }
  let from: string;
  function tell() {
    const value = valueNow();
    if (value !== told) send('phone-change', { value: (told = value) });
    if (select.value !== from) send('country-change', { country: (from = select.value) });
  }

  function refresh(reset?: boolean) {
    fill();
    // The number has come back.
    if (last && input.value !== input.defaultValue) {
      if (!('controlled' in root.dataset)) choose(last);
      last = undefined;
    }
    const country = (root.dataset.country ?? '').toUpperCase();
    const refused = country !== select.value && country === before;
    const { national, value } = number();
    before = undefined;
    // A page that decides the country itself keeps it.
    if (reset === true) choose('controlled' in root.dataset ? country : start);
    else if (refused) {
      choose(country);
      if (national) write(plan() ? spell(plan()!, national) : national);
    }
    // A whole number keeps the country of its code, whatever the page would like.
    else if (country !== select.value) choose(value ? select.value : country);
    follow();
    // A page can also write while someone is in the field. What they type themselves goes on.
    if (focusedIn(input) === input && input.value === shown) regroup();
    else settle();
    show();
    // The page knows what it has written itself.
    if (!refused) told = valueNow();
    tell();
  }

  input.before(menu);
  fill();
  start = root.dataset.country?.toUpperCase() || (offered.length === 1 ? offered[0].id : '');
  from = start;
  choose(start);
  // Not from the list in common.js. That file loads this one, and in a bundle of one piece such a
  // circle leaves its lists empty.
  const release = share(menu, ['[data-fui="select-menu"]', enhanceSelectMenu, ['select']]);
  const scope = formScope(root, input, refresh);
  const listen: Listen = (node, type, handler) =>
    node.addEventListener(type, handler as EventListener, scope.options);
  listen(input, 'input', (event) => {
    edited = true;
    // Not while a pick hands the number to its new country, which sends this event as well.
    if (select.value === from) before = undefined;
    follow();
    // Nothing is rewritten under a word that an input method is still working on.
    if (!event.isComposing) {
      // What was pasted or filled in is done. What is typed goes on.
      const { inputType = '' } = event;
      const typing = /^(insertText|insertComposition|delete|history)/.test(inputType);
      if (typing && focusedIn(input) === input) regroup(inputType);
      else settle();
    } else shown = input.value;
    show();
    tell();
  });
  listen(input, 'compositionend', () => {
    regroup();
    show();
    tell();
  });
  listen(input, 'change', () => (edited = false));
  listen(input, 'keydown', (event) => {
    if (event.key === 'Enter' && !composing(event) && !input.readOnly) settle();
  });
  listen(input, 'blur', () => {
    if (input.readOnly) return;
    settle();
    // The browser is silent about a change where a script has written in between.
    if (edited) input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  for (const type of ['focusin', 'focusout'] as const) listen(root, type, judge);
  listen(select, 'change', () => {
    // The same figures, under the code of the country that was chosen.
    const { national } = read(input.value, plans.get(from));
    before = from;
    root.dataset.country = select.value;
    if (national) {
      write(plan() ? spell(plan()!, national) : national);
      emitChange(input);
    }
    show();
    tell();
    if (menu.contains(focusedIn(root))) input.focus();
  });
  listen(root.getRootNode(), 'formdata', ({ target, formData }) => {
    const { value } = number();
    if (target !== input.form || !value || !input.name || input.matches(':disabled')) return;
    const values = formData.getAll(input.name);
    const at = values.indexOf(input.value);
    if (at < 0) return;
    // In its place, where it is the only one of its name.
    if (values.length === 1) return formData.set(input.name, value);
    values[at] = value;
    formData.delete(input.name);
    for (const one of values) formData.append(input.name, one);
  });
  // The browser keeps what is in the field for the way back, but not the country beside it. Safari
  // has kept it by now, without its code.
  const all = Array.from(doc.querySelectorAll<HTMLElement>('[data-fui="phone-input"]'));
  const name = 'country ' + all.indexOf(root);
  listen(win, 'pagehide', () => {
    note(win, name, select.value === start ? undefined : select.value);
    writeInput(input, valueNow());
  });
  last = noted<string>(win, name);
  refresh();
  // Nothing comes back any more once the page is there, or somebody writes.
  const settled = () => (last = undefined);
  if (doc.readyState === 'complete') settled();
  listen(win, 'pageshow', settled);
  listen(input, 'input', settled);
  return () => {
    writeInput(input, valueNow());
    say('');
    scope.dispose();
    release();
    menu.remove();
    if (pattern !== null) input.setAttribute('pattern', pattern);
    if (input.placeholder === example) input.removeAttribute('placeholder');
  };
}

function enhancePhone(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('input[type="tel"]');
  if (!input) return () => {};
  const countries = root.querySelector('select');
  return countries ? followList(root, input, countries) : makeList(root, input);
}

/** Nothing else leaves this file: it is loaded with the first field, for its lists. */
export const phoneBehaviors: BehaviorList = [
  ['[data-fui="phone-input"]', enhancePhone, ['input[type="tel"]', 'select']],
];
