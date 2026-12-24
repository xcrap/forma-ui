import { enhanceHeatmap } from '../insights/heatmap.js';

export const heatmapBehaviors = [
  [
    '[data-ui="heatmap"]',
    enhanceHeatmap,
    ['table:has(> thead):has(> tbody)', '[data-part="scroll"]'],
  ],
];
