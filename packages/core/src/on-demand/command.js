import { dialogBehavior } from '../dialog.js';
import { commandOpenBehavior } from '../rich/command-open.js';
import { commandParts, enhanceCommand } from '../rich/command.js';

export const commandBehaviors = [
  ['[data-fui="command"]', enhanceCommand, commandParts],
  commandOpenBehavior,
  dialogBehavior,
];
