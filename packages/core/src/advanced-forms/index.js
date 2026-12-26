export * from './common.js';
import {
  calendarBehaviors as calendar,
  datePickerBehaviors as datePicker,
  datetimePickerBehaviors as datetimePicker,
  timePickerBehaviors as timePicker,
} from '../on-demand/dates.js';
import { colorPickerBehaviors as colorPicker } from '../on-demand/color-picker.js';
import { fileUploadBehaviors as fileUpload } from '../on-demand/file-upload.js';
import { tagsInputBehaviors as tagsInput } from '../on-demand/tags-input.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const calendarBehaviors = calendar;
export const datePickerBehaviors = datePicker;
export const datetimePickerBehaviors = datetimePicker;
export const timePickerBehaviors = timePicker;
export const colorPickerBehaviors = colorPicker;
export const fileUploadBehaviors = fileUpload;
export const tagsInputBehaviors = tagsInput;
