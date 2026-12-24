import { enhanceSelectMenu } from './select-menu.js';
import { enhanceAutocomplete } from './autocomplete.js';
import { enhanceOtp } from './otp.js';
import { enhancePhone } from './phone.js';
import { enhancePillbox } from './pillbox.js';
import { enhanceField } from '../validation.js';

/*
  Outside a field, a picker says itself what is wrong with its value: enhanceField does that.
  Plain lists, not made by a function, so a bundler can drop the ones that nobody imports.
*/
export const selectMenuBehaviors = [
  ['[data-fui="select-menu"]', enhanceSelectMenu, ['select']],
  ['[data-fui="select-menu"]', enhanceField],
];
export const autocompleteBehaviors = [
  ['[data-fui="autocomplete"]', enhanceAutocomplete, ['input', 'datalist']],
  ['[data-fui="autocomplete"]', enhanceField],
];
export const otpInputBehaviors = [
  ['[data-fui="otp-input"]', enhanceOtp, ['[data-part="code"] input']],
  ['[data-fui="otp-input"]', enhanceField],
];
export const phoneInputBehaviors = [
  ['[data-fui="phone-input"]', enhancePhone, ['input[type="tel"]', 'select']],
  ['[data-fui="phone-input"]', enhanceField],
];
export const pillboxBehaviors = [
  ['[data-fui="pillbox"]', enhancePillbox, ['[data-part="pills"]', '[data-part="choices"]']],
  ['[data-fui="pillbox"]', enhanceField],
];
