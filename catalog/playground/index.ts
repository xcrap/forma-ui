import type { EntryId } from '../registry';
import type { Lab } from './model';
import { advancedLabs } from './advanced';
import { essentialLabs } from './essentials';
import { primitiveLabs } from './primitives';
import { richLabs } from './rich';
import { workspaceLabs } from './workspace';
import { inputsLabs } from './inputs';
import { insightsLabs } from './insights';
import { surfacesLabs } from './surfaces';
import { adminLabs } from './admin';

const labs = {
  ...primitiveLabs,
  ...essentialLabs,
  ...advancedLabs,
  ...richLabs,
  ...workspaceLabs,
  ...inputsLabs,
  ...insightsLabs,
  ...surfacesLabs,
  ...adminLabs,
} satisfies Record<EntryId, Lab>;

export const getLab = (id: EntryId): Lab => labs[id];
