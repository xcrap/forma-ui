import type { Word, WordList, WordLists } from '../../src/words.js';
import { langOf } from './locale.js';
export { mediaTime } from './media-time.js';

type Values = Record<string, string | number | undefined>;
type Dictionary = Record<string, WordList[string]>;

/*
  Every word the library says by itself, in one place. An application replaces some or all of them
  before it calls enhance():

    setWords({ clearLabel: 'Limpar' });         everywhere
    setWords('pt', { clearLabel: 'Limpar' });   where the closest lang is Portuguese

  A component can have words of its own, under its name: { dialog: { closeLabel: 'Fechar' } }.
  Between braces stands what the component knows, as in 'Remove {name}'. A word can have a form for
  each number: { one: '{count} star', other: '{count} stars' }. One element goes before all of this
  with an attribute of the same name: data-clear-label="Limpar".
*/
export const english: WordList = {
  clearLabel: 'Clear',
  // What a button says after copying: it worked, it did not, or a key can still do it.
  copiedLabel: 'Copied',
  copyFailedLabel: 'The browser did not allow copying.',
  copySelectedLabel: 'Not copied. The text is selected.',
  dismissLabel: 'Dismiss',
  doneLabel: 'Done',
  removeLabel: 'Remove {name}',
  // The two buttons beside a handle that was clicked instead of dragged.
  smallerLabel: 'Smaller',
  largerLabel: 'Larger',
  // What a group of checkboxes says when one of them has to be checked.
  requiredLabel: 'Choose at least one option.',
  // A form was sent, and the page cannot tell whether the server has saved it.
  'action-bar': { sentLabel: 'Already sent' },
  'alert-dialog': { cancelLabel: 'Cancel', phraseLabel: 'Type {phrase} to confirm' },
  autocomplete: {
    loadingLabel: 'Loading suggestions…',
    suggestionsLabel: 'Suggestions',
    suggestionsForLabel: '{field} suggestions',
    createLabel: 'Add “{value}”',
  },
  banner: { label: 'Announcement' },
  breadcrumbs: { label: 'Breadcrumb', moreLabel: 'Show {count} more' },
  // The date and time pickers read these too, after their own.
  calendar: {
    previousLabel: 'Previous month',
    nextLabel: 'Next month',
    rangeStartLabel: 'Choose the start of a range',
    rangeEndLabel: 'Choose the end of the range',
    errorRange: 'Choose an end on or after the start.',
    timeLabel: 'Time',
    todayLabel: 'Today',
    blockedLabel: 'This day cannot be chosen.',
    nightsLabel: { one: '{count} night', other: '{count} nights' },
    daysLabel: { one: '{count} day', other: '{count} days' },
    // How long a range may be. The last figure comes with its unit, as in "14 nights".
    rangeLimitsLabel: 'Choose {min} to {max}',
    rangeMinLabel: 'Choose at least {min}',
    rangeMaxLabel: 'Choose up to {max}',
    rangeExactLabel: 'Choose {length}',
    presetsLabel: 'Presets',
    // A field that shows its date with the year first: what stands in the empty one, and what it
    // says about a text that is no date.
    dateLetters: 'yyyy-mm-dd',
    timeLetters: 'hh:mm',
    secondLetters: ':ss',
    errorFormat: 'Write a date such as {example}.',
    errorDay: '{month} has {count} days.',
    // A field that reads a range as people write it.
    errorTyped: 'No date found in “{text}”. Try {example}.',
    // What it understands beside the names of months. Several words for the same stand between commas.
    joinWords: 'to, until, till, through',
    sinceWords: 'since, from',
    lastDaysWords: 'last {count} days, past {count} days',
    lastWeeksWords: 'last {count} weeks, past {count} weeks',
    lastMonthsWords: 'last {count} months, past {count} months',
    nextDaysWords: 'next {count} days',
  },
  avatar: {
    onlineLabel: 'online',
    awayLabel: 'away',
    busyLabel: 'busy',
    offlineLabel: 'offline',
    moreLabel: '{count} more',
  },
  'card-pile': { lessLabel: 'Show less' },
  carousel: {
    previousLabel: 'Previous slide',
    nextLabel: 'Next slide',
    slidesLabel: 'Slides',
    slideLabel: 'Slide {index}',
    positionLabel: '{index} of {count}',
    chooseLabel: 'Choose slide',
  },
  chart: {
    emptyLabel: 'No data yet',
    dataLabel: 'View data',
    labelHeading: 'Period',
    valueHeading: 'Value',
    totalLabel: 'Total',
  },
  'color-picker': {
    mixLabel: 'Mix color',
    hueLabel: 'Hue',
    saturationLabel: 'Saturation',
    lightnessLabel: 'Lightness',
    swatchAddLabel: 'Save this color',
    alphaLabel: 'Opacity',
    invalidLabel: 'Write a color such as #1A5FB4.',
    contrastSample: 'Aa',
    contrastTextLabel: '{ratio}:1, good for text',
    contrastLargeLabel: '{ratio}:1, only for large text',
    contrastWeakLabel: '{ratio}:1, too weak for text',
    hexLabel: 'Hex color',
  },
  command: {
    resultsLabel: 'Commands',
    placeholder: 'Find a command…',
    emptyLabel: 'No matching commands',
    closeLabel: 'Esc – Close commands',
    backLabel: 'Back',
    moveHint: 'Move',
    chooseHint: 'Choose',
  },
  compare: { label: 'Move the divider', beforeLabel: 'Before', afterLabel: 'After' },
  composer: {
    emptyMessage: 'Write a message first.',
    sendLabel: 'Send',
    clearLabel: 'Clear',
    removeFilesLabel: 'Remove attachments',
    mentionsLabel: 'Suggestions',
    stopLabel: 'Stop',
  },
  'contents-rail': { label: 'On this page' },
  'date-picker': {
    chooseLabel: 'Choose date',
    chooseRangeLabel: 'Choose date range',
    emptyLabel: 'Any time',
  },
  'datetime-picker': {
    chooseLabel: 'Choose date and time',
    errorFormat: 'Write a date and a time such as {example}.',
  },
  dialog: { closeLabel: 'Close dialog' },
  editor: {
    documentLabel: 'Rich text',
    sourceLabel: '{field} · HTML source',
    toolbarLabel: 'Text formatting',
    boldLabel: 'Bold',
    italicLabel: 'Italic',
    codeLabel: 'Inline code',
    strikeLabel: 'Strikethrough',
    underlineLabel: 'Underline',
    highlightLabel: 'Highlight',
    alignStartLabel: 'Align to the start',
    alignCenterLabel: 'Center',
    alignEndLabel: 'Align to the end',
    alignJustifyLabel: 'Justify',
    headingLabel: 'H2 – Heading level 2',
    paragraphLabel: 'Paragraph',
    listLabel: 'Bullet list',
    orderedLabel: '1. List – Numbered list',
    quoteLabel: 'Block quote',
    liftLabel: 'Outdent',
    // What the buttons show, where the others have a letter or a sign.
    listText: 'List',
    orderedText: 'List',
    liftText: 'Outdent',
    // Two letters that show a mark of the page.
    lettersText: 'Aa',
    undoLabel: 'Undo',
    redoLabel: 'Redo',
    linkLabel: 'Link',
    addressLabel: 'Web address',
    linkDoneLabel: 'Apply',
    linkRemoveLabel: 'Remove link',
    moreLabel: 'More tools',
    // The menu for the style of a paragraph. The page names its own ones itself.
    styleLabel: 'Text style',
    textName: 'Text',
    levelName: 'Heading {level}',
    wordsLabel: { one: '{count} word', other: '{count} words' },
    blocksLabel: 'Blocks',
    headingName: 'Heading',
    subheadingName: 'Smaller heading',
    listName: 'Bullet list',
    orderedName: 'Numbered list',
    quoteName: 'Quote',
    codeblockName: 'Code',
    ruleName: 'Divider',
  },
  field: {
    optionalLabel: 'Optional',
    // The limit is a part of the description of the field. The other two are said while typing.
    limitLabel: { one: 'At most {count} character', other: 'At most {count} characters' },
    leftLabel: 'Characters left: {count}',
    overLabel: 'Characters over the limit: {count}',
  },
  'file-picker': {
    browseLabel: 'Choose file',
    browseManyLabel: 'Choose files',
    emptyLabel: 'No file chosen',
    emptyManyLabel: 'No files chosen',
    fileLabel: 'file',
    filesLabel: 'files',
    dropLabel: 'Drop to add',
    refusedLabel: {
      one: '{name} is not in an accepted format.',
      other: '{count} files are not in an accepted format.',
    },
  },
  'file-upload': {
    dropLabel: 'Drop files here or browse',
    tooBigLabel: {
      one: '{name} is larger than {limit}.',
      other: '{count} files are larger than {limit}.',
    },
    tooManyLabel: {
      one: '{name} was left out. The limit is {limit} files.',
      other: '{count} files were left out. The limit is {limit}.',
    },
    uploadedLabel: '{name} is uploaded.',
    failedLabel: 'Not uploaded',
    // The tick of a file that is there, for who cannot see it.
    doneLabel: 'Uploaded',
    retryLabel: 'Retry',
    retryFileLabel: 'Retry {name}',
    // While the page changes a file before it goes, and when that fails.
    preparingLabel: 'Preparing…',
    unpreparedLabel: '{name} could not be prepared.',
    slowLabel: 'Takes longer than usual',
    slowHoldLabel: {
      one: '{name} takes longer than usual. Remove it to go on without it.',
      other: '{count} files take longer than usual. Remove them to go on without them.',
    },
    // The server has all of a file and has not answered yet.
    answerLabel: 'Waiting for the server…',
    // Files that go in parts: what stands in the row of each, and its button.
    waitingLabel: 'Waiting',
    againLabel: 'Trying again…',
    offlineLabel: 'Offline',
    pausedLabel: 'Paused',
    pauseLabel: 'Pause {name}',
    continueLabel: 'Continue {name}',
    lostLabel: 'The server does not answer',
    changedLabel: 'Changed since you chose it',
    tooLargeLabel: 'Too large for the server',
    // The line for all of them.
    sumLabel: '{done} of {count} uploaded',
    bytesLabel: '{sent} of {total}',
    failedManyLabel: { one: '{count} failed', other: '{count} failed' },
    pauseAllLabel: 'Pause all',
    continueAllLabel: 'Continue all',
    retryAllLabel: 'Retry all',
    // Only read out, except for the second one, which also ends that line.
    uploadingLabel: { one: 'Uploading {name}.', other: 'Uploading {count} files.' },
    uploadedManyLabel: { one: '{count} file uploaded', other: '{count} files uploaded' },
    notUploadedLabel: { one: '{name} is not uploaded.', other: '{count} files are not uploaded.' },
    // A form that was sent too early waits for its files, unless one of them cannot go.
    holdLabel: {
      one: 'This is sent as soon as {name} is ready.',
      other: 'This is sent as soon as {count} files are ready.',
    },
    stuckLabel: {
      one: 'Not sent yet: {name} is not uploaded.',
      other: 'Not sent yet: {count} files are not uploaded.',
    },
    videoLabel: 'Video',
    firstFileLabel: '{label} {name}',
    moveLabel: 'Move {name}',
    movedLabel: '{name} is now {place} of {count}.',
    toStartLabel: 'Move to the start',
    earlierLabel: 'Move earlier',
    laterLabel: 'Move later',
    toEndLabel: 'Move to the end',
    refusedLabel: {
      one: '{name} is not in an accepted format.',
      other: '{count} files are not in an accepted format.',
    },
  },
  gallery: {
    // What a script says of an item, and the menu of the handle that moves one.
    noneLabel: 'None selected',
    selectedLabel: '{count} selected',
    selectLabel: 'Select {name}',
    moveLabel: 'Move {name}',
    movedLabel: '{name} is now {place} of {count}.',
    toStartLabel: 'Move to the start',
    earlierLabel: 'Move earlier',
    laterLabel: 'Move later',
    toEndLabel: 'Move to the end',
    viewerLabel: 'Gallery',
    positionLabel: '{index} of {count}',
    previousLabel: 'Previous',
    nextLabel: 'Next',
    zoomInLabel: 'Zoom in',
    zoomOutLabel: 'Zoom out',
    downloadLabel: 'Download',
    playLabel: 'Play',
    pauseLabel: 'Pause',
    muteLabel: 'Mute',
    unmuteLabel: 'Unmute',
    seekLabel: 'Seek',
    captionsLabel: 'Captions',
    timeLabel: '{now} of {total}',
    videoLabel: 'Video',
    durationLabel: { one: 'Video, 1 second', other: 'Video, {count} seconds' },
    videoFailedLabel: 'This video could not be played.',
    closeLabel: 'Close',
    failedLabel: 'This picture could not be loaded.',
  },
  heatmap: { lessLabel: 'Less', moreLabel: 'More' },
  'hold-button': { holdingLabel: 'Keep holding', againLabel: 'Press again' },
  'filter-bar': { moreLabel: 'More filters', applyLabel: 'Apply' },
  'input-group': { copyLabel: 'Copy {name}' },
  kanban: {
    upLabel: 'Move {name} up',
    downLabel: 'Move {name} down',
    previousLabel: 'Move {name} to previous stage',
    nextLabel: 'Move {name} to next stage',
    addLabel: 'Add a card',
    overLabel: 'over its limit of {limit}',
    movedLabel: '{name} is now {place} of {count} in {lane}',
  },
  knob: { nowLabel: 'Now {value}' },
  kbd: {
    command: 'Command',
    control: 'Control',
    option: 'Option',
    shift: 'Shift',
    enter: 'Enter',
    backspace: 'Backspace',
    escape: 'Escape',
    up: 'Up arrow',
    down: 'Down arrow',
    left: 'Left arrow',
    right: 'Right arrow',
  },
  // After the words of a link that leaves the site.
  link: { newTabLabel: 'opens in a new tab', externalLabel: 'leaves this site' },
  // Read out when nothing takes the place of what was going on.
  'live-activity': { endedLabel: '{name}: ended' },
  navbar: { menuLabel: 'Menu' },
  'number-input': { incrementLabel: 'Increase', decrementLabel: 'Decrease' },
  pagination: {
    label: 'Pagination',
    pageLabel: 'Page {page}',
    statusLabel: '{page} of {count}',
    previousLabel: 'Previous',
    nextLabel: 'Next',
    pageSizeLabel: 'Rows per page',
  },
  'password-input': {
    revealLabel: 'Show password',
    requirementsLabel: 'Password requirements',
    metLabel: 'Met',
    unmetLabel: 'Not met',
  },
  'phone-input': {
    countryLabel: 'Calling code',
    chooseLabel: 'Choose a country',
    searchLabel: 'Search countries…',
    emptyLabel: 'No matching countries',
    errorLabel: 'Enter a full phone number.',
    errorCountryLabel: 'Choose a country, or start with + and its code.',
  },
  pillbox: {
    summaryLabel: 'Choose options',
    searchLabel: 'Filter options',
    emptyLabel: 'No matching options',
    countLabel: '{count} of {limit} selected',
  },
  rating: {
    starLabel: { one: '{count} star', other: '{count} stars' },
    clearLabel: 'No rating',
    scoreLabel: '{value} out of {max} stars',
  },
  'select-menu': {
    clearLabel: 'Clear {name}',
    emptyLabel: 'No matching options',
    loadingLabel: 'Loading options…',
    placeholder: 'Choose an option…',
    // On the button, when several are chosen.
    countLabel: '{count} selected',
    searchLabel: 'Search options…',
    searchFieldLabel: 'Search {field}',
  },
  signature: {
    signLabel: 'Sign here',
    nameLabel: 'Type your name',
    undoLabel: 'Undo',
    typeLabel: 'Type instead',
    drawLabel: 'Draw instead',
    howLabel: 'Draw your signature, or type your name.',
    drawnLabel: 'Signed by hand.',
  },
  slider: { lowLabel: 'Lowest', highLabel: 'Highest' },
  sidebar: { toggleLabel: 'Toggle sidebar', closeLabel: 'Close sidebar' },
  stat: {
    upLabel: 'Up',
    downLabel: 'Down',
    flatLabel: 'No change',
    trendLabel: 'From {first} to {last}, lowest {lowest}, highest {highest}',
  },
  stepper: {
    completeLabel: 'Completed',
    currentLabel: 'In progress',
    upcomingLabel: 'Not started',
    errorLabel: 'Needs attention',
  },
  // The name is that of the row.
  'swipe-list': { actionsLabel: 'Actions for {name}' },
  table: {
    sortLabel: 'Sortable',
    ascendingLabel: 'Sorted by {name}, ascending',
    descendingLabel: 'Sorted by {name}, descending',
    noneLabel: 'None selected',
  },
  'tags-input': {
    addedLabel: { one: '{name} added', other: '{count} added' },
    removedLabel: { one: '{name} removed', other: '{count} removed' },
    doubleLabel: '{name} is already there',
    // What a screen reader says about the field: what is in it, and how to get there.
    valuesLabel: { one: '{count} value: {names}.', other: '{count} values: {names}.' },
    keysLabel: 'Backspace goes to the last one.',
    clearLabel: 'Clear {name}',
    countLabel: '{count} of {limit}',
    limitLabel: 'The limit is {limit}. Remove one to add another.',
    shortLabel: {
      one: 'Use at least {count} character.',
      other: 'Use at least {count} characters.',
    },
    longLabel: { one: 'Use at most {count} character.', other: 'Use at most {count} characters.' },
    unknownLabel: 'Choose one of the suggestions.',
    createLabel: 'Add “{value}”',
    emptyLabel: 'No matching suggestions',
    loadingLabel: 'Loading suggestions…',
    suggestionsLabel: 'Suggestions',
    suggestionsForLabel: '{field} suggestions',
  },
  'time-picker': { chooseLabel: 'Choose time', errorFormat: 'Write a time such as {example}.' },
  timer: {
    // React writes this line under the time. In HTML it is a part of the page.
    ofLabel: 'of {time}',
    pausedLabel: 'Paused',
    doneLabel: 'Done',
    // Read out when the last ten seconds begin.
    lastLabel: { one: '{count} second left', other: '{count} seconds left' },
  },
  'toast-region': { closeLabel: 'Dismiss notification' },
  'week-planner': {
    todayLabel: 'Today',
    previousLabel: 'Earlier',
    nextLabel: 'Later',
    newLabel: 'New event',
    nameLabel: 'Name',
    kindLabel: 'Kind',
    whenLabel: 'Day and time',
    dayLabel: 'Day',
    startLabel: 'Starts',
    endLabel: 'Ends',
    renameLabel: 'Rename',
    deleteLabel: 'Delete',
    addedLabel: '{name} added, {when}',
    changedLabel: '{name} is now {when}',
    deletedLabel: '{name} deleted',
    undoLabel: 'Undo',
    keysLabel: 'Arrow keys move it, with Shift they change its length. Delete removes it.',
  },
  'work-steps': {
    workingLabel: 'Working',
    waitingLabel: 'Waiting for you',
    doneLabel: 'Done',
    stoppedLabel: 'Stopped',
    failedLabel: 'Could not finish',
    nextLabel: 'Not started',
    skippedLabel: 'Skipped',
    answerLabel: 'Answer ready',
    sourceLabel: 'Source {count}: {name}',
  },
};

