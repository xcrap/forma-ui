import { enhanceNumberInput } from './number-input.js';
import { enhancePasswordInput } from './password-input.js';
import { enhanceSegmented } from './segmented.js';

export const numberInputBehaviors = [['[data-ui="number-input"]', enhanceNumberInput]];
export const passwordInputBehaviors = [['[data-ui="password-input"]', enhancePasswordInput]];
export const segmentedBehaviors = [['[data-ui="segmented"]', enhanceSegmented]];
