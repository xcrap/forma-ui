import { searchWords } from './search-words';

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
 * its id, then names that begin with the text, names that hold it, and other words for the thing.
 */
function rank(item: Destination, query: string) {
  const text = joined(query);
  const names = [joined(item.name), joined(item.id)];
  if (names[0] === text) return 0;
  if (names.some((name) => name === text || singular(name) === singular(text))) return 1;
  if (names.some((name) => name.startsWith(text))) return 2;
  if (names.some((name) => name.includes(text) || name.includes(singular(text)))) return 3;
  const others = (searchWords[item.id as keyof typeof searchWords] ?? '').split(' ');
  const at = others.findIndex((word) => word.startsWith(text) || word === singular(text));
  // The words of an entry are in order too: "modal" is a dialog before it is an alert dialog.
  if (at >= 0) return 4 + at / 100;
  // Two letters begin a word in nearly every description.
  if (text.length < 3) return Infinity;
  const all = [item.name, item.id, ...others, item.category, item.description].join(' ');
  const words = wordsOf(all).map(singular);
  const every = wordsOf(query).every((asked) =>
    words.some((word) => word.startsWith(asked) || word.startsWith(singular(asked))),
  );
  return every ? 5 : Infinity;
}
/** Only for a text that nothing answers to, so a slip never hides or outranks a real match. */
function guess(item: Destination, query: string) {
  const text = joined(query);
  if (text.length < 4) return Infinity;
  if ([item.name, item.id].some((name) => nearly(text, joined(name)))) return 6;
  const words = [
    ...wordsOf(item.name),
    ...(searchWords[item.id as keyof typeof searchWords] ?? '').split(' '),
  ];
  return words.some((word) => word.length > 3 && nearly(text, word)) ? 7 : Infinity;
}

/** What answers to a text, the closest first. Entries that are equally close keep their order. */
export function find(items: readonly Destination[], query: string) {
  if (!joined(query)) return [];
  for (const measure of [rank, guess]) {
    const found = items
      .map((item) => ({ item, score: measure(item, query) }))
      .filter(({ score }) => Number.isFinite(score))
      .sort((left, right) => left.score - right.score);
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
