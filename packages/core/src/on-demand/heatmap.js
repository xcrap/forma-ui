import { enhanceHeatmap } from '../insights/heatmap.js';

export const heatmapBehaviors = [
  [
    '[data-fui="heatmap"]',
    enhanceHeatmap,
    ['table:has(> thead):has(> tbody)', '[data-part="scroll"]'],
  ],
];
