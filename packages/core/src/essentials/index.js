import { enhanceNavbar } from './navbar.js';
import { enhancePagination } from './pagination.js';
import { enhanceSlider } from './slider.js';
import { enhanceToggle } from './toggle.js';

export const navbarBehaviors = [
  ['[data-fui="navbar"]', enhanceNavbar, [':scope > [data-part="trigger"]']],
];
export const paginationBehaviors = [['[data-fui="pagination"]', enhancePagination]];
export const sliderBehaviors = [
  ['[data-fui="slider"]', enhanceSlider, (root) => root.querySelectorAll('input, output')],
];
export const toggleBehaviors = [['button[data-fui="toggle"]', enhanceToggle]];
