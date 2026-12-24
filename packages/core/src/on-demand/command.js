import { dialogBehavior } from '../dialog.js';
import { commandOpenBehavior } from '../rich/command-open.js';
import { commandParts, enhanceCommand } from '../rich/command.js';

export const commandBehaviors = [
  ['[data-ui="command"]', enhanceCommand, commandParts],
  commandOpenBehavior,
  dialogBehavior,
];
