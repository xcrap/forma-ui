import type { BehaviorList } from '../enhance.js';
import { enhanceTree } from '../workspace/tree.js';

export const treeBehaviors: BehaviorList = [['[data-fui="tree"]', enhanceTree]];