const tagOf = (language: string) => language.toLowerCase().replaceAll('_', '-');
/** A tag and the wider ones: zh-hant-tw, zh-hant, zh, and the words for all languages. */
const widen = (tag: string) => [
  ...Array.from(tag.matchAll(/-|$/g), ({ index }) => tag.slice(0, index)).reverse(),
  '',
];
const dates = ['date-picker', 'datetime-picker', 'time-picker'];
// On the window, because a page can have this file twice: alone, and inside the built index.js.
const custom = ((globalThis as typeof globalThis & { [key: symbol]: Map<string, Dictionary> })[
  Symbol.for('forma-ui.words')
] ??= new Map());
// Words that count for as long as a part of the page is there, as a language and a list each.
const lent = ((
  globalThis as typeof globalThis & { [key: symbol]: Set<readonly [string, WordList]> }
)[Symbol.for('forma-ui.lent-words')] ??= new Set());

/** Words for the parts that scripts make, until the page takes them back. */
export function lendWords(language: string, words: WordList) {
  const list = [language, words] as const;
  lent.add(list);
  return () => void lent.delete(list);
}

/** Replace words of the library, for all pages or for one language. Later calls add to earlier ones. */
export function setWords(language: string | WordList, words?: WordList) {
  if (typeof language !== 'string') [language, words] = ['', language];
  const key = tagOf(language);
  const known = custom.get(key) ?? {};
  for (const [name, value] of Object.entries(words!))
    known[name] = isGroup(value) ? { ...(known[name] as Record<string, Word>), ...value } : value;
  custom.set(key, known);
}

