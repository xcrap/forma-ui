import { entries, guides, isPattern } from './registry';
import type { Destination } from './search';

const byName = (left: Destination, right: Destination) => left.name.localeCompare(right.name);

/** Every page of the site, in the groups that the sidebar, the menu and the search show. */
export const components: Destination[] = entries.filter((entry) => !isPattern(entry)).sort(byName);
export const patterns: Destination[] = entries.filter(isPattern).sort(byName);
export const pages: Destination[] = guides.map((guide) => ({ ...guide, category: 'Guide' }));
export const everything = [...components, ...pages, ...patterns];
