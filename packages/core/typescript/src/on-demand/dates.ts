import type { BehaviorList } from '../enhance.js';
import { enhanceCalendar } from '../advanced-forms/calendar.js';
import { enhanceDatePicker } from '../advanced-forms/date-picker.js';
import { followFormat } from '../advanced-forms/follow-format.js';
import { enhanceTimePicker } from '../advanced-forms/time-picker.js';
import { enhanceField } from '../validation.js';

/** The fields hold the value, and everything else is drawn from them. A text can stand in front. */
const fields = (root: Element) =>
  root.querySelectorAll<HTMLInputElement>(
    'input:is([type="date"], [type="time"], [type="datetime-local"], [data-part="date-text"])',
  );

// One file for the four, because they share most of their code.
export const calendarBehaviors: BehaviorList = [
  [
    '[data-fui="calendar"]',
    enhanceCalendar,
    (root: HTMLElement) => [
      root.querySelector<HTMLElement>('[data-part="month"]'),
      ...fields(root),
    ],
  ],
  ['[data-fui="calendar"]', followFormat],
  ['[data-fui="calendar"]', enhanceField],
];
export const datePickerBehaviors: BehaviorList = [
  ['[data-fui="date-picker"]', enhanceDatePicker, fields],
  ['[data-fui="date-picker"]', followFormat],
  ['[data-fui="date-picker"]', enhanceField],
];
export const datetimePickerBehaviors: BehaviorList = [
  ['[data-fui="datetime-picker"]', enhanceTimePicker, fields],
  ['[data-fui="datetime-picker"]', followFormat],
  ['[data-fui="datetime-picker"]', enhanceField],
];
export const timePickerBehaviors: BehaviorList = [
  ['[data-fui="time-picker"]', enhanceTimePicker, fields],
  ['[data-fui="time-picker"]', followFormat],
  ['[data-fui="time-picker"]', enhanceField],
];
