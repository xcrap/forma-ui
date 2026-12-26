import { attributeOwners } from './documented-attributes';
import { allExportsFor } from './exports';
import { searchWords } from './search-words';
import { variableOwners } from './variable-owners';

export type Destination = { id: string; name: string; category: string; description: string };

/** date-picker, DatePicker and "date picker" are one name. */
const joined = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const singular = (word: string) =>
  word.length < 4 || word.endsWith('ss')
    ? word
    : word
        .replace(/ies$/, 'y')
        .replace(/(ch|sh|x|s)es$/, '$1')
        .replace(/s$/, '');

/** "Title of a table" asks for a table title. */
const fillers = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'the', 'to', 'with']);

/** Everything else that a page answers to: other names for the thing, and what React calls it. */
const othersOf = (id: string) => [
  ...(searchWords[id as keyof typeof searchWords]?.split(' ') ?? []),
  ...allExportsFor(id).map(joined),
];

/** One letter wrong, missing, extra or swapped with the next. */
function oneSlip(typed: string, meant: string) {
  if (Math.abs(typed.length - meant.length) > 1) return false;
  let start = 0;
  while (start < typed.length && typed[start] === meant[start]) start++;
  const rest = typed.slice(start);
  const other = meant.slice(start);
  return (
    rest.slice(1) === other.slice(1) ||
    rest.slice(1) === other ||
    rest === other.slice(1) ||
    (rest[0] === other[1] && rest[1] === other[0] && rest.slice(2) === other.slice(2))
  );
}
/** The same for a name that is still being typed. */
const nearly = (typed: string, meant: string) =>
  [-1, 0, 1].some((extra) => oneSlip(typed, meant.slice(0, typed.length + extra)));

/**
 * How close an entry is to what was typed, 0 the closest. An exact name always comes first, then
 * its id, names that begin with the text, the other word that most people use, names with a word
 * that begins with the text, and other words for the thing.
 */
function rank(item: Destination, query: string) {
  const text = joined(query);
  // A section of a guide goes by its own id, not by that of the guide.
  const [page, section] = item.id.split('?section=');
  const names = [joined(item.name), joined(section ?? page)];
  if (names[0] === text) return 0;
  if (names.some((name) => name === text || singular(name) === singular(text))) return 1;
  if (names.some((name) => name.startsWith(text))) return 2;
  const others = othersOf(item.id);
  // A menu is a dropdown here, before it is the menu of something else.
  if (others[0] === text || others[0] === singular(text)) return 2.5;
  const parts = [item.name, section ?? page].map(wordsOf);
  // "picker" and "date pick" begin at a word. In "css reset" there is no "ssr".
  const begins = (asked: string) =>
    parts.some((words) => words.some((_, at) => words.slice(at).join('').startsWith(asked)));
  if (begins(text) || begins(singular(text))) return 3;
  const at = others.findIndex((word) => word.startsWith(text) || word === singular(text));
  // The words of an entry are in order too: "modal" is a dialog before it is an alert dialog.
  if (at >= 0) return 4 + at / 100;
  // Two letters begin a word in nearly every description.
  if (text.length < 3) return Infinity;
  const about = section ? [] : [item.id, item.category, item.description];
  const all = [item.name, ...others, ...about].join(' ');
  const words = wordsOf(all).map(singular);
  const telling = wordsOf(query).filter((word) => !fillers.has(word));
  const every = telling.every((asked) =>
    words.some((word) => word.startsWith(asked) || word.startsWith(singular(asked))),
  );
  if (every && telling.length) return 5;
  return parts.flat().some((word) => word.includes(text)) ? 6 : Infinity;
}
/** Only for a text that nothing answers to, so a slip never hides or outranks a real match. */
function guess(item: Destination, query: string) {
  const text = joined(query);
  // Too short a word is close to many others: "font" to "context", "vite" to "item".
  if (text.length < 5) return Infinity;
  if ([item.name, item.id].some((name) => nearly(text, joined(name)))) return 7;
  const words = [...wordsOf(item.name), ...othersOf(item.id)];
  return words.some((word) => word.length > 4 && nearly(text, word)) ? 8 : Infinity;
}

/** Shared and irregular names come from the style reference. Otherwise prefer the longest
 * component prefix (button-group before button), even while a variable is being typed. */
function ownersOf(items: readonly Destination[], variable: string) {
  const own = Object.hasOwn(variableOwners, variable)
    ? variableOwners[variable].flatMap((owner) => items.filter(({ id }) => id === owner))
    : items
        .filter(({ id }) => variable.startsWith(id + '-'))
        .sort((a, b) => b.id.length - a.id.length)
        .slice(0, 1);
  const found = own.length ? own : items.filter(({ id }) => id === 'tokens');
  return found.map((item) => ({ item, score: 1 }));
}

/** The components that document an attribute or an event, even while its name is being typed. */
function documenting(items: readonly Destination[], asked: string) {
  const [, name] = asked.match(/^\W*((?:data-|fui:)[a-z][a-z-]+)/) ?? [];
  if (!name) return [];
  const owners = Object.keys(attributeOwners)
    .filter((other) => other.startsWith(name))
    .sort((left, right) => left.length - right.length)
    .flatMap((other) => attributeOwners[other]);
  return [...new Set(attributeOwners[name] ?? owners)].flatMap((owner) =>
    items.filter(({ id }) => id === owner).map((item) => ({ item, score: 1 })),
  );
}

/** What answers to a text, the closest first. Entries that are equally close keep their order. */
export function find(items: readonly Destination[], asked: string) {
  if (!joined(asked)) return [];
  const [, variable] = asked.match(/^\s*--fui-(.*)/) ?? [];
  if (variable !== undefined) return ownersOf(items, variable.trim());
  const documented = documenting(items, asked);
  // An attribute that was copied from a source: data-density, data-fui="button".
  const query = asked.replace(/^\s*data-(fui=)?(?=.*\w)/, '');
  for (const measure of [rank, guess]) {
    const found = items
      .map((item) => ({ item, score: measure(item, query) }))
      .filter(({ score }) => Number.isFinite(score))
      .sort((left, right) => left.score - right.score);
    if (documented.length) {
      const others = found.filter(({ item }) => !documented.some((other) => other.item === item));
      // The part of a guide that is about just this, such as density, tells more than a component.
      const guide = others.filter(({ item, score }) => score < 2 && item.id.includes('?section='));
      return [...guide, ...documented, ...others.filter((other) => !guide.includes(other))];
    }
    if (found.length) return found;
  }
  return [];
}

/** Examples whose own name answers. The name of their component alone is not enough to list them. */
export function findExamples(items: readonly Destination[], query: string) {
  const asked = wordsOf(query);
  if (joined(query).length < 3) return [];
  return items
    .map((item) => {
      const own = wordsOf(item.name);
      const all = [...own, ...wordsOf(item.category)];
      const holds = (words: string[]) => (word: string) =>
        words.some((other) => other.startsWith(word) || other.startsWith(singular(word)));
      return { item, own: asked.filter(holds(own)).length, all: asked.every(holds(all)) };
    })
    .filter(({ own, all }) => own && all)
    .sort((left, right) => right.own - left.own)
    .map(({ item }) => item);
}
