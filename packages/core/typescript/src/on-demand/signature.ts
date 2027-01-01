import type { BehaviorList } from '../enhance.js';
import { enhanceSignature } from '../advanced-forms/signature.js';
import { enhanceField } from '../validation.js';

export const signatureBehaviors: BehaviorList = [
  ['[data-fui="signature"]', enhanceSignature, ['input:not([data-part="draft"])']],
  ['[data-fui="signature"]', enhanceField],
];
