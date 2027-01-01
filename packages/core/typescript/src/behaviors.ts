/*
  One list per component, so a bundler keeps only the behaviors an application imports.
  Each pair is a selector and the function that mounts it. Combine lists with enhanceWith().
*/
import type { BehaviorList } from './enhance.js';
import {
  cardPileBehaviors as cardPile,
  cardStackBehaviors as cardStack,
} from './on-demand/card-stack.js';
import { holdButtonBehaviors as holdButton } from './on-demand/hold-button.js';
import { knobBehaviors as knob } from './on-demand/knob.js';
import { rulerBehaviors as ruler } from './on-demand/ruler.js';
import { swipeListBehaviors as swipeList } from './on-demand/swipe-list.js';
import { wheelBehaviors as wheel } from './on-demand/wheel.js';

export { enhanceWith } from './enhance.js';
export * from './common.js';
export * from './advanced-forms/index.js';
export * from './rich/index.js';
export * from './workspace/index.js';
export * from './insights/index.js';
// A constant of this file, for the reason that advanced-forms/index.ts gives.
export const cardPileBehaviors: BehaviorList = cardPile;
export const cardStackBehaviors: BehaviorList = cardStack;
export const holdButtonBehaviors: BehaviorList = holdButton;
export const knobBehaviors: BehaviorList = knob;
export const rulerBehaviors: BehaviorList = ruler;
export const swipeListBehaviors: BehaviorList = swipeList;
export const wheelBehaviors: BehaviorList = wheel;
