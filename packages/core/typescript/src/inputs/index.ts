import type { BehaviorList } from '../enhance.js';
import { watchFade } from '../reveal.js';
import { enhanceField } from '../validation.js';
import { enhanceNumberInput } from './number-input.js';
import { enhancePasswordInput } from './password-input.js';
import { enhanceSegmented } from './segmented.js';
import { enhanceInputGroup } from './text.js';

/** Outside a field or a row of settings, it says itself what is wrong with the number. */
export const numberInputBehaviors: BehaviorList = [
  [
    '[data-fui="number-input"]',
    enhanceNumberInput,
    [
      ':scope > input[type="number"]',
      ':scope > [data-part="increment"]',
      ':scope > [data-part="decrement"]',
    ],
  ],
  ['[data-fui="number-input"]', enhanceField],
];
export const passwordInputBehaviors: BehaviorList = [
  ['[data-fui="password-input"]', enhancePasswordInput, ['input', '[data-part="reveal"]']],
];
export const buttonGroupBehaviors: BehaviorList = [
  ['[data-fui="button-group"]:not([data-orientation="vertical"])', (row) => watchFade(row)],
];
/** Outside a field, both groups of radios say themselves that a choice is missing. */
export const segmentedBehaviors: BehaviorList = [
  ['[data-fui="segmented"]', enhanceSegmented, ['[data-part="track"]']],
  ['[data-fui="segmented"]', enhanceField],
];
export const ratingBehaviors: BehaviorList = [['fieldset[data-fui="rating"]', enhanceField]];
export const inputGroupBehaviors: BehaviorList = [
  ['[data-fui="input-group"]', enhanceInputGroup, ['input']],
];
