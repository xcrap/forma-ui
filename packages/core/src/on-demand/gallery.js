import { enhanceGallery, galleryParts } from '../rich/gallery.js';
import { enhanceViewer } from '../rich/viewer.js';

export const galleryBehaviors = [
  ['[data-fui="gallery"]', enhanceGallery, galleryParts],
  ['[data-viewer]:not(a)', enhanceViewer],
];
