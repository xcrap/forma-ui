import type { BehaviorList } from '../enhance.js';
import { enhanceResizable, resizableParts } from './resizable.js';
import { enhanceSidebar } from './sidebar.js';
import { enhanceStepper } from './stepper.js';

export const resizableBehaviors: BehaviorList = [
  ['[data-fui="resizable"]', enhanceResizable, resizableParts],
];
export const stepperBehaviors: BehaviorList = [['[data-fui="stepper"]', enhanceStepper]];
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
