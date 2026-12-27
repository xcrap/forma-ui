import type { BehaviorList } from '../enhance.js';
import { enhanceRolling } from '../insights/rolling-number.js';

export const rollingNumberBehaviors: BehaviorList = [
  ['[data-fui="rolling-number"]', enhanceRolling],
  ['[data-fui="rolling-text"]', enhanceRolling],
];
