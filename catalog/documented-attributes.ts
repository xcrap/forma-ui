import { reference } from './reference';
import { entries } from './registry';

/**
 * Every attribute and event that the reference documents, with the components it belongs to.
 * Evaluated at build time, like the variables.
 */
export const attributeOwners: Record<string, string[]> = {};
for (const entry of entries) {
  for (const { html } of 'api' in entry ? entry.api : reference[entry.id]) {
    for (const [name] of html.matchAll(/\bdata-(?!fui\b|part\b)[a-z][\w-]*|\bfui:[a-z][a-z-]*/g)) {
      const owners = (attributeOwners[name] ??= []);
      if (!owners.includes(entry.id)) owners.push(entry.id);
    }
  }
}
