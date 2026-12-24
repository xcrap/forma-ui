import { carouselParts, enhanceCarousel } from '../rich/carousel.js';

export const carouselBehaviors = [['[data-ui="carousel"]', enhanceCarousel, carouselParts]];
