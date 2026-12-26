import type { BehaviorList } from '../enhance.js';
import { enhanceChart } from '../rich/chart.js';

export const chartBehaviors: BehaviorList = [
  ['[data-fui="chart"]', enhanceChart, ['table', '[data-part="plot"]']],
];
