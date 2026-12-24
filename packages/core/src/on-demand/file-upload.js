import { enhanceUpload } from '../advanced-forms/upload.js';
import { enhanceField } from '../validation.js';

export const fileUploadBehaviors = [
  ['[data-ui="file-upload"]', enhanceUpload],
  ['[data-ui="file-upload"]', enhanceField],
];
