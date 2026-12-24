import { carouselParts, enhanceCarousel } from '../rich/carousel.js';

export const carouselBehaviors = [['[data-fui="carousel"]', enhanceCarousel, carouselParts]];
