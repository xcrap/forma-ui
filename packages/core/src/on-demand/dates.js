import { enhanceCalendar } from '../advanced-forms/calendar.js';
import { enhanceDatePicker } from '../advanced-forms/date-picker.js';
import { enhanceTimePicker } from '../advanced-forms/time-picker.js';
import { enhanceField } from '../validation.js';

// One file for the four, because they share most of their code.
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
