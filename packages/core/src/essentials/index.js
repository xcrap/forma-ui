import { enhanceNavbar } from './navbar.js';
import { enhancePagination } from './pagination.js';
import { enhanceSlider } from './slider.js';
import { enhanceToggle } from './toggle.js';

export const essentialBehaviors = [
  ['[data-ui="navbar"]', enhanceNavbar],
  ['[data-ui="pagination"]', enhancePagination],
  ['[data-ui="slider"]', enhanceSlider],
  ['button[data-ui="toggle"]', enhanceToggle],
];
