import type { BehaviorList } from '../enhance.js';
import { enhanceCardPile } from '../surfaces/card-pile.js';
import { enhanceCardStack } from '../surfaces/card-stack.js';

export const cardStackBehaviors: BehaviorList = [['[data-fui="card-stack"]', enhanceCardStack]];
export const cardPileBehaviors: BehaviorList = [
  ['[data-fui="card-pile"]', enhanceCardPile, [':scope > ul', ':scope > summary']],
];
