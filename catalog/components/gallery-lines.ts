import { entries, type EntryId } from '../registry';

/*
  What a component is for, in one line under its tile. Most of it is in the registry already. These
  say more there than the narrowest tile has room for, which is about forty letters.
*/
const lines: Partial<Record<EntryId, string>> = {
  'action-bar': 'Keep the actions of a long form in reach.',
  'alert-dialog': 'Ask before something is gone for good.',
  autocomplete: 'Suggest known values, accept any other.',
  calendar: 'Browse months and choose days.',
  callout: 'Bring a change or a warning into view.',
  carousel: 'Browse a few pictures by dragging.',
  chart: 'Compare values as bars, lines, areas or a ring.',
  command: 'Find any action by its name.',
  compare: 'Drag a line between two images.',
  composer: 'Write a message and send it.',
  context: 'Show the actions of one item.',
  'date-picker': 'Choose a day, or a first and a last one.',
  'datetime-picker': 'Choose a day and a time in one panel.',
  'description-list': 'Pair each term with its detail.',
  editor: 'Write with headings, lists and emphasis.',
  'empty-state': 'Explain an empty place, offer a next step.',
  'file-upload': 'Drop files and check them before they go.',
  flag: 'Show the flag of a country or territory.',
  gallery: 'Show pictures and open them at full size.',
  heading: 'Give a section its title, at any size.',
  heatmap: 'Show a year of daily activity at a glance.',
  icon: 'Use a named icon at any size.',
  item: 'Link to something, with a description.',
  kanban: 'Organize work by stage and move it on.',
  link: 'Lead to another page or site.',
  meter: 'Show an amount within a known range.',
  navbar: 'Link the main sections of a site.',
  'otp-input': 'Enter or paste a verification code.',
  'page-header': 'Open a page: title, place and actions.',
  pagination: 'Move through pages of results.',
  'password-input': 'Enter a password and check it.',
  'phone-input': 'Choose a country, type a number.',
  pillbox: 'Select several options, shown as pills.',
  popover: 'Open a small panel for a few settings.',
  resizable: 'Divide the space between two panels.',
  segmented: 'Choose one of a few that stay in view.',
  sidebar: 'Frame an app with its navigation.',
  skeleton: 'Reserve space for what is loading.',
  slider: 'Set a value by dragging.',
  stat: 'Show a key figure and how it changed.',
  stepper: 'Show where someone is in a task.',
  'tags-input': 'Collect keywords, known ones or new.',
  text: 'Set body copy, details and links.',
  'time-picker': 'Choose a time, or type it.',
  timeline: 'Present what happened, in order.',
  toast: 'Acknowledge an action in a few words.',
  toggle: 'Press to turn a choice on or off.',
  tooltip: 'Name a control on hover or focus.',
};

export const lineFor = (id: EntryId) =>
  lines[id] ?? entries.find((entry) => entry.id === id)!.description;
