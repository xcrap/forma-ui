import { enhanceCalendar } from '../advanced-forms/calendar.js';
import { enhanceDatePicker } from '../advanced-forms/date-picker.js';
import { enhanceTimePicker } from '../advanced-forms/time-picker.js';
import { enhanceField } from '../validation.js';

/** The fields hold the value, and everything else is drawn from them. */
const fields = (root) =>
  root.querySelectorAll('input[type="date"], input[type="time"], input[type="datetime-local"]');

// One file for the four, because they share most of their code.
export const calendarBehaviors = [
  [
    '[data-fui="calendar"]',
    enhanceCalendar,
    (root) => [root.querySelector('[data-part="month"]'), ...fields(root)],
  ],
  ['[data-fui="calendar"]', enhanceField],
];
export const datePickerBehaviors = [
  ['[data-fui="date-picker"]', enhanceDatePicker, fields],
  ['[data-fui="date-picker"]', enhanceField],
];
export const datetimePickerBehaviors = [
  ['[data-fui="datetime-picker"]', enhanceTimePicker, fields],
  ['[data-fui="datetime-picker"]', enhanceField],
];
export const timePickerBehaviors = [
  ['[data-fui="time-picker"]', enhanceTimePicker, fields],
  ['[data-fui="time-picker"]', enhanceField],
];
