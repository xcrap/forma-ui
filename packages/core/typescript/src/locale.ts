/** The closest lang around an element, also the one outside its shadow root. */
export function langOf(element: Element): string {
  const holder = element.closest<HTMLElement>('[lang]');
  if (holder) return holder.lang;
  const { host } = element.getRootNode() as Node & { host?: Element };
  // The host of a link that is not on the page is a part of its address.
  return host?.closest ? langOf(host) : '';
}

/**
 * The language to write an element's dates and numbers in: its own data-locale, then the closest
 * lang. A tag that Intl refuses gives undefined, which Intl reads as the visitor's own language.
 */
export function localeOf(element: HTMLElement): string | undefined {
  const tag = element.dataset.locale || langOf(element);
  try {
    // Server templates often write en_US.
    return Intl.getCanonicalLocales(tag.replaceAll('_', '-'))[0];
  } catch {
    return undefined;
  }
}
