import type { BehaviorList } from '../enhance.js';
import { enhanceTags, tagParts } from '../advanced-forms/tags-input.js';
import { enhanceField } from '../validation.js';

export const tagsInputBehaviors: BehaviorList = [
  ['[data-fui="tags-input"]', enhanceTags, tagParts],
  ['[data-fui="tags-input"]', enhanceField],
];
