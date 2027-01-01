import type { BehaviorList } from '../enhance.js';
import { enhanceSwipeList } from '../essentials/swipe-list.js';

export const swipeListBehaviors: BehaviorList = [['[data-fui="swipe-list"]', enhanceSwipeList]];
