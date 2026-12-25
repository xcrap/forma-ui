import type { EntryId } from '../registry';
import type { Lab } from './model';
import { originalEntries } from '../registry';
import { admin } from '../families/admin';
import { advancedForms } from '../families/advanced-forms';
import { essentials } from '../families/essentials';
import { inputs } from '../families/inputs';
import { insights } from '../families/insights';
import { rich } from '../families/rich';
import { surfaces } from '../families/surfaces';
import { workspace } from '../families/workspace';

type Load = () => Promise<Lab>;

/** Every member of a family has a playground, and they share one file. */
const family = <Id extends EntryId>(
  members: readonly { id: Id }[],
  load: () => Promise<Record<Id, Lab>>,
) => members.map(({ id }): [string, Load] => [id, async () => (await load())[id]]);

const labs = new Map<string, Load>([
  ...family(originalEntries, async () => (await import('./primitives')).primitiveLabs),
  ...family(essentials, async () => (await import('./essentials')).essentialLabs),
  ...family(advancedForms, async () => (await import('./advanced')).advancedLabs),
  ...family(rich, async () => (await import('./rich')).richLabs),
  ...family(workspace, async () => (await import('./workspace')).workspaceLabs),
  ...family(inputs, async () => (await import('./inputs')).inputsLabs),
  ...family(insights, async () => (await import('./insights')).insightsLabs),
  ...family(surfaces, async () => (await import('./surfaces')).surfacesLabs),
  ...family(admin, async () => (await import('./admin')).adminLabs),
]);

export const getLab = (id: string): Promise<Lab> => labs.get(id)!();
