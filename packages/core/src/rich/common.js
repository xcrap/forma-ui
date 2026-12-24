import { enhanceContext, enhancePopover } from './overlays.js';
import { enhanceTooltip } from '../tooltip.js';
import { enhanceComposer } from './composer.js';
import { enhanceEditor } from './editor.js';

export const contextBehaviors = [['[data-ui="context"]', enhanceContext]];
export const composerBehaviors = [['[data-ui="composer"]', enhanceComposer]];
export const editorBehaviors = [['[data-ui="editor"]', enhanceEditor]];
export const popoverBehaviors = [['[data-ui="popover"]', enhancePopover]];
export const tooltipBehaviors = [['[data-ui="tooltip"]', enhanceTooltip]];
