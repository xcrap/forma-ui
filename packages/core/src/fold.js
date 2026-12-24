/** Text to search in: without case and accents, so that "evora" finds "Évora". */
export const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/** The same for the words of many elements, which are folded again only when they have changed. */
export function folder() {
  const known = new WeakMap();
  return (element, words) => {
    let one = known.get(element);
    if (one?.words !== words) known.set(element, (one = { words, folded: fold(words) }));
    return one.folded;
  };
}
