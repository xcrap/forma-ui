import type { BehaviorList } from '../enhance.js';
import { enhanceGallery, galleryParts } from '../rich/gallery.js';
import { enhanceViewer } from '../rich/viewer.js';

export const galleryBehaviors: BehaviorList = [
  ['[data-fui="gallery"]', enhanceGallery, galleryParts],
  ['[data-viewer]:not(a)', enhanceViewer],
];
