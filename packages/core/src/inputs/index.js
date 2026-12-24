import { enhanceField } from '../validation.js';
import { enhanceNumberInput } from './number-input.js';
import { enhancePasswordInput } from './password-input.js';
import { enhanceSegmented } from './segmented.js';
import { enhanceInputGroup } from './text.js';

/** Outside a field or a row of settings, it says itself what is wrong with the number. */
export const numberInputBehaviors = [
  ['[data-ui="number-input"]', enhanceNumberInput],
  ['[data-ui="number-input"]', enhanceField],
];
export const passwordInputBehaviors = [['[data-ui="password-input"]', enhancePasswordInput]];
/** Outside a field, both groups of radios say themselves that a choice is missing. */
export const segmentedBehaviors = [
  ['[data-ui="segmented"]', enhanceSegmented],
  ['[data-ui="segmented"]', enhanceField],
];
export const ratingBehaviors = [['fieldset[data-ui="rating"]', enhanceField]];
export const inputGroupBehaviors = [['[data-ui="input-group"]', enhanceInputGroup]];
