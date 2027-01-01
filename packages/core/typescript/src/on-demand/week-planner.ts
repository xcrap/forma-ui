import type { BehaviorList } from '../enhance.js';
import { enhanceWeekPlanner } from '../rich/week-planner.js';

export const weekPlannerBehaviors: BehaviorList = [
  ['[data-fui="week-planner"]', enhanceWeekPlanner, [':scope > [data-part="columns"]']],
];
