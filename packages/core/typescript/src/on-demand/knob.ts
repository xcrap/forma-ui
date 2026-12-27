import type { BehaviorList } from '../enhance.js';
import { enhanceKnob } from '../essentials/knob.js';

export const knobBehaviors: BehaviorList = [
  [
    '[data-fui="knob"]',
    enhanceKnob,
    ['input[type="range"]', ':scope > output', ':scope > [data-part="line"]'],
  ],
];
