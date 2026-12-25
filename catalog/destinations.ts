import { guideSections } from './guide-sections';
import { recipes } from './recipes';
import { entries, guides, isPattern } from './registry';
import type { Destination } from './search';

const byName = (left: Destination, right: Destination) => left.name.localeCompare(right.name);

/** Every page of the site, in the groups that the sidebar, the menu and the search show. */
export const components: Destination[] = entries.filter((entry) => !isPattern(entry)).sort(byName);
export const patterns: Destination[] = entries.filter(isPattern).sort(byName);
export const pages: Destination[] = guides.map((guide) => ({ ...guide, category: 'Guide' }));
export const everything = [...components, ...pages, ...patterns];

const guideParts = Object.entries(guideSections).flatMap(([id, names]) => {
  const { name: guide } = guides.find((guide) => guide.id === id)!;
  return Object.entries(names).map(([section, name]) => ({
    id: id + '?section=' + section,
    name,
    category: guide,
    description: 'A part of the guide ' + guide + '.',
  }));
});
const patternParts = recipes.map(({ id, name, text }) => ({
  id: 'patterns?section=' + id,
  name,
  category: 'Patterns',
  description: text,
}));
/** The sections of the guides, and each pattern. Only the search lists them. */
export const sections: Destination[] = [...guideParts, ...patternParts];
