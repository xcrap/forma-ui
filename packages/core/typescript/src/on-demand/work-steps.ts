import type { BehaviorList } from '../enhance.js';
import { enhanceWorkSteps } from '../rich/work-steps.js';

export const workStepsBehaviors: BehaviorList = [
  [
    '[data-fui="work-steps"]',
    enhanceWorkSteps,
    [':scope > details', ':scope > details > summary > [data-part="label"]'],
  ],
];
