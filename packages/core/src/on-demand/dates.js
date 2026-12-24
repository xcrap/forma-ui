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
    '[data-ui="calendar"]',
    enhanceCalendar,
    (root) => [root.querySelector('[data-part="month"]'), ...fields(root)],
  ],
  ['[data-ui="calendar"]', enhanceField],
];
export const datePickerBehaviors = [
  ['[data-ui="date-picker"]', enhanceDatePicker, fields],
  ['[data-ui="date-picker"]', enhanceField],
];
export const datetimePickerBehaviors = [
  ['[data-ui="datetime-picker"]', enhanceTimePicker, fields],
  ['[data-ui="datetime-picker"]', enhanceField],
];
export const timePickerBehaviors = [
  ['[data-ui="time-picker"]', enhanceTimePicker, fields],
  ['[data-ui="time-picker"]', enhanceField],
];
