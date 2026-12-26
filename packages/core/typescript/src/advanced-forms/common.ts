import type { BehaviorList } from '../enhance.js';
import { enhanceSelectMenu } from './select-menu.js';
import { enhanceAutocomplete } from './autocomplete.js';
import { enhanceOtp } from './otp.js';
import { enhancePillbox } from './pillbox.js';
import { onDemand } from '../enhance.js';
import { enhanceField } from '../validation.js';

/*
  Outside a field, a picker says itself what is wrong with its value: enhanceField does that.
  Plain lists, not made by a function, so a bundler can drop the ones that nobody imports.
*/
export const selectMenuBehaviors: BehaviorList = [
  ['[data-fui="select-menu"]', enhanceSelectMenu, ['select']],
  ['[data-fui="select-menu"]', enhanceField],
];
export const autocompleteBehaviors: BehaviorList = [
  ['[data-fui="autocomplete"]', enhanceAutocomplete, ['input', 'datalist']],
  ['[data-fui="autocomplete"]', enhanceField],
];
export const otpInputBehaviors: BehaviorList = [
  ['[data-fui="otp-input"]', enhanceOtp, ['[data-part="code"] input']],
  ['[data-fui="otp-input"]', enhanceField],
];
export const phoneInputBehaviors: BehaviorList = [
  // The numbers of all countries come with the first field that needs them, also in a bundle.
  /* @__PURE__ */ onDemand('[data-fui="phone-input"]', () => import('./phone.js')),
  ['[data-fui="phone-input"]', enhanceField],
];
export const pillboxBehaviors: BehaviorList = [
  ['[data-fui="pillbox"]', enhancePillbox, ['[data-part="pills"]', '[data-part="choices"]']],
  ['[data-fui="pillbox"]', enhanceField],
];
