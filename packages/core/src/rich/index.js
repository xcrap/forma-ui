import { enhanceCarousel } from './carousel.js';
import { enhanceChart } from './chart.js';
import { enhanceCommand } from './command.js';
import { enhanceContext, enhancePopover } from './overlays.js';
import { enhanceTooltip } from '../tooltip.js';
import { enhanceComposer } from './composer.js';
import { followDialog } from '../dialog.js';
import { enhanceEditor } from './editor.js';
import { enhanceKanban } from './kanban.js';

export const carouselBehaviors = [['[data-ui="carousel"]', enhanceCarousel]];
export const chartBehaviors = [['[data-ui="chart"]', enhanceChart]];
export const commandBehaviors = [
  ['[data-ui="command"]', enhanceCommand],
  ['dialog[data-ui="dialog"]', followDialog],
];
export const contextBehaviors = [['[data-ui="context"]', enhanceContext]];
export const composerBehaviors = [['[data-ui="composer"]', enhanceComposer]];
export const editorBehaviors = [['[data-ui="editor"]', enhanceEditor]];
export const kanbanBehaviors = [['[data-ui="kanban"]', enhanceKanban]];
export const popoverBehaviors = [['[data-ui="popover"]', enhancePopover]];
export const tooltipBehaviors = [['[data-ui="tooltip"]', enhanceTooltip]];
