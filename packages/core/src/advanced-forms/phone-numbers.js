import { plans as lines, shared } from './phone-plans.js';

const ruleOf = (text) => {
  const [, start, sign, shape] = /^(?:(.*)([=!]))?(.+)$/.exec(text);
  const size = [...shape].reduce((sum, one) => sum + (Number(one) || 0), 0);
  return { start: start && new RegExp('^(?:' + start + ')'), whole: sign === '!', shape, size };
};
const lengthsOf = (text) =>
  text.split(',').flatMap((part) => {
    const [from, to = from] = part.split('-').map(Number);
    return Array.from({ length: to - from + 1 }, (_, index) => from + index);
  });

/** The plan of each country by its ISO code. One that lends its plan to others comes before them. */
export const plans = new Map();
for (const line of lines.trim().split('\n')) {
  const [, id, code, trunks, lengths, rules, start] = /^(..)(\d+)(\S*) (\S+) (.+) (\d+)$/.exec(
    line,
  );
  const plan = { id, code: '+' + code, trunks: trunks.split('/').slice(1), start };
  plans.set(id, { ...plan, lengths: lengthsOf(lengths), rules: rules.split(',').map(ruleOf) });
}
for (const line of shared.trim().split('\n')) {
  const [id, parent, area, start = area.slice(0, 3) + '5550123'] = line.split(' ');
  plans.set(id, { ...plans.get(parent), id, start, area: new RegExp('^(?:' + area + ')') });
}

const ruleFor = (plan, figures) =>
  plan.rules.find(({ start }) => !start || start.test(figures)) ?? plan.rules.at(-1);

/** Whether a number of the country can have these figures, which are the ones after its code. */
export function isPossible(plan, figures) {
  const { whole, size } = ruleFor(plan, figures);
  return whole ? figures.length === size : plan.lengths.includes(figures.length);
}

/** What people dial first inside the country, if these figures start with it. */
function trunkOf(plan, figures) {
  return (
    plan.trunks.find((trunk) => {
      if (!figures.startsWith(trunk)) return false;
      // Where it is an 8, numbers can also start with one of their own: 800 555-35-35 in Russia.
      return trunk !== '8' || !isPossible(plan, figures) || isPossible(plan, figures.slice(1));
    }) ?? ''
  );
}

/** Figures the way the country writes them. A sign between them only comes with the next figure. */
export function spell(plan, figures) {
  const trunk = trunkOf(plan, figures);
  const rest = figures.slice(trunk.length);
  // The zero stands at the number, as in 020 7946 0958, and any other one before it.
  let text = trunk && trunk !== '0' && rest ? trunk + ' ' : trunk;
  let gap = '';
  let at = 0;
  for (const sign of ruleFor(plan, rest).shape) {
    if (at >= rest.length) break;
    const size = Number(sign);
    text += size ? gap + rest.slice(at, at + size) : sign;
    gap = size ? ' ' : '';
    at += size || 0;
  }
  return text + rest.slice(at);
}

/** A number of the country, for a field that is empty. */
export function exampleOf(plan) {
  const { size } = ruleFor(plan, plan.start);
  return spell(plan, (plan.start + '123456789012').slice(0, Math.max(size, plan.start.length)));
}

/**
 * The country of a number with its calling code. Several can share one: then its first figures
 * tell, or else `current` stays if it is one of them, or else it is the one that has the code
 * from the start.
 */
export function countryOf(number, current, list = [...plans.values()]) {
  const family = list.filter(({ code }) => number.startsWith(code));
  return (
    family.find(({ area, code }) => area?.test(number.slice(code.length))) ??
    family.find(({ id }) => id === current?.id) ??
    family.find(({ area }) => !area) ??
    family[0]
  );
}

/**
 * Only what counts in a text: the figures, and the plus of a number that has its calling code.
 * Undefined if anything else is in it. A number that is copied from an address book has marks in
 * it that nobody sees, and other keyboards have other figures.
 */
export function figuresOf(text) {
  const figures = text
    .replace(/[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g, (figure) => figure.charCodeAt(0) & 15)
    .replace(/^\s*tel:/i, '')
    .replace(/[\s().\-/\u2010-\u2015\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/^\uff0b/, '+');
  return /^\+?\d*$/.test(figures) ? figures : undefined;
}

/** Whether figures can be a number of the country, with or without what people dial first there. */
const fits = (plan, figures) => isPossible(plan, figures.slice(trunkOf(plan, figures).length));

/**
 * A plus for the figures that stand for it on a telephone: 00, and from North America 011. The
 * country changes as soon as a code follows, so a 011 before the code of the new one still counts.
 */
function dialed(figures, plan) {
  if (figures.startsWith('00')) return '+' + figures.slice(2);
  if (!plan || !figures.startsWith('011')) return figures;
  const abroad = '+' + figures.slice(3);
  return plan.code === '+1' || (abroad.startsWith(plan.code) && !fits(plan, figures))
    ? abroad
    : figures;
}

/**
 * What a text means as a number of `plan`: `national` has the figures after the calling code, and
 * `value` is all of it in E.164, once it is a number that can exist.
 */
export function read(text, plan) {
  let figures = figuresOf(text);
  if (!figures) return { text: text.trim() };
  figures = dialed(figures, plan);
  const whole = figures.startsWith('+');
  const home = whole ? countryOf(figures, plan) : plan;
  if (!home) {
    // A code that is not in our list, such as the one of a satellite phone.
    const value = whole && figures.length > 8 && figures.length < 17 ? figures : undefined;
    return { text: figures, whole, national: figures, value };
  }
  // The zero in +44 (0)20 is only for calls from inside the country. Italy keeps it.
  const own = (some) => some.slice(trunkOf(home, some).length);
  let national = own(whole ? figures.slice(home.code.length) : figures);
  const bare = home.code.slice(1);
  // Its code without the plus, where the figures cannot be read in another way.
  if (!whole && !isPossible(home, national) && figures.startsWith(bare)) {
    const rest = own(figures.slice(bare.length));
    if (isPossible(home, rest)) national = rest;
  }
  const value = isPossible(home, national) ? home.code + national : undefined;
  return { text: figures, whole, plan: home, national, value };
}

/** The same figures in groups, while someone is still writing them. */
export function groupUp(text, plan) {
  const figures = figuresOf(text);
  if (!figures) return text;
  if (!figures.startsWith('+'))
    // A number that starts with 00 is about to name its country.
    return !plan || dialed(figures, plan) !== figures ? figures : spell(plan, figures);
  const home = countryOf(figures, plan);
  return home
    ? home.code + (' ' + spell(home, figures.slice(home.code.length))).trimEnd()
    : figures;
}

const sorted = new Map();
/** Every country with its name in a language, in the order of its alphabet. */
export function namesIn(language) {
  if (!sorted.has(language)) {
    const nameIn = (style) => new Intl.DisplayNames(language, { type: 'region', style });
    const [long, short] = [nameIn('long'), nameIn('short')];
    const { compare } = new Intl.Collator(language);
    const all = [...plans.values()].map((plan) => {
      const name = long.of(plan.id);
      // Under UK as well as under United Kingdom.
      return { plan, name, others: [plan.id, short.of(plan.id)].join(' ') };
    });
    sorted.set(
      language,
      all.sort((a, b) => compare(a.name, b.name)),
    );
  }
  return sorted.get(language);
}
