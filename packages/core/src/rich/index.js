import { enhanceCarousel } from './carousel.js';
import { enhanceChart } from './chart.js';
import { enhanceCommand } from './command.js';
import { enhanceContext, enhancePopover, enhanceTooltip } from './overlays.js';
import { enhanceComposer } from './composer.js';
import { enhanceEditor } from './editor.js';
import { enhanceKanban } from './kanban.js';

export const richBehaviors = [
  ['[data-ui="carousel"]', enhanceCarousel],
  ['[data-ui="chart"]', enhanceChart],
  ['[data-ui="command"]', enhanceCommand],
  ['[data-ui="context"]', enhanceContext],
  ['[data-ui="composer"]', enhanceComposer],
  ['[data-ui="editor"]', enhanceEditor],
  ['[data-ui="kanban"]', enhanceKanban],
  ['[data-ui="popover"]', enhancePopover],
  ['[data-ui="tooltip"]', enhanceTooltip],
];
