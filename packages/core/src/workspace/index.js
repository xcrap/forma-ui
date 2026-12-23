import { enhanceResizable } from './resizable.js';
import { enhanceSidebar } from './sidebar.js';
import { enhanceTree } from './tree.js';

export const resizableBehaviors = [['[data-ui="resizable"]', enhanceResizable]];
export const sidebarBehaviors = [['[data-ui="sidebar"]', enhanceSidebar]];
export const treeBehaviors = [['[data-ui="tree"]', enhanceTree]];
