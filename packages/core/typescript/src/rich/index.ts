import type { BehaviorList } from '../enhance.js';
export * from './common.js';
import { carouselBehaviors as carousel } from '../on-demand/carousel.js';
import { chartBehaviors as chart } from '../on-demand/chart.js';
import { commandBehaviors as command } from '../on-demand/command.js';
import { galleryBehaviors as gallery } from '../on-demand/gallery.js';
import { kanbanBehaviors as kanban } from '../on-demand/kanban.js';
import { weekPlannerBehaviors as weekPlanner } from '../on-demand/week-planner.js';
import { workStepsBehaviors as workSteps } from '../on-demand/work-steps.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const carouselBehaviors: BehaviorList = carousel;
export const chartBehaviors: BehaviorList = chart;
export const commandBehaviors: BehaviorList = command;
export const galleryBehaviors: BehaviorList = gallery;
export const kanbanBehaviors: BehaviorList = kanban;
export const weekPlannerBehaviors: BehaviorList = weekPlanner;
export const workStepsBehaviors: BehaviorList = workSteps;
