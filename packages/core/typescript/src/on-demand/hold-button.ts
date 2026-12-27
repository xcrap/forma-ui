import type { BehaviorList } from '../enhance.js';
import { enhanceHoldButton } from '../essentials/hold-button.js';

export const holdButtonBehaviors: BehaviorList = [
  ['[data-fui="hold-button"]', enhanceHoldButton, [':scope > [data-part="words"]']],
];
