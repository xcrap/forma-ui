import type { BehaviorList } from '../enhance.js';
import { carouselParts, enhanceCarousel } from '../rich/carousel.js';

export const carouselBehaviors: BehaviorList = [
  ['[data-fui="carousel"]', enhanceCarousel, carouselParts],
];
