import { enhanceAlertDialog } from './alert-dialog.js';
import { enhanceBanner } from './banner.js';
import { enhanceCompare } from './compare.js';
import { enhanceHoverCard } from './hover-card.js';
import { enhanceProgressRing } from './progress.js';

export const alertDialogBehaviors = [['[data-ui="alert-dialog"]', enhanceAlertDialog, ['dialog']]];
export const bannerBehaviors = [['[data-ui="banner"]', enhanceBanner]];
/** Dismissing works as in a banner. */
export const calloutBehaviors = [
  ['[data-ui="callout"]:has(> [data-part="dismiss"])', enhanceBanner],
];
export const compareBehaviors = [
  ['[data-ui="compare"]', enhanceCompare, ['input[type="range"]', '[data-part="frame"]']],
];
export const progressBehaviors = [['progress[data-layout="ring"][value]', enhanceProgressRing]];
export const hoverCardBehaviors = [
  ['[data-ui="hover-card"]', enhanceHoverCard, ['[data-part="surface"]']],
];
