import { enhanceUpload } from '../advanced-forms/upload.js';
import { enhanceField } from '../validation.js';

export const fileUploadBehaviors = [
  [
    '[data-ui="file-upload"]',
    enhanceUpload,
    ['input[type="file"]', '[data-part="dropzone"]', '[data-part="files"]', '[data-part="status"]'],
  ],
  ['[data-ui="file-upload"]', enhanceField],
];
