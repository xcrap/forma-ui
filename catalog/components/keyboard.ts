import type { EntryId } from '../registry';

export type Row = readonly [keys: string, action: string];
/** Keys inside one row are separated by spaces. A plus joins keys that are pressed together. */
const menu: readonly Row[] = [
  [
    'ArrowDown ArrowUp',
    'Open the menu from its button. Inside, move between items and wrap around.',
  ],
  ['ArrowRight ArrowLeft', 'Open the menu of an item, and go back out of it.'],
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
const figures: readonly Row[] = [
  [
    'Alt+ArrowDown F4',
    'Open the picker from a field that shows the year first, or a range in one text.',
  ],
  ['ArrowDown ArrowUp', 'With the year first, turn the part of the date that the caret is in.'],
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
  'card-stack': [
    ['Enter Space', 'Bring the card forward, or put it back. On a pile, open or close it.'],
    [
      'ArrowUp ArrowDown',
      'Go to the card above or below. With one in front, that card takes its place.',
    ],
    ['Home End', 'Go to the first or last card.'],
    ['Escape', 'Put the card back, or close the pile.'],
  ],
  checkbox: [['Space', 'Check or clear the box.']],
  'color-picker': [
    [
      'ArrowLeft ArrowRight',
      'On the area of colors, less or more color. Hold Shift for ten steps.',
    ],
    ['ArrowUp ArrowDown', 'On the same area, lighter or darker.'],
  ],
  command: [
    [
      'ArrowDown ArrowUp',
      'Move between commands and wrap around. Focus stays in the search field.',
    ],
    ['Enter', 'Run the highlighted command, or open its page.'],
    ['Backspace', 'With an empty search field, go back a page.'],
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
  'date-picker': [...popup, ...days, ...figures],
  'datetime-picker': [...popup, ...days, ...figures],
  dialog: [
    ['Tab', 'Move inside the dialog. The page behind it cannot be reached.'],
    ['Escape', 'Close it and return to the button that opened it.'],
  ],
  'alert-dialog': [['Tab', 'Move between the answers. The page behind cannot be reached.']],
  dropdown: menu,
  editor: [
    ['Mod+B Mod+I Mod+E', 'Bold, italic and code.'],
    ['Mod+U Mod+Shift+X Mod+Shift+H', 'Underline, strike through and highlight, with their tools.'],
    ['Mod+K', 'Link the selected words, or change the link at the cursor.'],
    ['Mod+Alt+2 Mod+Alt+3 Mod+Alt+0', 'Turn the line into a heading or back into a paragraph.'],
    [
      'Mod+Shift+L Mod+Shift+E Mod+Shift+R Mod+Shift+J',
      'Align to the left, the center or the right, or justify, with their tools.',
    ],
    ['Mod+Shift+8 Mod+Shift+7', 'Start or end a bullet list or a numbered list.'],
    ['Enter', 'Start a paragraph or the next item. In an empty item, end the list.'],
    ['Shift+Enter', 'Start a new line in the same paragraph.'],
    ['Tab Shift+Tab', 'In a list, move the item one level in or out. Elsewhere, leave the text.'],
    ['Mod+Z Mod+Shift+Z', 'Undo and redo. Mod+Y redoes as well.'],
    ['Backspace', 'Right after a typed sign has changed the text, bring the sign back.'],
    ['Escape', 'Close the field for an address and keep the link as it was.'],
    ['Alt+F10', 'Go from the text to the toolbar. Choosing a tool goes back to the text.'],
    ['ArrowLeft ArrowRight', 'Move between the tools, which are one stop for Tab.'],
    ['Home End', 'Move to the first or the last tool.'],
    ['ArrowDown', 'Open the menu for the style of a paragraph, or the one with more tools.'],
  ],
  'file-upload': [
    ['Enter Space', 'On Make cover, move the file to the front.'],
    ['ArrowLeft ArrowRight', 'On the handle of a picture, move it one place.'],
    ['ArrowUp ArrowDown', 'Move it one row.'],
    ['Home End', 'Move it to the start or the end.'],
  ],
  gallery: [
    ['Enter', 'Open the picture that has focus. The rest is for the open viewer.'],
    ['ArrowLeft ArrowRight', 'Go to the picture before or after.'],
    ['Home End', 'Go to the first or the last one.'],
    ['+ − 0', 'Look closer, step back and show the whole picture again.'],
    ['Escape', 'Close the viewer and return to the picture seen last.'],
    [
      'ArrowLeft ArrowRight ArrowUp ArrowDown',
      'On the handle of an item that can be put in order, move it one place or one row.',
    ],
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
  signature: [
    ['A–Z', 'Sign by typing your name.'],
    ['Mod+Z', 'Take back the last stroke of a drawing.'],
    ['Tab', 'Go on to Undo and Clear, or to the other way to sign.'],
  ],
  'tags-input': [
    ['Enter ,', 'Add what is typed, or take the highlighted suggestion.'],
    ['ArrowDown ArrowUp', 'Open the suggestions and move between them.'],
    ['Backspace', 'In an empty field, go to the last pill. Once more removes it.'],
    ['ArrowLeft ArrowRight', 'Move between the pills. Home and End go to the first and the last.'],
    ['Delete', 'Remove the pill that has focus and go to the next one.'],
  ],
  'live-activity': [
    ['F6', 'Go to the pill from anywhere on the page, and back.'],
    ['Enter Space', 'Open the panel, or close it.'],
    ['Tab', 'Go to the buttons in the open panel.'],
    ['Escape', 'Close the panel and return to the pill.'],
  ],
  popover: [
    ['Enter Space', 'Open it from its button.'],
    ['Tab Shift+Tab', 'Move between controls inside a modal panel.'],
    ['Escape', 'Close it and return to the button.'],
  ],
  radio: radios,
  rating: radios,
  segmented: [
    ['Tab', 'Enter the group or move past it.'],
    [
      'ArrowLeft ArrowRight ArrowUp ArrowDown',
      'Choose the next option. In a clearable group, move focus without changing the choice.',
    ],
    ['Home End', 'Focus the first or last available option in a clearable group.'],
    [
      'Enter Space',
      'In a clearable group, choose the focused option or clear it if already selected.',
    ],
  ],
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
  'contents-rail': [
    ['Tab', 'Go through the links. The lines open into the list, and fold again behind you.'],
    ['Enter', 'Go to the heading. The next Tab starts there.'],
    ['Escape', 'Fold the list, and go back to the text.'],
  ],
  sidebar: [['Escape', 'Close the sidebar when it covers the page on a small screen.']],
  ruler: [
    ['ArrowLeft ArrowRight', 'Slide it by one step, the way the arrow points.'],
    ['ArrowDown ArrowUp', 'Go one step down or up.'],
    ['PageUp PageDown', 'Go to the next long mark.'],
    ['Home End', 'Go to the lowest or highest value.'],
    ['0–9', 'Type the number. Enter takes it, Escape leaves it as it was.'],
  ],
  slider: [
    ...range,
    ['Shift+ArrowLeft Shift+ArrowRight', 'With amounts and two thumbs, move both.'],
  ],
  knob: [
    ['ArrowLeft ArrowRight', 'Turn it by one step. Right is always more.'],
    ['PageUp PageDown', 'Turn it to the next long mark.'],
    ['Home End', 'Go to the lowest or highest value.'],
  ],
  'swipe-list': [
    ['Tab', 'Go to the link of a row, and then to its buttons, which are one stop.'],
    ['ArrowLeft ArrowRight', 'Move between the buttons of a row.'],
    ['Home End', 'Go to the first or last button of the row.'],
    ['Escape', 'Put back a row that is pulled open.'],
  ],
  switch: [['Space', 'Turn it on or off.']],
  table: [
    ['Space', 'Check the row whose box has focus.'],
    [
      'ArrowLeft ArrowRight',
      'On the handle of a column, change its width. Hold Shift for larger steps.',
    ],
    ['Enter', 'On the same handle, make the column as wide as its content.'],
  ],
  tabs: [
    ['ArrowLeft ArrowRight', 'Go to the tab before or after. A vertical list uses up and down.'],
    ['Home End', 'Go to the first or last tab.'],
    ['Delete', 'Close the tab, if it has a cross.'],
  ],
  'time-picker': [
    ...popup,
    ['ArrowUp ArrowDown', 'Move through the hours or minutes.'],
    ['ArrowLeft ArrowRight', 'Go to the other column.'],
    ...figures,
  ],
  wheel: [
    [
      'ArrowUp ArrowDown',
      'Choose the next or the previous value. Up is more, and turns the drum up.',
    ],
    ['PageUp PageDown', 'Go a quarter of the values further or back.'],
    ['Home End', 'Go to the first or last value.'],
    ['ArrowLeft ArrowRight', 'Go to the other drum.'],
    ['0–9 A–Z', 'Type the value. After a whole number the next drum has the focus.'],
  ],
  'hold-button': [
    [
      'Enter Space',
      'Hold the key as long as a pointer, and the button acts at the end. A short press asks for a second one.',
    ],
    ['Escape', 'Let go while a key or a pointer is down. Nothing happens.'],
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
    ['Enter Space', 'Choose the row. With boxes, Space checks it and Enter opens a folder.'],
    ['*', 'Open every folder at this level.'],
  ],
  'work-steps': [
    ['Enter Space', 'On the line, open or fold the steps.'],
    ['Tab', 'Reaching the mark of a source shows its card.'],
    ['Enter', 'On a mark, go to the source. A mark without a link shows its card.'],
    ['Escape', 'Close the card.'],
  ],
  kanban: [['Escape', 'Put a card back while you are dragging it.']],
  'week-planner': [
    ['ArrowUp ArrowDown', 'Move the event one step earlier or later.'],
    ['ArrowLeft ArrowRight', 'Move the event to the day on that side.'],
    ['Shift+ArrowUp Shift+ArrowDown', 'Make the event shorter or longer.'],
    ['Enter F2', 'Write its name. Enter keeps the new one and Escape the old one.'],
    ['Shift+F10', 'Open the menu of the event, with Rename, Day and time, and Delete.'],
    ['Delete', 'Delete the event. The message after it has Undo.'],
    ['Mod+Z', 'Take the last change back.'],
    ['Escape', 'Put an event back while you are dragging it.'],
  ],
  navbar: [
    ['Enter Space', 'On a menu among the links, open or close it.'],
    ['Enter', 'In a floating bar, on the page in view: go to its top.'],
    ['Escape', 'Close that menu, or all the links on a small screen, and return to the button.'],
  ],
  chart: disclosure.map(([keys]) => [keys, 'Show or hide the table of data.']),
};
