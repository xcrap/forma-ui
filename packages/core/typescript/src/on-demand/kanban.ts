import type { BehaviorList } from '../enhance.js';
import { enhanceKanban } from '../rich/kanban.js';

export const kanbanBehaviors: BehaviorList = [['[data-fui="kanban"]', enhanceKanban]];
