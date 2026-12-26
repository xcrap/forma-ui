import type { BehaviorList } from '../enhance.js';
import { enhanceMeterRing } from './meter.js';
import { enhanceTable, enhanceTableScroll } from './table.js';

export const meterBehaviors: BehaviorList = [
  [
    '[data-fui="meter"]:is([data-variant="ring"], [data-variant="upright"])',
    enhanceMeterRing,
    ['meter'],
  ],
];
/** Selection, order, column widths, rows that open, the names of the columns on a phone, scrolling. */
export const tableBehaviors: BehaviorList = [
  ['[data-fui="table"]', enhanceTable],
  [
    '[data-fui="table-scroll"]',
    enhanceTableScroll,
    (frame: HTMLElement) => frame.querySelectorAll<HTMLElement>(':scope > :not([data-made])'),
  ],
];
