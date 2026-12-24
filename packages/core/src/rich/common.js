import { contextParts, enhanceContext, enhancePopover, popoverParts } from './overlays.js';
import { enhanceTooltip } from '../tooltip.js';
import { enhanceComposer } from './composer.js';
import { enhanceEditor } from './editor.js';

export const contextBehaviors = [['[data-ui="context"]', enhanceContext, contextParts]];
export const composerBehaviors = [
  ['[data-ui="composer"]', enhanceComposer, ['[data-part="message"], textarea']],
];
export const editorBehaviors = [
  [
    '[data-ui="editor"]',
    enhanceEditor,
    ['[data-part="document"]', 'textarea[data-part="value"]', '[data-part="toolbar"]'],
  ],
];
export const popoverBehaviors = [['[data-ui="popover"]', enhancePopover, popoverParts]];
export const tooltipBehaviors = [
  ['[data-ui="tooltip"]', enhanceTooltip, ['[role="tooltip"]', '[aria-describedby]']],
];
