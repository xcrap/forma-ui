import type { BehaviorList } from '../enhance.js';
import { enhanceActionBar } from './action-bar.js';
import { enhanceFilterBar } from './filter-bar.js';

export const actionBarBehaviors: BehaviorList = [['[data-fui="action-bar"]', enhanceActionBar]];
export const filterBarBehaviors: BehaviorList = [
  [
    'form[data-fui="filter-bar"]',
    enhanceFilterBar,
    ['[data-part="more"]', '[data-part="more"] [popover]'],
  ],
];
