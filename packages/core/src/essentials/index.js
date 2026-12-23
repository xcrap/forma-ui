import { enhanceNavbar } from './navbar.js';
import { enhancePagination } from './pagination.js';
import { enhanceSlider } from './slider.js';
import { enhanceToggle } from './toggle.js';

export const navbarBehaviors = [['[data-ui="navbar"]', enhanceNavbar]];
export const paginationBehaviors = [['[data-ui="pagination"]', enhancePagination]];
export const sliderBehaviors = [['[data-ui="slider"]', enhanceSlider]];
export const toggleBehaviors = [['button[data-ui="toggle"]', enhanceToggle]];
