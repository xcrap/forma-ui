/*
  One list per component, so a bundler keeps only the behaviors an application imports.
  Each pair is a selector and the function that mounts it. Combine lists with enhanceWith().
*/
import { enhanceFilePicker } from '../admin/file-picker.js';
import { enhanceAccordion } from './accordion.js';
import { enhanceDialogClose, enhanceDialogDismiss, enhanceDialogTrigger } from './dialog.js';
import { enhanceDropdown } from './dropdown.js';
import { enhanceTabs } from './tabs.js';
import { enhanceToastTrigger } from './toast.js';

export { enhanceWith } from './enhance.js';
export * from './advanced-forms/index.js';
export * from './rich/index.js';
export * from './essentials/index.js';
export * from './workspace/index.js';
export * from './inputs/index.js';
export * from './insights/index.js';
export * from './surfaces/index.js';

export const tabsBehaviors = [['[data-ui="tabs"]', enhanceTabs]];
export const accordionBehaviors = [['[data-ui="accordion"]', enhanceAccordion]];
export const dropdownBehaviors = [['[data-ui="dropdown"]', enhanceDropdown]];
export const filePickerBehaviors = [['[data-ui="file-picker"]', enhanceFilePicker]];
export const toastBehaviors = [['button[data-toast-target]', enhanceToastTrigger]];
export const dialogBehaviors = [
  ['button[data-dialog-open]', enhanceDialogTrigger],
  ['button[data-dialog-close]', enhanceDialogClose],
  ['dialog[data-ui="dialog"][closedby="any"]', enhanceDialogDismiss],
];
