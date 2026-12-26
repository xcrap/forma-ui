import { contextParts, enhanceContext, enhancePopover, popoverParts } from './overlays.js';
import { enhanceTooltip } from '../tooltip.js';
import { enhanceField } from '../validation.js';
import { enhanceComposer } from './composer.js';
import { enhanceEditor } from './editor.js';

export const contextBehaviors = [['[data-fui="context"]', enhanceContext, contextParts]];
export const composerBehaviors = [
  ['[data-fui="composer"]', enhanceComposer, ['[data-part="message"], textarea']],
];
export const editorBehaviors = [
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
export const popoverBehaviors = [['[data-fui="popover"]', enhancePopover, popoverParts]];
export const tooltipBehaviors = [
  ['[data-fui="tooltip"]', enhanceTooltip, ['[role="tooltip"]', '[aria-describedby]']],
];
