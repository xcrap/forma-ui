import type { BehaviorList } from './enhance.js';

export { enhanceWith, type Behavior, type BehaviorList } from './enhance.js';
export type { ContextAbout, FormaEventMap, PlannerChange, PlannerEvent } from './events.js';
export * from './advanced-forms/index.js';
export * from './rich/index.js';
export * from './essentials/index.js';
export * from './workspace/index.js';
export * from './inputs/index.js';
export * from './insights/index.js';
export * from './surfaces/index.js';
export * from './admin/index.js';

/** In-page validation for every `data-fui="field"`, and for a radio group on its own. */
export const fieldBehaviors: BehaviorList;
/** Hints for the icon buttons of a toolbar with `data-tips`. */
export const tipsBehaviors: BehaviorList;
export const tabsBehaviors: BehaviorList;
/** The initials of an avatar when its picture cannot be shown. */
export const avatarBehaviors: BehaviorList;
export const accordionBehaviors: BehaviorList;
export const dropdownBehaviors: BehaviorList;
export const filePickerBehaviors: BehaviorList;
/** A form or a button with `data-busy="auto"`, which is busy while its work runs. */
export const busyBehaviors: BehaviorList;
/** A button with `data-copy` or `data-copy-from`. */
export const copyBehaviors: BehaviorList;
/** Cards that lie on each other, one of them in front. */
export const cardStackBehaviors: BehaviorList;
/** Notices that lie on each other and fan out. */
export const cardPileBehaviors: BehaviorList;
/** A button that has to be held, or pressed twice. */
export const holdButtonBehaviors: BehaviorList;
/** A dial around a range. */
export const knobBehaviors: BehaviorList;
/** A scale around a range that slides under one needle. */
export const rulerBehaviors: BehaviorList;
/** Rows that can be pulled aside to show what can be done with them. */
export const swipeListBehaviors: BehaviorList;
/** Drums around the selects of a fieldset. */
export const wheelBehaviors: BehaviorList;
export const toastBehaviors: BehaviorList;
export const dialogBehaviors: BehaviorList;
