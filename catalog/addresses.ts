/*
  The address of every page: /components/button/, /guides/theming/, /themes/. The build writes a
  file for each, so all of them can be opened, sent and found by a search engine. The scripts of the
  project read this file as it is, so it imports nothing.
*/
export const guideIds = [
  'installation',
  'theming',
  'control',
  'stack',
  'validation',
  'server-html',
  'uploads',
  'accessibility',
] as const;
const alone = ['components', 'guides', 'patterns', 'themes', 'tokens', 'showcase', 'changelog'];

/**
 * Where the site stands on its host: / at the top of a domain, or /forma-ui/ on GitHub Pages. A
 * build takes it from SITE_URL. The scripts of the project, which have no Vite, see the first one.
 */
export const base: string = import.meta.env?.BASE_URL ?? '/';
/** Finds the start of the addresses in a piece of code that lead to one of these folders. */
const startOf = (...folders: string[]) =>
  new RegExp(`(?<=["'\`(,\\s])/(?=(?:${folders.join('|')})(?:/|\\.md)|llms\\.txt)`, 'g');
const pages = startOf(...alone, 'examples', 'release', 'skills');
const library = startOf('forma');

/** The links in a piece of code, from the place where this site starts. */
export const linked = (code: string, top = base) => (top === '/' ? code : code.replace(pages, top));
/**
 * An example as it is drawn here. It asks for its files and for the library from the top of the
 * site, as it will on the site of a reader, so the code to copy stays as it is.
 */
export const placed = (markup: string) =>
  base === '/' ? markup : linked(markup).replace(library, base);
/** The other way round, for code that is written from what has been drawn. */
export const unplaced = (code: string) => (base === '/' ? code : code.replaceAll(base, '/'));
/** Names that pages had before. The components were a part of the start page once. */
const moved: Record<string, string> = {
  modal: 'dialog',
  phone: 'phone-input',
  'overview?section=components': 'components',
};

/**
 * Where a page is. After its name can come what it opens with, and the part of it to go to:
 * button?size=large&section=reference is /components/button/?size=large#reference.
 */
export function addressOf(place: string) {
  const [name, query = ''] = (moved[place] ?? place).split('?');
  const route = moved[name] ?? name;
  const parts = query.split('&').filter(Boolean);
  const section = parts.find((part) => part.startsWith('section='))?.slice('section='.length);
  const settings = parts.filter((part) => !part.startsWith('section=')).join('&');
  const path =
    route === 'overview' || !route
      ? base
      : alone.includes(route)
        ? `${base}${route}/`
        : `${base}${guideIds.some((id) => id === route) ? 'guides' : 'components'}/${route}/`;
  return path + (settings && '?' + settings) + (section ? '#' + section : '');
}

/** The name of the page at a path. An address that is nearly right still gives the right name. */
export function routeIn(path: string) {
  const inside = path.startsWith(base) ? path.slice(base.length) : path;
  const name = inside.split('/').filter(Boolean).at(-1) ?? 'overview';
  return moved[name] ?? name;
}
