import type { BehaviorList } from '../enhance.js';
export * from './common.js';
import { dialBehaviors as dial } from '../on-demand/dial.js';
import { heatmapBehaviors as heatmap } from '../on-demand/heatmap.js';
import { liveActivityBehaviors as liveActivity } from '../on-demand/live-activity.js';
import { rollingNumberBehaviors as rollingNumber } from '../on-demand/rolling-number.js';
import { timerBehaviors as timer } from '../on-demand/timer.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const dialBehaviors: BehaviorList = dial;
export const heatmapBehaviors: BehaviorList = heatmap;
export const liveActivityBehaviors: BehaviorList = liveActivity;
export const rollingNumberBehaviors: BehaviorList = rollingNumber;
export const timerBehaviors: BehaviorList = timer;
