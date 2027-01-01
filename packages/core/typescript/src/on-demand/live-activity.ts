import type { BehaviorList } from '../enhance.js';
import { enhanceLiveActivity } from '../insights/live-activity.js';

export const liveActivityBehaviors: BehaviorList = [
  ['[data-fui="live-activity"]', enhanceLiveActivity],
];
