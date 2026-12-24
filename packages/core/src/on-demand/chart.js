import { enhanceChart } from '../rich/chart.js';

export const chartBehaviors = [
  ['[data-ui="chart"]', enhanceChart, ['table', '[data-part="plot"]']],
];
