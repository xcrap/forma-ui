import type { BehaviorList } from '../enhance.js';
import { enhanceDial } from '../insights/dial.js';

export const dialBehaviors: BehaviorList = [
  ['[data-fui="dial"]', enhanceDial, ['meter', '[data-part="value"] > b']],
];
