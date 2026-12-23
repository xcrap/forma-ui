import { enhanceAlertDialog } from './alert-dialog.js';
import { enhanceBanner } from './banner.js';
import { enhanceCompare } from './compare.js';
import { enhanceHoverCard } from './hover-card.js';

export const alertDialogBehaviors = [['[data-ui="alert-dialog"]', enhanceAlertDialog]];
export const bannerBehaviors = [['[data-ui="banner"]', enhanceBanner]];
export const compareBehaviors = [['[data-ui="compare"]', enhanceCompare]];
export const hoverCardBehaviors = [['[data-ui="hover-card"]', enhanceHoverCard]];
