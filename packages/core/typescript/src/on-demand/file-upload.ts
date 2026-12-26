import type { BehaviorList } from '../enhance.js';
import { enhanceUpload } from '../advanced-forms/upload.js';
import { enhanceField } from '../validation.js';

export const fileUploadBehaviors: BehaviorList = [
  [
    '[data-fui="file-upload"]',
    enhanceUpload,
    ['input[type="file"]', '[data-part="dropzone"]', '[data-part="files"]', '[data-part="status"]'],
  ],
  ['[data-fui="file-upload"]', enhanceField],
];
