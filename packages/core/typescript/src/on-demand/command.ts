import type { BehaviorList } from '../enhance.js';
import { dialogBehavior } from '../dialog.js';
import { commandOpenBehavior } from '../rich/command-open.js';
import { commandParts, enhanceCommand } from '../rich/command.js';

export const commandBehaviors: BehaviorList = [
  ['[data-fui="command"]', enhanceCommand, commandParts],
  commandOpenBehavior,
  dialogBehavior,
];
