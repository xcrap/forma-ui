import type { BehaviorList } from '../enhance.js';
import { enhanceResizable, resizableParts } from './resizable.js';
import { enhanceSidebar } from './sidebar.js';

export const resizableBehaviors: BehaviorList = [
  ['[data-fui="resizable"]', enhanceResizable, resizableParts],
];
export const sidebarBehaviors: BehaviorList = [
  [
    '[data-fui="sidebar"]',
    enhanceSidebar,
    [
      ':scope > [data-part="panel"]',
      ':scope > [data-part="content"]',
      ':scope > [data-part="panel"] > nav > [data-part="groups"]',
    ],
  ],
];
