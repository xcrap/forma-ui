import type { BehaviorList } from '../enhance.js';
import { contextParts, enhanceContext, enhancePopover, popoverParts } from './overlays.js';
import { enhanceTooltip } from '../tooltip.js';
import { enhanceField } from '../validation.js';
import { enhanceComposer } from './composer.js';
import { enhanceEditor } from './editor.js';

export const contextBehaviors: BehaviorList = [
  ['[data-fui="context"]', enhanceContext, contextParts],
];
export const composerBehaviors: BehaviorList = [
  ['[data-fui="composer"]', enhanceComposer, ['[data-part="message"], textarea']],
];
export const editorBehaviors: BehaviorList = [
  [
    '[data-fui="editor"]',
    enhanceEditor,
    [
      '[data-part="document"]',
      'textarea[data-part="value"]',
      '[data-part="toolbar"]',
      ':scope > [data-part="formats"]',
    ],
  ],
  // Outside a field it says itself that it is empty.
  ['[data-fui="editor"]', enhanceField],
];
export const popoverBehaviors: BehaviorList = [
  ['[data-fui="popover"]', enhancePopover, popoverParts],
];
export const tooltipBehaviors: BehaviorList = [
  ['[data-fui="tooltip"]', enhanceTooltip, ['[role="tooltip"]', '[aria-describedby]']],
];
