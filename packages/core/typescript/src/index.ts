import * as common from './common.js';
import { enhanceWith, onDemand, prepareWith } from './enhance.js';
import { guardHold } from './essentials/hold-guard.js';
import { commandOpenBehavior } from './rich/command-open.js';
export { whenReady } from './enhance.js';
export { contextOf } from './rich/overlays.js';
export { copyText } from './copy.js';
export { notify } from './toast.js';
export { setWords } from './words.js';
export { clearProblem, reportProblems, showProblem, standFor } from './validation.js';

const dates = ['calendar', 'date-picker', 'datetime-picker', 'time-picker'];
const behaviors = [
  ...Object.values(common).flat(),
  commandOpenBehavior,
  onDemand(
    '[data-fui="card-stack"], [data-fui="card-pile"]',
    () => import('./on-demand/card-stack.js'),
  ),
  onDemand('[data-fui="carousel"]', () => import('./on-demand/carousel.js')),
  onDemand('[data-fui="chart"]', () => import('./on-demand/chart.js')),
  onDemand('[data-fui="color-picker"]', () => import('./on-demand/color-picker.js')),
  onDemand('[data-fui="command"]', () => import('./on-demand/command.js')),
  onDemand('[data-fui="contents-rail"]', () => import('./on-demand/contents-rail.js')),
  onDemand('[data-fui="dial"]', () => import('./on-demand/dial.js')),
  onDemand('[data-fui="file-upload"]', () => import('./on-demand/file-upload.js')),
  onDemand('[data-fui="gallery"], [data-viewer]:not(a)', () => import('./on-demand/gallery.js')),
  onDemand('[data-fui="heatmap"]', () => import('./on-demand/heatmap.js')),
  ['[data-fui="hold-button"]', guardHold] as const,
  onDemand('[data-fui="hold-button"]', () => import('./on-demand/hold-button.js')),
  onDemand('[data-fui="kanban"]', () => import('./on-demand/kanban.js')),
  onDemand('[data-fui="knob"]', () => import('./on-demand/knob.js')),
  onDemand('[data-fui="live-activity"]', () => import('./on-demand/live-activity.js')),
  onDemand('[data-fui="rolling-number"], [data-fui="rolling-text"]', async () => {
    const { rollingNumberBehaviors } = await import('./on-demand/rolling-number.js');
    return { rollingNumberBehaviors };
  }),
  onDemand('[data-fui="ruler"]', () => import('./on-demand/ruler.js')),
  onDemand('[data-fui="swipe-list"]', () => import('./on-demand/swipe-list.js')),
  onDemand('[data-fui="signature"]', () => import('./on-demand/signature.js')),
  onDemand('[data-fui="tags-input"]', () => import('./on-demand/tags-input.js')),
  onDemand('[data-fui="timer"]', () => import('./on-demand/timer.js')),
  onDemand('[data-fui="tree"]', () => import('./on-demand/tree.js')),
  onDemand('[data-fui="week-planner"]', () => import('./on-demand/week-planner.js')),
  onDemand('[data-fui="wheel"]', () => import('./on-demand/wheel.js')),
  onDemand(dates.map((id) => `[data-fui="${id}"]`).join(), () => import('./on-demand/dates.js')),
  onDemand('[data-fui="work-steps"]', () => import('./on-demand/work-steps.js')),
];

/**
 * Enhance current and future components under a Document, ShadowRoot or Element.
 * Every caller owns its own cleanup; overlapping roots share mounted behaviors. The code of some
 * components comes a moment later: whenReady() says when all have started.
 */
export function enhance(root: Document | Element | ShadowRoot = document) {
  return enhanceWith(behaviors, root);
}

/**
 * Fetch the code that the components under a root need, before that root is on the page. Once it is,
 * they all start before it is painted.
 */
export function prepare(root: Document | DocumentFragment | Element = document) {
  return prepareWith(behaviors, root);
}
