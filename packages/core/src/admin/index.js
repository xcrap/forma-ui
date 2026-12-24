import { enhanceActionBar } from './action-bar.js';
import { enhanceFilterBar } from './filter-bar.js';

export const actionBarBehaviors = [['[data-ui="action-bar"]', enhanceActionBar]];
export const filterBarBehaviors = [['form[data-ui="filter-bar"]', enhanceFilterBar]];
