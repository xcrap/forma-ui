import type { EntryId } from '../registry';
import type { Lab } from './model';
import { advancedLabs } from './advanced';
import { essentialLabs } from './essentials';
import { primitiveLabs } from './primitives';
import { richLabs } from './rich';

const labs = {
  ...primitiveLabs,
  ...essentialLabs,
  ...advancedLabs,
  ...richLabs,
} satisfies Record<EntryId, Lab>;

export const getLab = (id: EntryId): Lab => labs[id];
