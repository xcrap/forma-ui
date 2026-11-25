import { enhanceSelectMenu } from './select-menu.js';
import { enhanceAutocomplete } from './autocomplete.js';
import { enhanceDatePicker } from './date-picker.js';
import { enhanceCalendar } from './calendar.js';
import { enhanceColor } from './color.js';
import { enhanceOtp } from './otp.js';
import { enhancePhone } from './phone.js';
import { enhancePillbox } from './pillbox.js';
import { enhanceRange } from './shared.js';
import { enhanceUpload } from './upload.js';

export const advancedFormBehaviors = [
  ['[data-ui="select-menu"]', enhanceSelectMenu],
  ['[data-ui="autocomplete"]', enhanceAutocomplete],
  ['[data-ui="calendar"]', enhanceCalendar],
  ['[data-ui="date-picker"]', enhanceDatePicker],
  ['[data-ui="datetime-picker"]', enhanceRange],
  ['[data-ui="time-picker"]', enhanceRange],
  ['[data-ui="color-picker"]', enhanceColor],
  ['[data-ui="otp-input"]', enhanceOtp],
  ['[data-ui="phone-input"]', enhancePhone],
  ['[data-ui="pillbox"]', enhancePillbox],
  ['[data-ui="file-upload"]', enhanceUpload],
];
