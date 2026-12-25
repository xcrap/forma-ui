import { reference } from './reference';
import { entries } from './registry';

/** Every attribute that the reference documents. Evaluated at build time, like the variables. */
export const documentedAttributes: string[] = [
  ...new Set(
    entries.flatMap((entry) =>
      ('api' in entry ? entry.api : reference[entry.id]).flatMap(
        ({ html }) => html.match(/data-[\w-]+/g) ?? [],
      ),
    ),
  ),
];
