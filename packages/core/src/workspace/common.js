import { enhanceResizable } from './resizable.js';
import { enhanceSidebar } from './sidebar.js';

export const resizableBehaviors = [['[data-ui="resizable"]', enhanceResizable]];
export const sidebarBehaviors = [['[data-ui="sidebar"]', enhanceSidebar]];
