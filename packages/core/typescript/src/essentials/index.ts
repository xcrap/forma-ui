import type { BehaviorList } from '../enhance.js';
import { onDemand } from '../enhance.js';
import { enhanceItemList } from './item-list.js';
import { enhanceNavbar } from './navbar.js';
import { enhancePagination } from './pagination.js';
import { enhanceSlider } from './slider.js';
import { enhanceToggle } from './toggle.js';

export const itemListBehaviors: BehaviorList = [['[data-fui="item-list"]', enhanceItemList]];
export const navbarBehaviors: BehaviorList = [
  ['[data-fui="navbar"]', enhanceNavbar, [':scope > [data-part="trigger"]']],
  /* @__PURE__ */ onDemand(
    '[data-fui="navbar"][data-placement="bottom"][data-appearance="floating"]',
    () => import('./navbar-floating.js'),
  ),
];
export const paginationBehaviors: BehaviorList = [['[data-fui="pagination"]', enhancePagination]];
export const sliderBehaviors: BehaviorList = [
  [
    '[data-fui="slider"]',
    enhanceSlider,
    (root: HTMLElement) =>
      root.querySelectorAll<HTMLInputElement | HTMLOutputElement>('input, output'),
  ],
  // What stands above the line, and fields beside it, come with the first that has them.
  /* @__PURE__ */ onDemand(
    '[data-fui="slider"]:is([data-amounts], [data-input-target])',
    () => import('./slider-amounts.js'),
  ),
];
export const toggleBehaviors: BehaviorList = [['button[data-fui="toggle"]', enhanceToggle]];
