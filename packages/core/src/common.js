/*
  What enhance() has from the start. The lists in on-demand/ are heavy and most pages have none of
  them, so their code comes with the first element that needs it. Nothing here may import them.
*/
import { enhanceFilePicker } from '../admin/file-picker.js';
import { enhanceAccordion } from './accordion.js';
import { enhanceAvatarPicture } from './avatar.js';
import { dialogBehavior, enhanceDialogClose, enhanceDialogTrigger } from './dialog.js';
import { enhanceDropdown } from './dropdown.js';
import { enhanceTabs } from './tabs.js';
import { enhanceTips } from './tips.js';
import { enhanceToastTrigger } from './toast.js';
import { enhanceCount } from './inputs/text.js';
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
export const fieldBehaviors = [
  ['[data-ui="field"], [data-ui="settings-row"]', enhanceField],
  ['[data-ui="radio-group"], [data-ui="checkbox-group"]', enhanceField],
  ['[data-ui="field"]', enhanceCount, ['[data-part="count"]', 'input, textarea']],
];
export const tipsBehaviors = [['[data-tips]', enhanceTips]];
export const tabsBehaviors = [['[data-ui="tabs"]', enhanceTabs]];
export const avatarBehaviors = [['[data-ui="avatar"] > img', enhanceAvatarPicture]];
export const accordionBehaviors = [['[data-ui="accordion"]', enhanceAccordion]];
export const dropdownBehaviors = [['[data-ui="dropdown"]', enhanceDropdown]];
export const filePickerBehaviors = [
  ['[data-ui="file-picker"]', enhanceFilePicker, ['input[type="file"]', '[data-file-list]']],
];
export const toastBehaviors = [['button[data-toast-target]', enhanceToastTrigger]];
export const dialogBehaviors = [
  ['button[data-dialog-open]', enhanceDialogTrigger],
  ['button[data-dialog-close]', enhanceDialogClose],
  dialogBehavior,
];
