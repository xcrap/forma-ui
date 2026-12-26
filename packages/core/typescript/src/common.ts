import type { BehaviorList } from './enhance.js';
/*
  What enhance() has from the start. The lists in on-demand/ are heavy and most pages have none of
  them, so their code comes with the first element that needs it. Nothing here may import them.
*/
import { enhanceFilePicker } from '../admin/file-picker.js';
import { enhanceAccordion } from './accordion.js';
import { enhanceAvatarPicture } from './avatar.js';
import { enhanceBusy } from './busy.js';
import { enhanceCopy } from './copy.js';
import { dialogBehavior, enhanceDialogClose, enhanceDialogTrigger } from './dialog.js';
import { dropdownPanel, enhanceDropdown } from './dropdown.js';
import { enhanceTabs } from './tabs.js';
import { enhanceTips } from './tips.js';
import { enhanceToast, enhanceToastTrigger, WRITTEN } from './toast.js';
import { enhanceCount } from './inputs/count.js';
import { enhanceSelectAll } from './select-all.js';
import { enhanceSettings, settingsControl } from './settings.js';
import { enhanceField } from './validation.js';

export * from './advanced-forms/common.js';
export * from './rich/common.js';
export * from './workspace/common.js';
export * from './insights/common.js';
export * from './essentials/index.js';
export * from './inputs/index.js';
export * from './surfaces/index.js';
export * from './admin/index.js';

/** A field, a row of settings and a group of choices say what is wrong with the controls inside. */
export const fieldBehaviors: BehaviorList = [
  ['[data-fui="settings-row"]', enhanceSettings, [settingsControl]],
  ['[data-fui="field"], [data-fui="settings-row"]', enhanceField],
  ['[data-fui="radio-group"], [data-fui="checkbox-group"]', enhanceField],
  ['[data-fui="checkbox-group"]:has([data-select-all])', enhanceSelectAll, ['[data-select-all]']],
  ['[data-fui="field"]', enhanceCount, ['[data-part="count"]', 'input, textarea']],
];
export const tipsBehaviors: BehaviorList = [['[data-tips]', enhanceTips]];
export const tabsBehaviors: BehaviorList = [['[data-fui="tabs"]', enhanceTabs]];
export const avatarBehaviors: BehaviorList = [['[data-fui="avatar"] > img', enhanceAvatarPicture]];
export const accordionBehaviors: BehaviorList = [['[data-fui="accordion"]', enhanceAccordion]];
export const dropdownBehaviors: BehaviorList = [
  ['[data-fui="dropdown"]', enhanceDropdown, [dropdownPanel]],
];
export const filePickerBehaviors: BehaviorList = [
  ['[data-fui="file-picker"]', enhanceFilePicker, ['input[type="file"]', '[data-file-list]']],
];
/** A form or a button that is busy by itself, and a button that copies. */
export const busyBehaviors: BehaviorList = [
  ['form[data-busy="auto"], button[data-busy="auto"]', enhanceBusy],
];
export const copyBehaviors: BehaviorList = [
  ['button[data-fui="button"]:is([data-copy], [data-copy-from])', enhanceCopy],
];
export const toastBehaviors: BehaviorList = [
  ['button[data-toast-target]', enhanceToastTrigger],
  [WRITTEN, enhanceToast],
];
export const dialogBehaviors: BehaviorList = [
  ['button[data-dialog-open]', enhanceDialogTrigger],
  ['button[data-dialog-close]', enhanceDialogClose],
  dialogBehavior,
];
