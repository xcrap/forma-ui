import { styling } from './styling';

/** Evaluated at build time. Only shared names and exceptions to the component prefix
 * need space in the browser. The order here puts Field first for its own variables. */
const owners: Record<string, string[]> = {};
for (const [id, variables] of Object.entries(styling)) {
  for (const { name } of variables) (owners[name.slice('--fui-'.length)] ??= []).push(id);
}
export const variableOwners = Object.fromEntries(
  Object.entries(owners).filter(([name, ids]) => ids.length > 1 || !name.startsWith(ids[0] + '-')),
);
