import { followDialog } from '../dialog.js';
import { enhanceCommand } from '../rich/command.js';

export const commandBehaviors = [
  ['[data-ui="command"]', enhanceCommand],
  ['dialog[data-ui="dialog"]', followDialog],
];
