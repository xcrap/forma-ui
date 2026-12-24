/*
  One list per component, so a bundler keeps only the behaviors an application imports.
  Each pair is a selector and the function that mounts it. Combine lists with enhanceWith().
*/
import { enhanceFilePicker } from '../admin/file-picker.js';
import { enhanceAccordion } from './accordion.js';
import { enhanceAvatarPicture } from './avatar.js';
import { enhanceDialogClose, enhanceDialogTrigger, followDialog } from './dialog.js';
import { enhanceDropdown } from './dropdown.js';
import { enhanceTabs } from './tabs.js';
import { enhanceTips } from './tips.js';
import { enhanceToastTrigger } from './toast.js';
import { enhanceCount } from './inputs/text.js';
import { enhanceField } from './validation.js';

export { enhanceWith } from './enhance.js';
export * from './advanced-forms/index.js';
export * from './rich/index.js';
export * from './essentials/index.js';
export * from './workspace/index.js';
export * from './inputs/index.js';
export * from './insights/index.js';
export * from './surfaces/index.js';
export * from './admin/index.js';

/** A field, a row of settings and a group of choices say what is wrong with the controls inside. */
export const fieldBehaviors = [
  ['[data-ui="field"], [data-ui="settings-row"]', enhanceField],
  ['[data-ui="radio-group"], [data-ui="checkbox-group"]', enhanceField],
  ['[data-ui="field"]', enhanceCount],
];
export const tipsBehaviors = [['[data-tips]', enhanceTips]];
export const tabsBehaviors = [['[data-ui="tabs"]', enhanceTabs]];
export const avatarBehaviors = [['[data-ui="avatar"] > img', enhanceAvatarPicture]];
export const accordionBehaviors = [['[data-ui="accordion"]', enhanceAccordion]];
export const dropdownBehaviors = [['[data-ui="dropdown"]', enhanceDropdown]];
export const filePickerBehaviors = [['[data-ui="file-picker"]', enhanceFilePicker]];
export const toastBehaviors = [['button[data-toast-target]', enhanceToastTrigger]];
export const dialogBehaviors = [
  ['button[data-dialog-open]', enhanceDialogTrigger],
  ['button[data-dialog-close]', enhanceDialogClose],
  ['dialog[data-ui="dialog"]', followDialog],
];
