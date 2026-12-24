export * from './common.js';
import { carouselBehaviors as carousel } from '../on-demand/carousel.js';
import { chartBehaviors as chart } from '../on-demand/chart.js';
import { commandBehaviors as command } from '../on-demand/command.js';
import { kanbanBehaviors as kanban } from '../on-demand/kanban.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const carouselBehaviors = carousel;
export const chartBehaviors = chart;
export const commandBehaviors = command;
export const kanbanBehaviors = kanban;
