import { enhanceResizable, resizableParts } from './resizable.js';
import { enhanceSidebar } from './sidebar.js';

export const resizableBehaviors = [['[data-fui="resizable"]', enhanceResizable, resizableParts]];
export const sidebarBehaviors = [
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
