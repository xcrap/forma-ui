import type { BehaviorList } from '../enhance.js';
import { enhanceContentsRail } from '../workspace/contents-rail.js';

export const contentsRailBehaviors: BehaviorList = [
  ['[data-fui="contents-rail"]', enhanceContentsRail, [':scope > ol:not([data-made])']],
];
