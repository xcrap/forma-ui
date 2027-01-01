import { enhanceWheel } from '../advanced-forms/wheel.js';
import type { BehaviorList } from '../enhance.js';
import { enhanceField } from '../validation.js';

export const wheelBehaviors: BehaviorList = [
  ['[data-fui="wheel"]', enhanceWheel, [':scope > label > select']],
  ['[data-fui="wheel"]', enhanceField],
];
