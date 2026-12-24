import { actions } from './actions';
import { admin } from './admin';
import { display } from './display';
import { forms } from './forms';
import { pickers } from './pickers';
import { surfaces } from './surfaces';
import type { Styling } from './types';

/** Every style variable the components offer, by component id. */
export const styling: Styling = {
  ...actions,
  ...forms,
  ...pickers,
  ...surfaces,
  ...display,
  ...admin,
};
export type { Knob, Styling } from './types';
