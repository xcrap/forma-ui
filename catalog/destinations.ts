import { guideSections } from './guide-sections';
import { entries, guides, isPattern } from './registry';
import type { Destination } from './search';

const byName = (left: Destination, right: Destination) => left.name.localeCompare(right.name);

/** Every page of the site, in the groups that the sidebar, the menu and the search show. */
export const components: Destination[] = entries.filter((entry) => !isPattern(entry)).sort(byName);
export const patterns: Destination[] = entries.filter(isPattern).sort(byName);
export const pages: Destination[] = guides.map((guide) => ({ ...guide, category: 'Guide' }));
export const everything = [...components, ...pages, ...patterns];

/** The sections of the guides. Only the search lists them. */
export const sections: Destination[] = Object.entries(guideSections).flatMap(([id, names]) => {
  const { name: guide } = guides.find((guide) => guide.id === id)!;
  return Object.entries(names).map(([section, name]) => ({
    id: id + '?section=' + section,
    name,
    category: guide,
    description: 'A part of the guide ' + guide + '.',
  }));
});
