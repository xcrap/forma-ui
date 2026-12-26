import type { BehaviorList } from '../enhance.js';
import { enhanceColor } from '../advanced-forms/color.js';
import { enhanceField } from '../validation.js';

export const colorPickerBehaviors: BehaviorList = [
  [
    '[data-fui="color-picker"]',
    enhanceColor,
    [
      'input[type="color"]',
      '[data-part="hex"]',
      'input[data-part="alpha"]',
      '[data-part="swatches"]',
    ],
  ],
  ['[data-fui="color-picker"]', enhanceField],
];