// The words of a component, not the forms of one word, which always have an `other`.
const isGroup = (value: WordList | Word): value is Record<string, Word> =>
  typeof value === 'object' && !('other' in value);
const own = (words: WordList | undefined, name: string | false) =>
  words && Object.hasOwn(words, name as string) ? words[name as string] : undefined;

function find(words: WordList | undefined, component: string, names: readonly string[]) {
  const groups = [component, dates.includes(component) && 'calendar'].map((id) => own(words, id));
  for (const name of names)
    for (const group of [...groups, words]) {
      const value = group && isGroup(group) && own(group, name);
      if (value && !isGroup(value)) return value;
    }
}

/**
 * One word of a component, in a language, with its values filled in. Of several names the first one
 * that somebody replaced counts, and then the first one in English.
 */
export function wordFor(
  component: string,
  name: string | readonly string[],
  values?: Values,
  language = '',
  lists: WordLists = lent,
) {
  const names = [name].flat();
  const tag = tagOf(language);
  for (const key of widen(tag)) {
    const own = Array.from(lists).filter(([language]) => tagOf(language) === key);
    for (const words of [...own.map(([, words]) => words), custom.get(key)]) {
      const found = find(words, component, names);
      if (found) return fill(found, values, key || tag);
    }
  }
  return fill(find(english, component, names), values, 'en');
}

