import { reference } from './reference';
import { entries } from './registry';

/** Attributes for the whole page or a part of it, and where the theming guide explains them. */
export const pageAttributes: Record<string, string> = {
  'data-theme': 'theming?section=modes',
  'data-look': 'theming?section=looks',
  'data-density': 'theming?section=density',
};

/**
 * Every attribute and event that the reference documents, with the components it belongs to. What
 * explains one comes first. Evaluated at build time, like the variables.
 */
export const attributeOwners: Record<string, string[]> = Object.fromEntries(
  Object.entries(pageAttributes).map(([name, place]) => [name, [place]]),
);
for (const entry of entries) {
  for (const { html } of 'api' in entry ? entry.api : reference[entry.id]) {
    for (const [name] of html.matchAll(/\bdata-(?!fui\b|part\b)[a-z][\w-]*|\bfui:[a-z][a-z-]*/g)) {
      const owners = (attributeOwners[name] ??= []);
      if (!owners.includes(entry.id)) owners.push(entry.id);
    }
  }
}
