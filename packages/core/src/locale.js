/**
 * The language to write an element's dates and numbers in: its own data-locale, then the closest
 * lang. A tag that Intl refuses gives undefined, which Intl reads as the visitor's own language.
 */
export function localeOf(element) {
  const tag = element.dataset.locale || element.closest('[lang]')?.lang || '';
  try {
    // Server templates often write en_US.
    return Intl.getCanonicalLocales(tag.replaceAll('_', '-'))[0];
  } catch {
    return undefined;
  }
}
