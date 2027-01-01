import {
  CalendarRange,
  ChartNoAxesCombined,
  Command,
  GalleryHorizontal,
  Images,
  ListTodo,
  MessageCircleMore,
  PanelsTopLeft,
  Send,
  SquareKanban,
  SquareMenu,
  SquarePen,
} from 'lucide-react';
import type { ComponentDoc } from './types';

export const rich = [
  {
    id: 'carousel',
    name: 'Carousel',
    category: 'Navigation',
    icon: GalleryHorizontal,
    description:
      'Browse a finite collection by dragging, with the keyboard or with previous and next controls.',
    api: [
      {
        html: '[data-fui="carousel"]',
        react: '<Carousel label slides />',
        detail: 'A labeled region containing slides with stable IDs and arbitrary content.',
      },
      {
        html: '[data-part="track"]',
        react: 'slides[].content',
        detail:
          'The scroll-snap track works with touch and the keyboard without a script. With one, a mouse can drag it too, and a flick moves on by one slide. A single slide has no controls.',
      },
      {
        html: '[data-step="previous|next"]',
        react: 'Previous / next controls',
        detail:
          'Step between slides and read the current position. Add data-slide-to with a zero-based index for direct navigation.',
      },
      {
        html: 'data-layout="single|peek"',
        react: 'layout',
        detail: 'Fill the track with one slide or leave the following card in view.',
      },
      {
        html: '[data-slide-to]',
        react: 'indicators',
        detail:
          'Add numbered buttons. Each button jumps to a slide and exposes the current selection.',
      },
      {
        html: 'data-per-view, --fui-carousel-per-view',
        react: 'perView',
        detail:
          'Shows several slides at once, and fewer where each would get too narrow. A step then moves by a page.',
      },
      {
        html: 'data-kind="dots | thumbnails" on the markers',
        react: 'indicators="dots | thumbnails", slides[].thumbnail',
        detail:
          'Dots, or a small picture for each slide, instead of numbers. With several slides in view, numbers and dots stop at the last full page, and the pictures of all slides in view are marked.',
      },
      {
        html: 'data-controls="over"',
        react: 'controls="over"',
        detail: 'Puts the two buttons on the slides.',
      },
      {
        html: 'fui:slide-change, fui:set-slide',
        react: 'index, defaultIndex, onIndexChange(index)',
        detail:
          'Reports { index } however the slides move. Send fui:set-slide with { index } to choose one. In React, a carousel whose index stays the same goes back to it when the slides have come to rest.',
      },
    ],
  },
  {
    id: 'chart',
    name: 'Chart',
    category: 'Data display',
    icon: ChartNoAxesCombined,
    description:
      'Compare series with bars, lines or filled areas, or show the parts of a whole as a ring, and explore the values in a table.',
    api: [
      {
        html: 'figure[data-fui="chart"]',
        react: '<Chart title data />',
        detail:
          'Each table row supplies a text label and a numeric value. In HTML the script draws them into an empty element with data-part="plot" before the table. Negative values share a zero baseline.',
      },
      {
        html: 'data-variant="line|bar|area|donut"',
        react: 'variant',
        detail:
          'Use bars to compare things, lines or filled areas for what changes over time, and a donut for the parts of a whole.',
      },
      {
        html: 'data-variant="donut", data-total-label',
        react: 'variant="donut", totalLabel',
        detail:
          'Each row is a part of a ring, by its first column of numbers. The middle says the total, or the part that is read with its note, and a fine line runs around it. The legend has names, amounts and shares. Rows that are empty, zero or negative take no part. A ring is easy to read with up to six parts, so put the rest into one row, such as Everything else.',
      },
      {
        html: 'data-thickness="thin"',
        react: 'thickness="thin"',
        detail:
          'Makes a donut a fine ring around a large number. The part that is read gets thicker. For one figure that matters and a few parts of it.',
      },
      {
        html: 'data-ink',
        react: 'ink',
        detail:
          'Draws a donut in the color of the text. Only the line around the part that is read has the accent, and the names need no color. A part with data-color keeps its own.',
      },
      {
        html: 'data-color on a row',
        react: 'data[].color',
        detail:
          'Gives a part of a donut one of the four colors, or your own, such as a gray for the rest.',
      },
      {
        html: 'figcaption, th[scope]',
        react: 'labelHeading, valueHeading',
        detail: 'Name the series and columns. The plot follows live edits to its source table.',
      },
      {
        html: 'thead th[scope="col"]',
        react: 'series, data[].values',
        detail:
          'Give each series a heading and each row a value for every series. The table, SVG plot and legend share the same source. Up to twelve series can be told apart: four colors, drawn whole, in dashes or stripes, and in dots or as outlines.',
      },
      {
        html: '[data-part="legend"]',
        react: 'series',
        detail:
          'Display the series names and their plot colors alongside grouped bars, lines or areas. Point at a name to see its series alone.',
      },
      {
        html: 'data-size, data-density="compact"',
        react: 'size, density="compact"',
        detail:
          'Choose sm, md (default) or lg for the height of the plot. Compact drops the axes, for a small trend beside a stated number.',
      },
      {
        html: 'data-format, data-locale, td[data-value]',
        react: 'format, locale',
        detail:
          'Pass Intl.NumberFormat options as JSON to show currency, percentages or units. Figures follow the lang of the page, or a locale of their own. A cell with data-value keeps its own text.',
      },
      {
        html: 'data-scale="fit", data-min, data-max',
        react: 'scale="fit", min, max',
        detail:
          'Start the axis of a line near its lowest value, or say how far the axis reaches at least. Bars and areas always start at zero.',
      },
      {
        html: 'data-empty="No data yet"',
        react: 'emptyText',
        detail: 'Words for the plot while the table has no numbers.',
      },
      {
        html: 'data-stacked',
        react: 'stacked',
        detail:
          'Puts the series of bars or areas on top of each other, for the parts of a whole. The total stands beside the pointer.',
      },
      {
        html: 'data-orientation="horizontal"',
        react: 'orientation="horizontal"',
        detail: 'Lays the bars on their side, for long names or many rows.',
      },
      {
        html: '<tfoot><tr data-target>',
        react: 'target',
        detail: 'A dashed line at the goal, with its words at the end of the line.',
      },
      {
        html: 'data-highlight on a row',
        react: 'data[].highlight',
        detail:
          'Marks one point, such as now, with a dot and a line down to the axis. In bars the others step back.',
      },
      {
        html: '<small data-part="note"> in the row header',
        react: 'data[].note',
        detail: 'A few words over a point that needs an explanation.',
      },
      {
        html: 'data-legend="filter | none"',
        react: 'legend',
        detail: 'With filter, a press on a name hides or shows its series, in the table as well.',
      },
      {
        html: 'data-values="all | none"',
        react: 'values',
        detail:
          'Write a number at every point, or at none. By default they show where there is room.',
      },
      {
        html: 'data-curve="straight"',
        react: 'curve="straight"',
        detail:
          'Lines are smooth and never pass above or below the points. Straight goes directly from one to the next.',
      },
      {
        html: 'data-label-every="7"',
        react: 'labelEvery',
        detail: 'Names every seventh row on the axis only. By default as many as fit.',
      },
      {
        html: 'data-color, data-previous on a column',
        react: 'series[].color, series[].previous',
        detail:
          'Give a series one of the four colors or your own, or draw it quietly as the period before.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'The color of a single series, when the numbers are good or bad news.',
      },
      {
        html: '[data-part="actions"] after the caption',
        react: 'description, actions',
        detail: 'A line under the title, and controls beside it, such as the choice of a period.',
      },
      {
        html: 'A link or a button in the row header',
        react: 'onPointSelect(point, index)',
        detail: 'Makes the bar or the point pressable as well.',
      },
      {
        html: 'fui:point-change',
        react: 'onPointChange(point, index)',
        detail:
          'Says which point the pointer or the arrow keys read, so that a figure outside the chart can follow. detail has the index, the label and the values, each with its label, value and text. The index is -1 when nobody reads any more.',
      },
      {
        html: 'data-readout="none"',
        react: 'readout="none"',
        detail:
          'Leaves out the card beside the pointer, when the page shows the values itself. The middle of a donut then keeps the total.',
      },
      {
        html: '[data-chart-value], [data-chart-label]',
        react: 'data-chart-value, data-chart-label',
        detail:
          'Elements in the figure that say the point while it is read, and have their own text back afterwards. A value without a name is that of the first series. Name another one, as in data-chart-value="Digital", or give its number.',
      },
      {
        html: 'data-readout-target="balance"',
        react: 'readoutTarget',
        detail: 'The id of an element elsewhere, such as a stat, with values and labels to fill.',
      },
      {
        html: 'data-focusable',
        react: 'focusable',
        detail:
          'Makes the plot a stop for Tab. The arrow keys, Home and End go from point to point, and a screen reader says each.',
      },
      {
        html: 'data-table="focus"',
        react: 'table="focus"',
        detail:
          'Shows the line that opens the table only to those who come to it with Tab. For a quiet trend beside a stated number.',
      },
    ],
  },
  {
    id: 'command',
    name: 'Command palette',
    category: 'Actions',
    icon: Command,
    description: 'Find an action by name or keyword in a dialog or an inline search panel.',
    api: [
      {
        html: '[data-fui="command"], [data-command-open], [data-command-close]',
        react: '<CommandPalette label trigger items />',
        detail:
          'The button with data-command-open opens a native dialog and focuses its search field. One with data-command-close, beside the field, closes it.',
      },
      {
        html: '[data-command], data-keywords',
        react: 'items[], items[].keywords, onSelect(value)',
        detail:
          'Use buttons for callbacks or links for navigation. Arrow keys move among matches and Enter activates a result. It stays quick with several thousand items.',
      },
      {
        html: 'data-shortcut="/"',
        react: 'shortcut="/"',
        detail:
          'An optional Control or Command shortcut opens or closes this instance. Use unique shortcuts on a page.',
      },
      {
        html: 'fui:before-open-change, fui:open-change',
        react: 'open, defaultOpen, onOpenChange(open, { reason })',
        detail:
          'Control the palette or follow it. In HTML the events come from the dialog element, preventDefault() on the first refuses it, and dialog.showModal() opens it from a script. The reason is trigger, pick, close, escape or outside. The trigger is optional.',
      },
      {
        html: 'data-inline',
        react: 'inline',
        detail:
          'Display the search and results directly on the page. The dialog presentation opens from a button or shortcut.',
      },
      {
        html: 'fui:command',
        react: 'onSelect(value)',
        detail:
          'Sent when a command is chosen, with { value } from its data-command. A dialog closes first.',
      },
      {
        html: '[data-command-group]',
        react: 'items[].group, items[].description',
        detail:
          'Organize related results under headings and add a second line of context. Empty groups disappear as the query changes.',
      },
      {
        html: '[data-fui="icon"], kbd[data-part="shortcut"], data-tone="danger"',
        react: 'items[].icon, items[].shortcut, items[].tone',
        detail:
          'Add a leading icon, show a key hint at the end of the row, or mark a destructive action. Bind the keys yourself.',
      },
      {
        html: '[data-part="leading"]',
        react: 'items[].icon',
        detail:
          'Anything else before a name takes the place of an icon: an avatar, a progress ring, or a badge with data-dot and no words.',
      },
      {
        html: 'data-opens on a command, data-page on the others',
        react: 'items[].items',
        detail:
          'A command can open a list of its own, such as people to assign. Backspace in the empty search field goes back.',
      },
      {
        html: '[data-part="empty"], aria-label on [data-command-back]',
        react: 'emptyText, backLabel',
        detail: 'What people read when nothing matches, and the name of the button that goes back.',
      },
      {
        html: 'fui:command-query, data-filter="none", data-loading',
        react: 'onQueryChange(query), filter={false}, loading',
        detail:
          'Search on your server: listen to the query, turn off the built-in filter, and mark the list while results are on their way. The detail of the event is { query }.',
      },
      {
        html: 'data-size, data-appearance="frameless"',
        react: 'size, appearance',
        detail:
          'Choose sm, md (default) or lg. A frameless palette fills a popover, a dropdown or a card.',
      },
      {
        html: '[data-part="hints"]',
        react: 'hints',
        detail:
          'A line of keys under the results, for people with a keyboard and a mouse. In React a dialog has one by default; pass your own or null.',
      },
      {
        html: 'a[data-command]',
        react: 'linkAs',
        detail: 'Render the results with an href through the link component of your router.',
      },
    ],
  },
  {
    id: 'context',
    name: 'Context menu',
    category: 'Actions',
    icon: SquareMenu,
    description: 'Reveal actions for a specific item by right-clicking or opening its menu button.',
    api: [
      {
        html: '[data-fui="context"]',
        react: '<ContextMenu label trigger items />',
        detail:
          'The trigger supports touch, Enter, arrow down and Shift+F10. Right-click anywhere in the region, or rest a finger on it. An area inside another one has its own menu.',
      },
      {
        html: '[data-context-trigger]',
        react: 'triggerProps',
        detail:
          'Props for the button, such as its size. It takes all that Button takes. Each row of a list can have a button with this attribute.',
      },
      {
        html: '[role="menuitem"][data-value]',
        react: 'items[], onSelect(value, { target, context })',
        detail:
          'An item is a link, or sends fui:context-select with { value, target, context }, where value is its data-value. Arrow keys, Home and End move focus.',
      },
      {
        html: '[data-context-value]',
        react: 'data-context-value',
        detail:
          'Name what a part of the region is about, such as the id of a row. The events carry the nearest name as context, and the pressed or focused element as target. While the menu is open that part has data-context-open.',
      },
      {
        html: 'data-values-only',
        react: 'valuesOnly',
        detail:
          'Open only on something with a data-context-value. Elsewhere, such as on the head of a table, the browser shows its own menu.',
      },
      {
        html: 'data-disabled',
        react: 'disabled',
        detail: 'Leave the whole region to the menu of the browser.',
      },
      {
        html: '[role="menuitemcheckbox"]',
        react: 'items[].kind = "checkbox"',
        detail: 'Toggle independent settings. Each item exposes its selection with aria-checked.',
      },
      {
        html: '[role="menuitemradio"]',
        react: 'items[].kind = "radio"',
        detail: 'Choose one setting from an exclusive group, such as a record list’s sort order.',
      },
      {
        html: '[data-fui="icon"], kbd[data-part="shortcut"]',
        react: 'items[].icon, items[].shortcut',
        detail:
          'Add a leading icon or show a key hint at the end of the row. Bind the keys yourself.',
      },
      {
        html: 'data-tone="danger", [role="separator"]',
        react: 'items[].tone, items[].separator',
        detail: 'Mark a destructive action and draw a line above it to set it apart.',
      },
      {
        html: '[role="group"], [data-part="label"]',
        react: 'items[].group',
        detail: 'Put neighboring rows under a heading. Radio rows are exclusive within it.',
      },
      {
        html: '[aria-haspopup="menu"] and [data-part="submenu"]',
        react: 'items[].items',
        detail: 'A row can open a menu of its own, as in Dropdown.',
      },
      {
        html: '<small>, data-keep-open',
        react: 'items[].description, items[].keepOpen',
        detail: 'Add a second line to a row, or leave the menu open after a choice.',
      },
      {
        html: 'data-text on a row',
        react: 'items[].textValue, items[].props',
        detail:
          'What to type to reach a row whose label is more than its name, and attributes for one row, as in Dropdown.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: 'fui:before-open-change, fui:open-change',
        react: 'open, defaultOpen, onOpenChange(open, { reason, target, context })',
        detail:
          'Control the menu or follow it. Both events carry target and context, so the first one is the moment to change rows for what was pressed. contextOf(element) from the core package returns the same while it is open. In HTML, preventDefault() on the first refuses the change, and menu.showPopover() opens it from a script. The reason is trigger, pick, escape, outside or blur. Dropdown accepts the same items.',
      },
      {
        html: 'a[role="menuitem"]',
        react: 'linkAs',
        detail: 'Render the rows with an href through the link component of your router.',
      },
    ],
  },
  {
    id: 'composer',
    name: 'Composer',
    category: 'Forms',
    icon: Send,
    description: 'Write and submit a message with a compact form and keyboard shortcut.',
    api: [
      {
        html: 'form[data-fui="composer"]',
        react: '<Composer label hideLabel name />',
        detail:
          'A named textarea participates in regular form submission and native validation. A hidden label is still read out.',
      },
      {
        html: 'fui:compose',
        react: 'onSend(text, formData)',
        detail:
          'Sent before the form is submitted, with { text, formData }. preventDefault() stops the submission, so your own code can send the message.',
      },
      {
        html: 'button[type="submit|reset"]',
        react: 'sendLabel, sendIcon, clearLabel, clearIcon, actions',
        detail:
          'Control/Command+Enter submits. Reset brings back the initial message. An icon takes the place of the words, which stay as its name.',
      },
      {
        html: 'data-inline, data-variant="input", rows and data-max-rows on the textarea',
        react: 'inline, variant, rows, maxRows',
        detail:
          'Put actions alongside a growing one-line reply, or use the input style for a feedback field. The box grows with the message from the first number of lines to the second.',
      },
      {
        html: '[data-part="header|footer|leading|trailing"]',
        react: 'header, footer, actionsLeading, actionsTrailing',
        detail:
          'Place an attachment preview above the draft, supporting text below, or independent tools beside the submit action.',
      },
      {
        html: 'input[type="file"][data-attachments], [data-clear-files]',
        react: 'attachments',
        detail:
          'Choose, paste or drop files. They add up, each one can be removed again, and FormData includes them. The button with data-clear-files removes all of them.',
      },
      {
        html: 'data-submit-key="enter|mod-enter"',
        react: 'submitKey',
        detail:
          'Choose Enter or Control/Command+Enter. Shift+Enter inserts a line break and composing text stays in the field.',
      },
      {
        html: 'data-size / data-appearance / data-tone',
        react: 'size / appearance / tone',
        detail:
          'Size is sm, md (default) or lg. Appearance is outline (default) or soft. A tone tints the box, so an internal note does not look like an answer.',
      },
      {
        html: 'datalist[data-mention="@"]',
        react: "mentions={{ '@': people }}",
        detail:
          'List names while someone writes. The sign can be another one, and there can be several lists.',
      },
      {
        html: 'data-busy / [data-part="stop"] / fui:stop',
        react: 'busy / onStop / stopLabel',
        detail:
          'While the message is on its way, a stop button takes the place of the send button. In React, a promise from onSend does the same until it settles.',
      },
      {
        html: 'textarea',
        react: 'defaultMessage / message / onMessageChange',
        detail:
          'Start with a text, or control it with the other two. Without them the component keeps it.',
      },
      {
        html: '[data-insert], [data-part="character-count"]',
        react: 'maxLength, actionsLeading',
        detail:
          'Insert a saved phrase at the selection or show a character count for a limited draft.',
      },
      {
        html: 'output[data-part="receipt"]',
        react: 'localReceipt',
        detail:
          'Render an in-page preview of the submitted message and filenames, then reset the draft. A form without a local receipt submits normally or uses its application handler.',
      },
    ],
  },
  {
    id: 'work-steps',
    name: 'Work steps',
    category: 'Feedback',
    icon: ListTodo,
    description:
      'Show what an assistant does while it works, and then its answer with the sources.',
    api: [
      {
        html: 'section[data-fui="work-steps"][data-state]',
        react: 'state',
        detail:
          'Set working, waiting, done, stopped or failed. The rest follows: at waiting and failed the question shows, and at done the steps fold into one line. Name the section after what was asked, with aria-labelledby.',
      },
      {
        html: 'summary > [data-part="label"]',
        react: 'label',
        detail:
          'The line above the steps, such as “Worked for 12 seconds”. Without one it says how things stand. While the steps are folded and the work goes on, it shows the step of the moment.',
      },
      {
        html: 'li[data-state]',
        react: 'steps[].state',
        detail:
          'Add a step when it begins, or show all of them from the start. A step is working, waiting, done, skipped, stopped or failed, and has no state before it begins. Each one has its own mark, with words for a screen reader.',
      },
      {
        html: '<small>, and <ol> in an <li>',
        react: 'steps[].detail, steps[].steps, steps[].props',
        detail:
          'What a step has found or why it failed, and the smaller steps that it is made of. In React, props has more attributes for its <li>.',
      },
      {
        html: 'form[data-part="ask"]',
        react: 'ask, onReply(value, event)',
        detail:
          'One question, in a paragraph with its buttons. It is a real form, so it can also be sent without a script. Ask it while the state is waiting. After a failure it says what to do next.',
      },
      {
        html: '[data-part="answer"][data-fui="text"][data-layout="article"]',
        react: 'answer',
        detail:
          'The answer has the styles of a long text. A Table, a list and code fit in it as they are. Leave the steps out for an answer that needed no work.',
      },
      {
        html: 'pour(answer, stream, { signal })',
        react: 'answer={stream}, onAnswerEnd({ reason, error })',
        detail:
          'Writes the words as they arrive. The stream gives text and elements, such as the mark of a source, and can be a ReadableStream, an async iterable or an array. An empty line begins a new paragraph. Text is never read as HTML. In HTML, import pour from formafui/pour. It resolves to done or stopped, and rejects when the stream breaks. React loads it with the first stream. Keep the same stream between renders there, in state or a ref, because a new one starts the answer again.',
      },
      {
        html: 'data-state="stopped"',
        react: 'state="stopped"',
        detail:
          'Stops everything half way, and lets go of the stream. What is written stays. In HTML the signal of pour() stops only the answer.',
      },
      {
        html: 'aria-busy="true" on the answer',
        react: 'answer={elements}',
        detail:
          'For a Markdown renderer of your own. Put its elements in the answer as often as you like: new ones fade in, and those that stay do not move. Keep aria-busy while it writes and take it away at the end, and a screen reader hears “Answer ready” once. In React that is parts={{ answer: { "aria-busy": isWriting } }}.',
      },
      {
        html: '[data-fui="hover-card"][data-tap="open"] > a[data-part="source"]',
        react: '<SourceMark count name href content>',
        detail:
          'A small number behind a sentence, with a card that shows the source. A pointer, a key and the first tap show the card, and the next tap follows the link. Without an address, use a button. Give it a name in words, such as “Source 1: bank account”.',
      },
      {
        html: '<details open>, fui:open-change',
        react: 'open, defaultOpen, onOpenChange(open, { reason })',
        detail:
          'The steps are open until the work is done. Who opens or closes them by hand keeps them that way. fui:before-open-change can refuse the fold with preventDefault().',
      },
      {
        html: 'data-working-label, data-waiting-label, data-done-label, data-stopped-label, data-failed-label, data-next-label, data-skipped-label, data-answer-label',
        react: '<Words>',
        detail:
          'The words that are only heard, and those of a line without a label. A screen reader hears “Working”, the question and “Answer ready”, and never every word of the answer. In React, sourceLabel is what a SourceMark is called.',
      },
    ],
  },
  {
    id: 'editor',
    name: 'Rich text editor',
    category: 'Forms',
    icon: SquarePen,
    description:
      'Edit structured paragraphs, headings and lists with selection-aware formatting and undo.',
    api: [
      {
        html: '[data-fui="editor"]',
        react: 'defaultText, defaultHTML',
        detail:
          'Initialize with plain text or saved HTML. The lazy-loaded editor supports clipboard editing and undo. Lists pasted from Word or a web page stay lists, and Shift+Enter starts a new line in the same paragraph.',
      },
      {
        html: 'What it keeps',
        react: 'The same',
        detail:
          'It keeps p, h1 to h6, ul, ol with its start, li, blockquote, pre, hr, br, strong, em, code, s, u, mark and a with its address, text-align in the style of a paragraph or a heading, and the formats of your own, whether the toolbar has a button for them or not. An old align attribute, data-align and center are read as well. It writes b as strong, i as em, and del and strike as s. Everything else goes when it loads: the text of another element stays, and its classes, colors and other attributes do not. Images and tables are not kept: a picture is left out, and the words of a table run together. So do not open a text with those in it and save it again. A form can be sent without the editor, so clean the HTML on your server before you show it elsewhere.',
      },
      {
        html: 'The text inside [data-part="document"]',
        react: 'children',
        detail:
          'The first text as elements, which can be read before the editor has loaded. Give saved HTML in the textarea or in defaultHTML as well, so a form sends it from the start.',
      },
      {
        html: '[data-format]',
        react: 'tools',
        detail:
          'Choose bold, italic, inline code, link, paragraph, heading, bullet or ordered list, quote, lift, undo and redo.',
      },
      {
        html: 'data-format="strike", "underline", "highlight", "align-start", "align-center", "align-end", "align-justify"',
        react: "tools={['strike', 'underline', 'highlight', 'align-start', …]}",
        detail:
          'More formats, for a text that needs them. Each one works once the toolbar names it, with its key and in what people paste. Alignment is for paragraphs and headings. Start and end follow the direction of the text, and pasted left and right become one of them.',
      },
      {
        html: 'data-align-as="attribute"',
        react: 'alignAs="attribute"',
        detail:
          'An alignment is saved as style="text-align: center", which every page, feed reader and email shows without our styles. Where a sanitizer or a strict Content-Security-Policy takes style attributes away, save data-align="center" instead. Text draws it. The editor reads both, so you can change this later.',
      },
      {
        html: '[data-part="styles"] / data-styles="paragraph heading"',
        react: "'style' in tools, textStyles",
        detail:
          'An empty element in the toolbar that becomes the menu for the style of a paragraph. Its button says what the caret stands in. It offers paragraph, heading, subheading, quote and your own paragraph styles, or what you list, in your order. codeblock is there as well.',
      },
      {
        html: 'datalist[data-part="formats"] > option value, data-type, data-class, data-attribute, data-icon, data-keys',
        react: 'formats={[{ name, label, type, className, attribute, icon, keys }]}',
        detail:
          'Marks and paragraph styles of your own. The value is the name for the toolbar, and also the class unless data-class gives another one, or several. With data-attribute="data-term" the HTML has data-term="name" in place of a class. data-type is mark (default), which writes a span, or paragraph. Without an icon, the button of a mark shows two letters that wear it. Only what this list names is kept, on loading, on pasting and in fui:editor-insert. Write the CSS yourself, for .lead and not for p.lead, so the menu can show it.',
      },
      {
        html: '[data-part="toolbar"]',
        react: 'tools',
        detail:
          'The tools stay in one row, in your order, so put first what people need most. What does not fit goes into a menu at the end, where each tool also has its name. Undo and redo stay outside. The toolbar is one stop for Tab.',
      },
      {
        html: 'data-format="" / fui:editor-insert',
        react: 'tools={[{ id, label, icon, run }]}',
        detail:
          'Add a button of your own. It gets insert(html). In HTML, send fui:editor-insert to the editor with { html } or { text } as its detail.',
      },
      {
        html: 'data-toolbar="bubble"',
        react: 'toolbar="bubble"',
        detail: 'Show the tools beside a selection and leave the text alone otherwise.',
      },
      {
        html: 'data-slash',
        react: 'slash',
        detail:
          'List the blocks that can go into an empty paragraph once a slash is typed there: headings, lists, a quote, code or a divider.',
      },
      {
        html: 'data-size / data-appearance',
        react: 'size / appearance',
        detail:
          'Size is sm, md (default) or lg. Appearance is outline (default), soft or frameless, which puts the text straight on the page.',
      },
      {
        html: 'data-readonly',
        react: 'readOnly',
        detail:
          'Show the document without the toolbar. Its links work, and its text can be copied.',
      },
      {
        html: 'label for, aria-describedby and data-error-required on textarea[data-part="value"]',
        react: '<FormField label hint error required messages>',
        detail:
          'In a field the editor is a control like every other. The textarea is what the form knows, so give that one the id and the attributes, and leave aria-label out. The text box takes the name, the hint, the message and the focus.',
      },
      {
        html: 'required on textarea[data-part="value"]',
        react: 'required',
        detail:
          'Hold the form back until there is a word in the text. An empty paragraph is no answer.',
      },
      {
        html: 'disabled on textarea[data-part="value"] / fieldset disabled',
        react: 'disabled',
        detail: 'Switch off the text and the tools. The form does not send it.',
      },
      {
        html: 'data-max-length / [data-part="character-count"]',
        react: 'maxLength',
        detail:
          'Stop at a number of characters and count them under the text. A pasted text is cut to what fits.',
      },
      {
        html: 'textarea[data-part="value"]',
        react: 'name, onContentChange(html)',
        detail:
          'A named field submits normalized HTML. Listen for fui:editor-change with { html } to receive edits.',
      },
      {
        html: 'fui:editor-error',
        react: 'The same event, through a ref',
        detail:
          'Sent when the code of the editor did not load. A plain field with the HTML takes its place, so nothing that was written is lost.',
      },
      {
        html: 'data-markdown',
        react: 'markdown',
        detail:
          'Turn a typed heading mark, list marker or quotation mark at the start of a paragraph into structured content. With strike in the toolbar, ~~text~~ is struck through. Alignment and your own formats have no sign to type. They work with their tools and keys, and what is saved is HTML in every case.',
      },
      {
        html: '[data-part="word-count"]',
        react: 'wordCount',
        detail:
          'Show the word count as the document changes, including pasted or restored content.',
      },
      {
        html: 'data-placeholder on [data-part="document"]',
        react: 'placeholder',
        detail: 'Show a hint while the document is empty.',
      },
    ],
  },
  {
    id: 'gallery',
    name: 'Gallery',
    category: 'Data display',
    icon: Images,
    description:
      'Show pictures and videos together in a grid. Open them at full size, choose several, or put them in order.',
    api: [
      {
        html: '[data-fui="gallery"] > ul[data-part="items"]',
        react: '<Gallery label items />, defaultItems',
        detail:
          'A list with one item for each picture. Its aria-label says what the list is, and a screen reader says how many there are. Every picture has its place before it comes, so nothing moves. In React, defaultItems keep the order that people give them by themselves.',
      },
      {
        html: '[data-part="picture"]',
        react: 'items[].src, alt, width, height, picture',
        detail:
          'The frame of the picture. It is a link when the picture opens at full size, and a div when it does not. In React, picture takes the image component of a framework.',
      },
      {
        html: 'data-columns="1–8", --fui-gallery-item-width',
        react: 'columns',
        detail:
          'The most columns there are, and fewer where there is no room. Without it, as many as fit at the least width of an item.',
      },
      {
        html: 'data-ratio="square | portrait | wide | auto"',
        react: 'ratio',
        detail:
          'The shape of every picture, 4 to 3 by default. With auto each keeps its own, in rows of one height. In HTML give each item its --fui-gallery-ratio, such as 1.5. React takes it from width and height.',
      },
      {
        html: 'data-fit="contain"',
        react: 'fit="contain"',
        detail: 'Shows all of a picture that has another shape. By default it fills its place.',
      },
      {
        html: 'data-size, data-appearance="framed"',
        react: 'size, appearance',
        detail:
          'How large the items are and how far apart, and a surface around each one, for records with a few words.',
      },
      {
        html: '[data-part="over"], [data-part="actions"]',
        react: 'items[].over, items[].actions, renderOver, renderActions',
        detail:
          'What lies over the picture: labels at the bottom, and buttons or a menu at the top. Buttons show with the pointer or the focus on the item, and always on a touch screen.',
      },
      {
        html: '[data-part="body"] with [data-part="title"], p',
        react: 'items[].title, description, status, renderBody',
        detail: 'A title, a line and a status under the picture, or your own content.',
      },
      {
        html: 'a[data-part="link"] in the title',
        react: 'items[].href, linkAs',
        detail:
          'Makes the whole item a link with one name. Its buttons, its box and a picture that opens go on working.',
      },
      {
        html: 'data-viewer',
        react: 'viewer, items[].full',
        detail:
          'Opens each picture or video over the page. Without a script the link opens the file. Give a link data-width and data-height (fullWidth and fullHeight) for the size of that file.',
      },
      {
        html: 'data-kind="video", data-poster on a link',
        react: 'items[].kind, items[].poster',
        detail:
          'Link to the video file with href (full in React). Use an image inside the link (src) for its poster, and optionally a larger poster in the viewer. The viewer recognizes mp4, m4v, mov, webm and ogv. Set the kind for other addresses.',
      },
      {
        html: '[data-part="play"], [data-part="duration"]',
        react: 'items[].duration',
        detail:
          'A play mark and the length of the clip on the poster. Give the duration in seconds in React. The viewer loads only the current clip and pauses it when you leave. Press Space to play or pause and M to mute.',
      },
      {
        html: 'template[data-part="media"] with track',
        react: 'items[].tracks',
        detail:
          'Add a track for each language with src, srclang (srcLang), label and kind set to captions or subtitles. The captions button switches between tracks and turns them off.',
      },
      {
        html: 'data-viewer on any element',
        react: '<GalleryViewer>',
        detail:
          'The viewer without the grid, such as for the figures of an article. Each link to an image or video uses the figcaption as its caption. data-viewer="false" on a link leaves it alone.',
      },
      {
        html: 'data-caption on a link',
        react: 'items[].caption',
        detail:
          'The words under the open picture. Without it they are the title of the item or the figcaption.',
      },
      {
        html: 'data-download',
        react: 'download, items[].download',
        detail:
          'A button in the viewer that saves the picture or video. With an address on a link, it saves that file.',
      },
      {
        html: 'data-address="photo"',
        react: 'address="photo"',
        detail:
          'The address of the page names the open picture, as in #photo=sunset. It can be sent to somebody, and the Back button closes the viewer.',
      },
      {
        html: 'dialog[data-part="viewer"] > [data-part="actions"]',
        react: 'viewerActions(picture)',
        detail:
          'Your own buttons in the viewer. In HTML write the dialog yourself, with only these in it, and read data-value on it for the picture that is open.',
      },
      {
        html: 'fui:view-change, fui:set-view',
        react: 'index, defaultIndex, onIndexChange(index, picture)',
        detail:
          'Reports { index, value, href }, with an index of null once it is closed. Send fui:set-view with { index } to open a picture, go to one or close the viewer.',
      },
      {
        html: '[data-part="select"] > input[type="checkbox"]',
        react: 'selectable, selection, selectName, selected, defaultSelected, onSelectedChange',
        detail:
          'A box on each item. Shift takes all between two. An action bar with data-part="selection" shows while some are checked, input[data-select="all"] checks all of them, and button[data-select="none"] none. fui:gallery-select reports { values }.',
      },
      {
        html: 'disabled on a box',
        react: 'items[].locked',
        detail: 'An item that nobody can check or uncheck, also not with all the others.',
      },
      {
        html: 'data-sortable, data-order-name',
        react: 'sortable, orderName, onItemsChange, onOrderChange',
        detail:
          'Lets people put the items in order: drag one, hold it first on a touch screen, or use the arrow keys or the menu of its handle. The form sends the values in that order.',
      },
      {
        html: 'fui:sort',
        react: 'onOrderChange(order)',
        detail:
          'Sent when an item has a new place, with { order, value, from, to }. preventDefault() puts it back. In React, items that stay in their old order do the same.',
      },
      {
        html: 'li[data-placeholder] with a skeleton',
        react: 'loading, loadingLines',
        detail:
          'Keeps the place of items that are on their way. The list has aria-busy until then.',
      },
      {
        html: '[data-part="empty"]',
        react: 'empty',
        detail: 'Shown while the list has no items.',
      },
      {
        html: 'data-play-label / data-pause-label / data-mute-label / data-unmute-label / data-seek-label / data-captions-label / data-time-label / data-video-failed-label',
        react:
          'data-play-label / data-pause-label / data-mute-label / data-unmute-label / data-seek-label / data-captions-label / data-time-label / data-video-failed-label',
        detail:
          'The playback controls, the position with {now} and {total}, and the message when a video cannot play.',
      },
      {
        html: 'data-previous-label / data-next-label / data-position-label / data-zoom-in-label / data-zoom-out-label / data-download-label / data-close-label / data-failed-label',
        react:
          'data-previous-label / data-next-label / data-position-label / data-zoom-in-label / data-zoom-out-label / data-download-label / data-close-label / data-failed-label',
        detail:
          'The names of the buttons in the viewer, its count with {index} and {count}, and what it says about a picture that does not load. Set them to translate the component.',
      },
      {
        html: 'data-move-label / data-moved-label / data-to-start-label / data-earlier-label / data-later-label / data-to-end-label / data-selected-label / data-none-label',
        react:
          'data-move-label / data-moved-label / data-to-start-label / data-earlier-label / data-later-label / data-to-end-label / data-selected-label / data-none-label',
        detail:
          'The handle of an item with {name}, the rows of its menu, and what a screen reader hears after a move, with {place} and {count}, and after a choice. Set them to translate the component.',
      },
    ],
  },
  {
    id: 'kanban',
    name: 'Kanban',
    category: 'Data display',
    icon: SquareKanban,
    description: 'Organize work by stage and move cards with drag and drop or labeled buttons.',
    api: [
      {
        html: '[data-lane], [data-card]',
        react: '<Kanban label lanes defaultCards />',
        detail: 'Each card has a stable ID and belongs to a lane. Counts update after moves.',
      },
      {
        html: '[data-move="previous|next"]',
        react: 'Previous / next controls',
        detail:
          'Move across stages with a button, or drag a card. An empty slot shows where it will land, and Escape puts it back. On a touch screen, hold the card first. The focus stays with the card that a button moved.',
      },
      {
        html: 'fui:kanban-move',
        react: 'cards, onCardsChange(next)',
        detail:
          'Sent before a card moves, with { card, from, to, before }: its id, the two lanes, and the card it goes in front of, or null at the end. preventDefault() leaves it where it is, and you draw it in its new place yourself. If you do that later, for example after your server has answered, apply each move to the list that you have then, because another card can have moved in between. In React pass cards to hold the board in your own state. When onCardsChange answers later, return its promise: a move that is made before it is over then starts from the list that you got last. Cards that stay as they are, and a promise that fails, are a no. Other new cards that come in the meantime win.',
      },
      {
        html: '[data-move="up|down"]',
        react: 'reorderable',
        detail: 'Give a card explicit controls to change its position within a stage.',
      },
      {
        html: '[data-part="brief"], [data-part="card-footer"]',
        react: 'cards[].details, cards[].footer',
        detail: 'Add an expandable assignment brief or a persistent category and owner.',
      },
      {
        html: 'header > h2, h3 or h4 in a lane',
        react: 'level',
        detail: 'The title of a lane. Pick the heading level that fits the page. React uses h3.',
      },
      {
        html: '[data-part="subheading"], section > footer',
        react: 'lanes[].description, lanes[].footer',
        detail: 'Clarify what belongs in a lane or link to its related workflow.',
      },
      {
        html: 'data-empty on [data-part="cards"]',
        react: 'emptyText',
        detail: 'Show a short message in a lane that holds no cards.',
      },
      {
        html: 'data-limit on a lane',
        react: 'lanes[].limit',
        detail:
          'How many cards a lane should hold. The count says “4 / 3” and is colored once there are more, and the lane gets data-over. The board still takes the card, so prevent the move where it must not.',
      },
      {
        html: 'header > [data-part="actions"]',
        react: 'lanes[].actions',
        detail: 'A button or a menu at the end of the lane’s title.',
      },
      {
        html: 'data-tone on a lane',
        react: 'lanes[].tone',
        detail: 'A colored dot before the title of the lane.',
      },
      {
        html: 'button[data-part="add"]',
        react: 'onAddCard(lane)',
        detail: 'A button for a new card at the end of a lane.',
      },
      {
        html: 'a or button with data-part="title"',
        react: 'cards[].href, onCardClick(card)',
        detail:
          'Opens the card. A press anywhere on it does the same, and it can still be dragged.',
      },
      {
        html: 'draggable="false"',
        react: 'cards[].locked',
        detail: 'A card that stays where it is. Leave out its move buttons.',
      },
      {
        html: 'Your own markup in the card',
        react: 'renderCard(card)',
        detail: 'What stands in a card. The move buttons follow it.',
      },
      {
        html: 'data-size, --fui-kanban-lane-width',
        react: 'size, style',
        detail:
          'Choose sm, md (default) or lg, and the least width of a lane. When the lanes no longer fit, the board scrolls sideways.',
      },
    ],
  },
  {
    id: 'week-planner',
    name: 'Week planner',
    category: 'Data display',
    icon: CalendarRange,
    description:
      'Show events by day and hour, and make, move and stretch them with a mouse, a finger or keys.',
    api: [
      {
        html: 'section[data-fui="week-planner"]',
        react: '<WeekPlanner label events />',
        detail:
          'Some days side by side with their hours going down. Times are those on the wall, without a time zone. There are no repeats, no events that last all day, and none that go past midnight: your app writes each day of them as an event or a note.',
      },
      {
        html: 'section[data-date="2027-03-10"] with a heading and a <ul>',
        react: 'first, last',
        detail:
          'Each day is a section. In React the days come by themselves, from the first to the last one. Without these two, somebody can go on and on.',
      },
      {
        html: 'data-day="2027-03-10"',
        react: 'day',
        detail:
          'The day to begin with, or today. In React it goes to another one when it changes. Name it if a server renders the page, because today can be another day there.',
      },
      {
        html: 'li[data-event][data-start="09:00"][data-end="10:30"]',
        react: 'events, defaultEvents',
        detail:
          'An event in the list of its day, with an id of your own and its times in 24 hours. In HTML the name stands in a button. In a span or a link it cannot be changed. Events at the same time share the width.',
      },
      {
        html: 'fui:before-events-change',
        react: 'events, onEventsChange(next, change)',
        detail:
          'Sent before anything changes, with { type, id, name, day, column, start, end, kind, before }. The type is add, move, resize, rename, kind or remove. preventDefault() refuses, and the event goes back to where it was. In React, a list that you do not set is a no. If you answer later, return the promise.',
      },
      {
        html: 'fui:events-change',
        react: 'onEventsChange',
        detail: 'Sent when the change is there, with the same content. This is the moment to save.',
      },
      {
        html: 'data-kind="1" to "4", [data-part="kinds"]',
        react: 'events[].kind, kinds',
        detail:
          'The color of an event. The list under the days says what each color means, and the name is read out with the event too. In forced colors each kind has its own line.',
      },
      {
        html: '<small> in the button',
        react: 'events[].note, events[].href',
        detail: 'A second line, such as a place or a person. With an address the event is a link.',
      },
      {
        html: 'data-locked on an event, data-readonly',
        react: 'events[].locked, readOnly',
        detail:
          'One event that stays as it is, or a plain timetable. A timetable looks the same without a script if you write its hours in an <ol data-part="hours">, and events that overlap are the only thing that needs one.',
      },
      {
        html: 'section[data-column="blue"]',
        react: 'columns',
        detail:
          'Rooms, people or days without a date, side by side. The event says where it is with its column.',
      },
      {
        html: 'p[data-part="note"] in a day',
        react: 'notes, columns[].note',
        detail: 'A line above the hours. Use it for what lasts all day, such as a holiday.',
      },
      {
        html: 'data-days="1" to "7"',
        react: 'days',
        detail:
          'How many are side by side. 5 leaves out the days of rest. In a narrow place three are in view, and then one. The others come with a swipe or the buttons.',
      },
      {
        html: 'data-endless',
        react: 'onDaysChange(first, last)',
        detail:
          'The script adds the days before and after those you wrote. fui:days-change says which ones are in view, so you can load their events.',
      },
      {
        html: 'data-from, data-to, data-step',
        react: 'from, to, step',
        detail:
          'The first and the last full hour, and the minutes that an event moves and grows by. The step is 15 unless you say so, and the shortest event is one step long.',
      },
      {
        html: 'data-week-start, data-hour-cycle="12 | 24"',
        react: 'weekStartsOn, hourCycle',
        detail:
          'The language of the page decides on the names, the first day and the clock. Name a day such as monday, or the clock, to choose yourself.',
      },
      {
        html: 'data-now="2027-03-10T11:20"',
        react: 'now',
        detail:
          'Shows this moment in place of the clock. Leave it out, and the line follows the time of the device.',
      },
      {
        html: '[data-part="today | previous | next | add"]',
        react: 'title, actions',
        detail:
          'Buttons above the days. New event finds the next free hour. actions puts more of yours in front of it.',
      },
      {
        html: '<h2 data-part="title">, and <h3> in each day',
        react: 'level',
        detail:
          'Pick the level of the title that fits the page, from 2 to 4. The days are one below it. React uses h2 and h3.',
      },
      {
        html: 'fui:event-open',
        react: 'onEventOpen(event)',
        detail:
          'Sent when somebody presses an event. preventDefault() keeps its name from being edited, so you can open a dialog of your own. It comes for a button in a timetable too.',
      },
      {
        html: 'Generated menu',
        react: 'Generated menu',
        detail:
          'Everything works without dragging. The menu of an event has Rename, Day and time, and Delete. A tap shows the same beside its name. A screen reader hears the name, the time, the kind and every change.',
      },
      {
        html: 'data-undo="none"',
        react: 'undo={false}',
        detail:
          'A deletion shows a message with Undo in the toast region of the page. Turn it off if you show one of your own.',
      },
      {
        html: 'data-new-label, data-name-label, data-kind-label, data-when-label, data-day-label, data-start-label, data-end-label, data-rename-label, data-delete-label, data-undo-label, data-added-label, data-changed-label, data-deleted-label, data-keys-label',
        react: '<Words>',
        detail:
          'The words of the menu and the small fields, and what a screen reader hears about a change, such as “{name} is now {when}”. In React, todayLabel, previousLabel and nextLabel are those of the buttons above the days. Days and times come in the language of the page.',
      },
      {
        html: 'data-size="sm", --fui-week-planner-hour',
        react: 'size, style',
        detail: 'Shorter hours, or any height for an hour.',
      },
    ],
  },
  {
    id: 'popover',
    name: 'Popover',
    category: 'Layout',
    icon: PanelsTopLeft,
    description: 'Open a floating panel for filters, settings or additional details.',
    api: [
      {
        html: '[data-fui="popover"]',
        react: '<Popover trigger label triggerProps>',
        detail:
          'Pass form controls or any other content as children. triggerProps gives the button its own variant, size or tone.',
      },
      {
        html: 'popovertarget, popover="auto"',
        react: 'Generated invoker and panel',
        detail:
          'Click outside or press Escape to dismiss. The panel is repositioned within the viewport.',
      },
      {
        html: '<button command="show-modal" commandfor="filters"> and <dialog id="filters" data-part="surface" closedby="any">',
        react: 'modal',
        detail:
          'Keep focus inside until the panel closes. Escape and a press outside return focus to the button. The first tap outside only closes the panel. Give it a label and include a Button with data-popover-close. The panel opens on activation even if hover is set.',
      },
      {
        html: 'React only',
        react: 'triggerAsChild',
        detail:
          'Pass a Button as trigger to use it directly, keeping its ref and click handler. A custom component must pass its props to a button. Leave triggerAsChild off for text or an icon inside the standard button.',
      },
      {
        html: 'data-position, data-gap',
        react: 'position, gap',
        detail:
          'Prefer top, right, bottom or left. Set the offset in pixels. The panel is kept within the available viewport. With no room to the left or right it opens below or above its trigger.',
      },
      {
        html: 'data-hover, [data-popover-close]',
        react: 'hover',
        detail:
          'Preview on pointer hover or keyboard focus. Place a close control in a panel with interactive content.',
      },
      {
        html: 'fui:before-open-change, fui:open-change',
        react: 'open, defaultOpen, onOpenChange(open, { reason })',
        detail:
          'Control the panel or follow it. In HTML, preventDefault() on the first event refuses the change. Use panel.showModal() for a modal panel or panel.showPopover() for a regular one. Use popover="manual" to refuse an outside click on a regular panel. The reason is trigger, close, escape, outside, hover or swipe. The trigger is optional.',
      },
      {
        html: 'data-size="sm | lg"',
        react: 'size="sm | lg"',
        detail: 'Changes the padding and the largest width.',
      },
      {
        html: 'data-align="start | center | end"',
        react: 'align',
        detail:
          'Lines the panel up with an edge of the trigger. It starts where the trigger starts, and stands at the middle of it when it opens beside it.',
      },
      {
        html: 'data-arrow',
        react: 'arrow',
        detail: 'Points at the trigger. Keep it for a panel that explains one thing.',
      },
      {
        html: 'data-width="trigger"',
        react: 'width="trigger"',
        detail: 'As wide as the button that opens it.',
      },
      {
        html: 'data-narrow="sheet"',
        react: 'narrow="sheet"',
        detail:
          'Under 30rem of window, which is a phone, it comes from the bottom as a sheet, and a finger can push it back.',
      },
    ],
  },
  {
    id: 'tooltip',
    name: 'Tooltip',
    category: 'Feedback',
    icon: MessageCircleMore,
    description: 'Give a control a short description on pointer hover or keyboard focus.',
    api: [
      {
        html: '[aria-describedby], [role="tooltip"]',
        react: '<Tooltip content>{control}</Tooltip>',
        detail: 'The anchor keeps its own accessible name and combines existing description IDs.',
      },
      {
        html: '[data-fui="tooltip"]',
        react: 'content',
        detail:
          'The hint remains visible as the pointer moves over it. Escape dismisses it without moving focus.',
      },
      {
        html: 'data-position',
        react: 'position',
        detail:
          'Choose the preferred side of the anchor. The hint shifts or flips at a viewport edge.',
      },
      {
        html: 'popovertarget, popovertargetaction="show"',
        react: 'activatable',
        detail:
          'Use a labeled help button to expose the hint on touch devices and dismiss it with Escape or an outside press.',
      },
      {
        html: 'data-tips on a toolbar',
        react: '<Cluster tips>',
        detail:
          'Shows the aria-label of each icon button inside as a hint, with the key from aria-keyshortcuts or data-keys. The buttons need nothing else. Set data-tip-side to top (default), bottom, left or right.',
      },
      {
        html: 'data-appearance="outline"',
        react: 'appearance="outline"',
        detail: 'The colors of a menu, for a hint with a definition or a link.',
      },
      {
        html: 'data-size="lg"',
        react: 'size="lg"',
        detail: 'More room and larger text, for a sentence.',
      },
      {
        html: 'data-align, data-gap, data-arrow',
        react: 'align, gap, arrow',
        detail:
          'Line the hint up with an edge of the anchor, set the distance in pixels, or point at the anchor.',
      },
      {
        html: 'data-open-delay',
        react: 'openDelay',
        detail:
          'Milliseconds before a pointer opens it, 400 by default. The next hint in a row opens at once.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
