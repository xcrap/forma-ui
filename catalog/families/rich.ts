import {
  ChartNoAxesCombined,
  Command,
  GalleryHorizontal,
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
        html: '[data-ui="carousel"]',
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
    ],
  },
  {
    id: 'chart',
    name: 'Chart',
    category: 'Data display',
    icon: ChartNoAxesCombined,
    description:
      'Compare series with bars, lines or filled areas and explore their values in a table.',
    api: [
      {
        html: 'figure[data-ui="chart"]',
        react: '<Chart title data />',
        detail:
          'Each table row supplies a text label and a numeric value. Negative values share a zero baseline.',
      },
      {
        html: 'data-variant="line|bar|area"',
        react: 'variant',
        detail: 'Use bars for discrete comparisons, or lines and filled areas for trends.',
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
        html: 'data-density="compact", --ui-chart-height',
        react: 'density="compact"',
        detail:
          'Drop the axes for a small trend beside a stated number, or set the plot height with the variable.',
      },
      {
        html: 'data-format, td[data-value]',
        react: 'format',
        detail:
          'Pass Intl.NumberFormat options as JSON to show currency, percentages or units. A cell with data-value keeps its own text.',
      },
      {
        html: 'data-scale="fit"',
        react: 'scale="fit"',
        detail:
          'Start the axis of a line near its lowest value. Bars and areas always start at zero.',
      },
      {
        html: 'data-empty="No data yet"',
        react: 'emptyText',
        detail: 'Words for the plot while the table has no numbers.',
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
        html: '[data-ui="command"]',
        react: '<CommandPalette label trigger items />',
        detail: 'The button opens a native dialog and focuses its search field.',
      },
      {
        html: '[data-command], data-keywords',
        react: 'items[], onSelect(value)',
        detail:
          'Use buttons for callbacks or links for navigation. Arrow keys move among matches and Enter activates a result.',
      },
      {
        html: 'data-shortcut="/"',
        react: 'shortcut="/"',
        detail:
          'An optional Control or Command shortcut opens or closes this instance. Use unique shortcuts on a page.',
      },
      {
        html: 'ui:before-open-change, ui:open-change',
        react: 'open, defaultOpen, onOpenChange(open)',
        detail:
          'Control the palette or follow it. In HTML the events come from the dialog element, preventDefault() on the first refuses it, and dialog.showModal() opens it from a script. The trigger is optional.',
      },
      {
        html: 'data-inline',
        react: 'inline',
        detail:
          'Display the search and results directly on the page. The dialog presentation opens from a button or shortcut.',
      },
      {
        html: '[data-command-group]',
        react: 'items[].group, items[].description',
        detail:
          'Organize related results under headings and add a second line of context. Empty groups disappear as the query changes.',
      },
      {
        html: '[data-ui="icon"], kbd[data-part="shortcut"], data-tone="danger"',
        react: 'items[].icon, items[].shortcut, items[].tone',
        detail:
          'Add a leading icon, show a key hint at the end of the row, or mark a destructive action. Bind the keys yourself.',
      },
      {
        html: '[data-part="hints"]',
        react: 'hints',
        detail:
          'A line of keys under the results, for people with a keyboard and a mouse. In React a dialog has one by default; pass your own or null.',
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
        html: '[data-ui="context"]',
        react: '<ContextMenu label trigger items />',
        detail:
          'The trigger supports touch, Enter, arrow down and Shift+F10. Right-click anywhere in the region.',
      },
      {
        html: '[role="menuitem"][data-value]',
        react: 'items[], onSelect(value)',
        detail:
          'Items can navigate or emit ui:context-select. Arrow keys, Home and End move focus.',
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
        html: '[data-ui="icon"], kbd[data-part="shortcut"]',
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
        html: 'ui:before-open-change, ui:open-change',
        react: 'open, defaultOpen, onOpenChange(open)',
        detail:
          'Control the menu or follow it. In HTML, preventDefault() on the first event refuses the change, and menu.showPopover() opens it from a script. Dropdown accepts the same items.',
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
        html: 'form[data-ui="composer"]',
        react: '<Composer label name />',
        detail: 'A named textarea participates in regular form submission and native validation.',
      },
      {
        html: 'ui:compose',
        react: 'onSend(text, formData)',
        detail:
          'Handle a draft locally or submit it to a server. Prevent the native event to handle submission in application code.',
      },
      {
        html: 'button[type="submit|reset"]',
        react: 'sendLabel, clearLabel, actions',
        detail: 'Control/Command+Enter submits. Reset brings back the initial message.',
      },
      {
        html: 'data-inline, data-variant="input"',
        react: 'inline, variant, rows, maxRows',
        detail:
          'Put actions alongside a growing one-line reply, or use the input style for a feedback field.',
      },
      {
        html: '[data-part="header|footer|leading|trailing"]',
        react: 'header, footer, actionsLeading, actionsTrailing',
        detail:
          'Place an attachment preview above the draft, supporting text below, or independent tools beside the submit action.',
      },
      {
        html: 'input[type="file"][data-attachments]',
        react: 'attachments',
        detail:
          'Choose single or multiple files, restrict accepted types and include them in FormData. Users can remove the selection before sending.',
      },
      {
        html: 'data-submit-key="enter|mod-enter"',
        react: 'submitKey',
        detail:
          'Choose Enter or Control/Command+Enter. Shift+Enter inserts a line break and composing text stays in the field.',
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
    id: 'editor',
    name: 'Rich text editor',
    category: 'Forms',
    icon: SquarePen,
    description:
      'Edit structured paragraphs, headings and lists with selection-aware formatting and undo.',
    api: [
      {
        html: '[data-ui="editor"]',
        react: 'defaultText, defaultHTML',
        detail:
          'Initialize with plain text or saved HTML. The lazy-loaded editor parses formatting against its schema and supports clipboard editing and undo. Lists pasted from Word or a web page stay lists, and Shift+Enter starts a new line in the same paragraph.',
      },
      {
        html: '[data-format]',
        react: 'tools',
        detail:
          'Choose bold, italic, inline code, paragraph, heading, bullet or ordered list, quote, lift, undo and redo.',
      },
      {
        html: 'textarea[data-part="value"]',
        react: 'name, onContentChange(html)',
        detail:
          'A named field submits normalized HTML. Listen for ui:editor-change to receive edits.',
      },
      {
        html: 'data-markdown',
        react: 'markdown',
        detail:
          'Turn a typed heading mark, list marker or quotation mark at the start of a paragraph into structured content.',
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
        html: 'ui:kanban-move',
        react: 'cards, onCardsChange(next)',
        detail:
          'The bubbling, cancelable event supplies card, source, destination and next sibling. React supports controlled and uncontrolled boards.',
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
        html: '[data-part="subheading"], section > footer',
        react: 'lanes[].description, lanes[].footer',
        detail: 'Clarify what belongs in a lane or link to its related workflow.',
      },
      {
        html: 'data-empty on [data-part="cards"]',
        react: 'emptyText',
        detail: 'Show a short message in a lane that holds no cards.',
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
        html: '[data-ui="popover"]',
        react: '<Popover trigger label>',
        detail: 'Pass arbitrary form controls or content as children.',
      },
      {
        html: 'popovertarget, popover="auto"',
        react: 'Generated invoker and panel',
        detail:
          'Click outside or press Escape to dismiss. The panel is repositioned within the viewport.',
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
        html: 'ui:before-open-change, ui:open-change',
        react: 'open, defaultOpen, onOpenChange(open)',
        detail:
          'Control the panel or follow it. In HTML, preventDefault() on the first event refuses the change and panel.showPopover() opens it from a script. Use popover="manual" to refuse an outside click as well. The trigger is optional.',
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
        html: '[data-ui="tooltip"]',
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
    ],
  },
] as const satisfies readonly ComponentDoc[];
