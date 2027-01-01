import type { BehaviorList } from '../enhance.js';
import { enhanceRuler } from '../essentials/ruler.js';

export const rulerBehaviors: BehaviorList = [
  ['[data-fui="ruler"]', enhanceRuler, ['input[type="range"]', ':scope > output']],
];