/** The same for an element: its own attribute first, then the language of the page around it. */
export function word(element: Element, name: string | readonly string[], values?: Values) {
  for (const holder of [
    element,
    element.querySelector<HTMLInputElement | HTMLSelectElement>('input, select'),
  ])
    for (const key of [name].flat()) {
      const text = (holder as HTMLElement | null)?.dataset[key];
      // Attributes used to hold the word that stands in front of the name.
      if (text)
        return fill(text, values) + (values?.name && !/\{\w/.test(text) ? ' ' + values.name : '');
    }
  return wordFor((element as HTMLElement).dataset.fui!, name, values, langOf(element))!;
}

/** Put the values into the places that a text has for them. */
export function fill(text: Word | undefined, values?: Values, language?: string) {
  if (typeof text === 'object') text = text[pluralOf(values?.count, language)] ?? text.other;
  return values ? text?.replace(/\{(\w+)\}/g, (gap, name) => String(values[name] ?? gap)) : text;
}

function pluralOf(count: string | number | undefined, language?: string) {
  try {
    return new Intl.PluralRules(language || undefined).select(Number(count));
  } catch {
    return 'other';
  }
}

/**
 * Words that a page can replace, for another language or another tone, with one attribute each on
 * the component or on its control: data-clear-label="Limpar" is `clearLabel` here.
 */
export const wordOf = (root: HTMLElement, name: string, fallback: string, values?: Values) =>
  word(root, name, values) ?? fill(fallback, values);
