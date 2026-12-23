import { enhanceHeatmap } from './heatmap.js';
import { enhanceMeterRing } from './meter.js';

export const heatmapBehaviors = [['[data-ui="heatmap"]', enhanceHeatmap]];
export const meterBehaviors = [['[data-ui="meter"][data-variant="ring"]', enhanceMeterRing]];
