import type { BehaviorList } from '../enhance.js';
import { enhanceHeatmap } from '../insights/heatmap.js';

export const heatmapBehaviors: BehaviorList = [
  [
    '[data-fui="heatmap"]',
    enhanceHeatmap,
    ['table:has(> thead):has(> tbody)', '[data-part="scroll"]'],
  ],
];
