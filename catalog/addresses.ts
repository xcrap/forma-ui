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
  'accessibility',
] as const;
const alone = ['components', 'patterns', 'themes', 'tokens', 'showcase'];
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
      ? '/'
      : alone.includes(route)
        ? `/${route}/`
        : `/${guideIds.some((id) => id === route) ? 'guides' : 'components'}/${route}/`;
  return path + (settings && '?' + settings) + (section ? '#' + section : '');
}

/** The name of the page at a path. An address that is nearly right still gives the right name. */
export function routeIn(path: string) {
  const name = path.split('/').filter(Boolean).at(-1) ?? 'overview';
  return moved[name] ?? name;
}
