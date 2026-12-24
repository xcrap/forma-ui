import { enhanceChart } from '../rich/chart.js';

export const chartBehaviors = [
  ['[data-fui="chart"]', enhanceChart, ['table', '[data-part="plot"]']],
];
