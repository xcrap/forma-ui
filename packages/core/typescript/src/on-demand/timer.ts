import type { BehaviorList } from '../enhance.js';
import { enhanceTimer } from '../insights/timer.js';

export const timerBehaviors: BehaviorList = [
  ['[data-fui="timer"]', enhanceTimer, ['[data-part="time"]']],
];
