import type { BehaviorList } from '../enhance.js';
import { enhanceRolling } from '../insights/rolling-number.js';

// A donut asks for this file as well, so a page has the digits only once.
export { roll } from '../roll.js';

export const rollingNumberBehaviors: BehaviorList = [
  ['[data-fui="rolling-number"]', enhanceRolling],
  ['[data-fui="rolling-text"]', enhanceRolling],
];
