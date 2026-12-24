import * as common from './common.js';
import { enhanceWith, onDemand, prepareWith } from './enhance.js';
import { commandOpenBehavior } from './rich/command-open.js';
export { whenReady } from './enhance.js';
export { notify } from './toast.js';
export { setWords } from './words.js';
export { clearProblem, reportProblems, showProblem, standFor } from './validation.js';

const dates = ['calendar', 'date-picker', 'datetime-picker', 'time-picker'];
const behaviors = [
  ...Object.values(common).flat(),
  commandOpenBehavior,
  onDemand('[data-ui="carousel"]', () => import('./on-demand/carousel.js')),
  onDemand('[data-ui="chart"]', () => import('./on-demand/chart.js')),
  onDemand('[data-ui="color-picker"]', () => import('./on-demand/color-picker.js')),
  onDemand('[data-ui="command"]', () => import('./on-demand/command.js')),
  onDemand('[data-ui="file-upload"]', () => import('./on-demand/file-upload.js')),
  onDemand('[data-ui="heatmap"]', () => import('./on-demand/heatmap.js')),
  onDemand('[data-ui="kanban"]', () => import('./on-demand/kanban.js')),
  onDemand('[data-ui="tree"]', () => import('./on-demand/tree.js')),
  onDemand(dates.map((id) => `[data-ui="${id}"]`).join(), () => import('./on-demand/dates.js')),
];

/**
 * Enhance current and future components under a Document, ShadowRoot or Element.
 * Every caller owns its own cleanup; overlapping roots share mounted behaviors. The code of some
 * components comes a moment later: whenReady() says when all have started.
 */
export function enhance(root = document) {
  return enhanceWith(behaviors, root);
}

/**
 * Fetch the code that the components under a root need, before that root is on the page. Once it is,
 * they all start before it is painted.
 */
export function prepare(root = document) {
  return prepareWith(behaviors, root);
}
