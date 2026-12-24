import type { EntryId } from '../registry';

type Row = readonly [keys: string, action: string];
/** Keys inside one row are separated by spaces. A plus joins keys that are pressed together. */
const menu: readonly Row[] = [
  [
    'ArrowDown ArrowUp',
    'Open the menu from its button. Inside, move between items and wrap around.',
  ],
  ['Home End', 'Go to the first or last item.'],
  ['A–Z', 'Go to the next item that starts with what you type.'],
  ['Enter Space', 'Choose the item.'],
  ['Escape', 'Close the menu and return to its button.'],
];
const popup: readonly Row[] = [
  ['Alt+ArrowDown Space', 'Open the picker from the field.'],
  ['Escape', 'Close it and return to the field.'],
];
const days: readonly Row[] = [
  ['ArrowLeft ArrowRight', 'Go to the day before or after.'],
  ['ArrowUp ArrowDown', 'Go to the same day a week before or after.'],
  ['Home End', 'Go to the start or end of the week.'],
  ['PageUp PageDown', 'Go to the month before or after. Hold Shift for a year.'],
];
const range: readonly Row[] = [
  ['ArrowLeft ArrowRight', 'Move by one step.'],
  ['PageUp PageDown', 'Move by a larger step.'],
  ['Home End', 'Go to the lowest or highest value.'],
];
const radios: readonly Row[] = [
  ['Tab', 'Go to the chosen option, then past the group.'],
  ['ArrowLeft ArrowRight ArrowUp ArrowDown', 'Choose the option before or after.'],
];
const disclosure: readonly Row[] = [['Enter Space', 'Open or close it.']];

/** What the keyboard does in each component, beyond Tab reaching every control. */
export const keyboard: Partial<Record<EntryId, readonly Row[]>> = {
  accordion: [['Enter Space', 'Open or close the section that has focus.']],
  autocomplete: [
    ['ArrowDown ArrowUp', 'Open the suggestions and move between them.'],
    ['Enter', 'Take the highlighted suggestion.'],
    ['Escape', 'Close the suggestions and keep what you typed.'],
  ],
  button: [['Enter Space', 'Press the button. A link that looks like one takes Enter only.']],
  calendar: [...days, ['Enter Space', 'Choose the day.']],
  checkbox: [['Space', 'Check or clear the box.']],
  command: [
    [
      'ArrowDown ArrowUp',
      'Move between commands and wrap around. Focus stays in the search field.',
    ],
    ['Enter', 'Run the highlighted command.'],
    ['Escape', 'Close the palette.'],
  ],
  compare: [
    ['ArrowLeft ArrowRight ArrowUp ArrowDown', 'Move the divider a little.'],
    ['PageUp PageDown', 'Move it further.'],
    ['Home End', 'Show one picture completely.'],
  ],
  composer: [
    ['Mod+Enter', 'Send. With the Enter option, Enter alone sends.'],
    ['Shift+Enter', 'Start a new line.'],
  ],
  context: [['Shift+F10', 'Open the menu on the element that has focus.'], ...menu.slice(1)],
  'date-picker': [...popup, ...days],
  'datetime-picker': [...popup, ...days],
  dialog: [
    ['Tab', 'Move inside the dialog. The page behind it cannot be reached.'],
    ['Escape', 'Close it and return to the button that opened it.'],
  ],
  'alert-dialog': [['Tab', 'Move between the answers. The page behind cannot be reached.']],
  dropdown: menu,
  editor: [
    ['Mod+B Mod+I', 'Bold and italic.'],
    ['Mod+Alt+2 Mod+Alt+0', 'Turn the line into a heading or back into a paragraph.'],
    ['Mod+Shift+8', 'Start or end a bullet list.'],
    ['Mod+Z', 'Undo.'],
  ],
  heatmap: [
    ['ArrowLeft ArrowRight ArrowUp ArrowDown', 'Move between days and show their value.'],
    ['Escape', 'Hide the value.'],
  ],
  'hover-card': [
    ['Tab', 'Reaching the link shows the card.'],
    ['Escape', 'Hide the card.'],
  ],
  pillbox: [
    ['ArrowDown ArrowUp', 'Move between options.'],
    ['Backspace', 'Remove the chip that has focus, or the last one from an empty search field.'],
    ['Escape', 'Close the list.'],
  ],
  popover: [
    ['Enter Space', 'Open it from its button.'],
    ['Escape', 'Close it and return to the button.'],
  ],
  radio: radios,
  rating: radios,
  segmented: radios,
  resizable: [
    ['ArrowLeft ArrowRight', 'Move the divider that has focus.'],
    ['Home End', 'Make the panel as small or as large as it goes.'],
    ['Enter', 'Close or reopen a panel that can collapse.'],
  ],
  select: [
    ['ArrowDown ArrowUp', 'Open the list and move between options.'],
    ['Enter', 'Choose the option.'],
    ['Escape', 'Close the list.'],
  ],
  sidebar: [['Escape', 'Close the sidebar when it covers the page on a small screen.']],
  slider: range,
  switch: [['Space', 'Turn it on or off.']],
  tabs: [
    ['ArrowLeft ArrowRight', 'Go to the tab before or after. A vertical list uses up and down.'],
    ['Home End', 'Go to the first or last tab.'],
  ],
  'time-picker': [
    ...popup,
    ['ArrowUp ArrowDown', 'Move through the hours or minutes.'],
    ['ArrowLeft ArrowRight', 'Go to the other column.'],
  ],
  toggle: [['Enter Space', 'Press or release it.']],
  tooltip: [
    ['Tab', 'Reaching the control shows the tip.'],
    ['Escape', 'Hide the tip.'],
  ],
  tree: [
    ['ArrowDown ArrowUp', 'Move between the rows that are showing.'],
    ['ArrowRight', 'Open a folder, or go to its first row.'],
    ['ArrowLeft', 'Close a folder, or go to the one that holds it.'],
    ['Enter Space', 'Choose the row.'],
    ['*', 'Open every folder at this level.'],
  ],
  navbar: [['Escape', 'Close the menu on a small screen and return to its button.']],
  chart: disclosure.map(([keys]) => [keys, 'Show or hide the table of data.']),
};
