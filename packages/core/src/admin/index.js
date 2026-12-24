import { enhanceActionBar } from './action-bar.js';
import { enhanceFilterBar } from './filter-bar.js';

export const actionBarBehaviors = [['[data-fui="action-bar"]', enhanceActionBar]];
export const filterBarBehaviors = [
  [
    'form[data-fui="filter-bar"]',
    enhanceFilterBar,
    ['[data-part="more"]', '[data-part="more"] [popover]'],
  ],
];
