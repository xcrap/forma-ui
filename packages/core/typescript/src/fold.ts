/**
 * Text to search in: without case and accents, so that "evora" finds "Évora". In a Turkish browser a
 * capital I has a small one without a dot, so both count as the same letter everywhere.
 */
export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı', 'i');

/** The same for the words of many elements, which are folded again only when they have changed. */
export function folder() {
  const known = new WeakMap<Element, { words: string; folded: string }>();
  return (element: Element, words: string) => {
    let one = known.get(element);
    if (one?.words !== words) known.set(element, (one = { words, folded: fold(words) }));
    return one.folded;
  };
}
