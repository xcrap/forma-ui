import { enhanceSelectMenu } from './select-menu.js';
import { enhanceAutocomplete } from './autocomplete.js';
import { enhanceDatePicker } from './date-picker.js';
import { enhanceCalendar } from './calendar.js';
import { enhanceColor } from './color.js';
import { enhanceOtp } from './otp.js';
import { enhancePhone } from './phone.js';
import { enhancePillbox } from './pillbox.js';
import { enhanceTimePicker } from './time-picker.js';
import { enhanceUpload } from './upload.js';
import { enhanceField } from '../validation.js';

/*
  Outside a field, a picker says itself what is wrong with its value: enhanceField does that.
  Plain lists, not made by a function, so a bundler can drop the ones that nobody imports.
*/
export const selectMenuBehaviors = [
  ['[data-ui="select-menu"]', enhanceSelectMenu],
  ['[data-ui="select-menu"]', enhanceField],
];
export const autocompleteBehaviors = [
  ['[data-ui="autocomplete"]', enhanceAutocomplete],
  ['[data-ui="autocomplete"]', enhanceField],
];
export const calendarBehaviors = [
  ['[data-ui="calendar"]', enhanceCalendar],
  ['[data-ui="calendar"]', enhanceField],
];
export const datePickerBehaviors = [
  ['[data-ui="date-picker"]', enhanceDatePicker],
  ['[data-ui="date-picker"]', enhanceField],
];
export const datetimePickerBehaviors = [
  ['[data-ui="datetime-picker"]', enhanceTimePicker],
  ['[data-ui="datetime-picker"]', enhanceField],
];
export const timePickerBehaviors = [
  ['[data-ui="time-picker"]', enhanceTimePicker],
  ['[data-ui="time-picker"]', enhanceField],
];
export const colorPickerBehaviors = [
  ['[data-ui="color-picker"]', enhanceColor],
  ['[data-ui="color-picker"]', enhanceField],
];
export const otpInputBehaviors = [
  ['[data-ui="otp-input"]', enhanceOtp],
  ['[data-ui="otp-input"]', enhanceField],
];
export const phoneInputBehaviors = [
  ['[data-ui="phone-input"]', enhancePhone],
  ['[data-ui="phone-input"]', enhanceField],
];
export const pillboxBehaviors = [
  ['[data-ui="pillbox"]', enhancePillbox],
  ['[data-ui="pillbox"]', enhanceField],
];
export const fileUploadBehaviors = [
  ['[data-ui="file-upload"]', enhanceUpload],
  ['[data-ui="file-upload"]', enhanceField],
];
