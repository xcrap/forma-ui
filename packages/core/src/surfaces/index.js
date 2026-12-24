import { enhanceAlertDialog } from './alert-dialog.js';
import { enhanceBanner } from './banner.js';
import { enhanceCompare } from './compare.js';
import { enhanceHoverCard } from './hover-card.js';
import { enhanceProgressRing } from './progress.js';

export const alertDialogBehaviors = [['[data-fui="alert-dialog"]', enhanceAlertDialog, ['dialog']]];
export const bannerBehaviors = [['[data-fui="banner"]', enhanceBanner]];
/** Dismissing works as in a banner. */
export const calloutBehaviors = [
  ['[data-fui="callout"]:has(> [data-part="dismiss"])', enhanceBanner],
];
export const compareBehaviors = [
  ['[data-fui="compare"]', enhanceCompare, ['input[type="range"]', '[data-part="frame"]']],
];
export const progressBehaviors = [['progress[data-layout="ring"][value]', enhanceProgressRing]];
export const hoverCardBehaviors = [
  ['[data-fui="hover-card"]', enhanceHoverCard, ['[data-part="surface"]']],
];
