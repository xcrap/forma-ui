import { enhanceTags, tagParts } from '../advanced-forms/tags-input.js';
import { enhanceField } from '../validation.js';

export const tagsInputBehaviors = [
  ['[data-fui="tags-input"]', enhanceTags, tagParts],
  ['[data-fui="tags-input"]', enhanceField],
];
