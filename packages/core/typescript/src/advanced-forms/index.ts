import type { BehaviorList } from '../enhance.js';
export * from './common.js';
import {
  calendarBehaviors as calendar,
  datePickerBehaviors as datePicker,
  datetimePickerBehaviors as datetimePicker,
  timePickerBehaviors as timePicker,
} from '../on-demand/dates.js';
import { colorPickerBehaviors as colorPicker } from '../on-demand/color-picker.js';
import { fileUploadBehaviors as fileUpload } from '../on-demand/file-upload.js';
import { signatureBehaviors as signature } from '../on-demand/signature.js';
import { tagsInputBehaviors as tagsInput } from '../on-demand/tags-input.js';

// Constants of this file and not `export *`. An app can load a part on demand as well, and then esbuild
// without code splitting leaves out what this file only passes on.
export const calendarBehaviors: BehaviorList = calendar;
export const datePickerBehaviors: BehaviorList = datePicker;
export const datetimePickerBehaviors: BehaviorList = datetimePicker;
export const timePickerBehaviors: BehaviorList = timePicker;
export const colorPickerBehaviors: BehaviorList = colorPicker;
export const fileUploadBehaviors: BehaviorList = fileUpload;
export const signatureBehaviors: BehaviorList = signature;
export const tagsInputBehaviors: BehaviorList = tagsInput;
