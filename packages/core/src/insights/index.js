import { enhanceHeatmap } from './heatmap.js';
import { enhanceMeterRing } from './meter.js';
import { enhanceTable } from './table.js';

export const heatmapBehaviors = [['[data-ui="heatmap"]', enhanceHeatmap]];
export const meterBehaviors = [
  ['[data-ui="meter"]:is([data-variant="ring"], [data-variant="upright"])', enhanceMeterRing],
];
/** Selection, order, column widths, rows that open and the names of the columns on a phone. */
export const tableBehaviors = [['[data-ui="table"]', enhanceTable]];
