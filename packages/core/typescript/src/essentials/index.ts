import type { BehaviorList } from '../enhance.js';
import { enhanceNavbar } from './navbar.js';
import { enhancePagination } from './pagination.js';
import { enhanceSlider } from './slider.js';
import { enhanceToggle } from './toggle.js';

export const navbarBehaviors: BehaviorList = [
  ['[data-fui="navbar"]', enhanceNavbar, [':scope > [data-part="trigger"]']],
];
export const paginationBehaviors: BehaviorList = [['[data-fui="pagination"]', enhancePagination]];
export const sliderBehaviors: BehaviorList = [
  [
    '[data-fui="slider"]',
    enhanceSlider,
    (root: HTMLElement) =>
      root.querySelectorAll<HTMLInputElement | HTMLOutputElement>('input, output'),
  ],
];
export const toggleBehaviors: BehaviorList = [['button[data-fui="toggle"]', enhanceToggle]];
