import { enhanceMeterRing } from './meter.js';
import { enhanceTable, enhanceTableScroll } from './table.js';

export const meterBehaviors = [
  [
    '[data-ui="meter"]:is([data-variant="ring"], [data-variant="upright"])',
    enhanceMeterRing,
    ['meter'],
  ],
];
/** Selection, order, column widths, rows that open, the names of the columns on a phone, scrolling. */
export const tableBehaviors = [
  ['[data-ui="table"]', enhanceTable],
  [
    '[data-ui="table-scroll"]',
    enhanceTableScroll,
    (frame) => frame.querySelectorAll(':scope > :not([data-made])'),
  ],
];
