import {
  Bold,
  CircleDot,
  CircleGauge,
  ContactRound,
  Flag,
  GitCommitHorizontal,
  Heading1,
  Heading2,
  Hexagon,
  Hourglass,
  Link2,
  MoveHorizontal,
  ListOrdered,
  MessageSquareWarning,
  PanelTop,
  Pilcrow,
  RectangleHorizontal,
  Route,
  Rows3,
  Ruler,
  Shapes,
  SlidersHorizontal,
} from 'lucide-react';
import type { ComponentDoc } from './types';

export const essentials = [
  {
    id: 'brand',
    name: 'Brand',
    category: 'Navigation',
    icon: Hexagon,
    description: 'Link a product mark and name to its home.',
    api: [
      {
        html: 'href',
        react: 'href',
        detail: 'Provide the real home URL. The entire lockup is one link.',
      },
      {
        html: '[data-part="mark"]',
        react: 'mark',
        detail:
          'A letter, an icon, an svg or a picture. The mark is optional, because the visible name supplies the accessible one.',
      },
      {
        html: 'Anchor content',
        react: 'children',
        detail: 'Supply the product or workspace name.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg. The mark grows with the name.',
      },
      {
        html: 'data-display="mark"',
        react: 'display="mark"',
        detail: 'Show the mark alone. The name is hidden, so give the link an aria-label.',
      },
      {
        html: '<a>',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
    ],
  },
  {
    id: 'breadcrumbs',
    name: 'Breadcrumbs',
    category: 'Navigation',
    icon: Route,
    description: 'Show the path to the current page.',
    api: [
      {
        html: '<ol> and <li>',
        react: 'items',
        detail: 'List ancestors in order. Each item has a label and an optional href.',
      },
      {
        html: 'aria-current="page"',
        react: 'last item',
        detail: 'The last destination represents the current page. Omit href to render plain text.',
      },
      {
        html: 'aria-label',
        react: 'label',
        detail: 'Give each breadcrumb landmark a meaningful name.',
      },
      {
        html: 'data-separator="slash"',
        react: 'separator',
        detail: 'Choose chevron (default) or slash between the items.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: '[data-fui="dropdown"] in a <li>',
        react: 'maxItems',
        detail:
          'When a path has more steps than this, the ones in the middle wait in a menu behind three dots. The first step and the last ones stay.',
      },
      {
        html: 'data-truncate',
        react: 'truncate',
        detail:
          'Keep the path on one line and cut long names. The first step stays whole, and the current page is cut last.',
      },
      {
        html: '<a>',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
    ],
  },
  {
    id: 'callout',
    name: 'Callout',
    category: 'Feedback',
    icon: MessageSquareWarning,
    description: 'Bring a change, warning or next action into view.',
    api: [
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'Choose neutral, accent, info, success, warning or danger.',
      },
      {
        html: '[data-part="heading"]',
        react: 'heading',
        detail: 'Describe the status in words so color is supplementary.',
      },
      {
        html: '[data-part="icon"]',
        react: 'icon',
        detail: 'An optional leading icon aligns with the first line.',
      },
      {
        html: '[data-part="body"]',
        react: 'children',
        detail:
          'Add supporting text and actionable links. Use role="alert" only for urgent dynamic updates.',
      },
      {
        html: 'data-appearance="outline | solid | ghost"',
        react: 'appearance',
        detail:
          'Soft is the default. Outline has a colored line, solid the full color, and ghost no box at all.',
      },
      {
        html: 'data-size="sm | lg"',
        react: 'size="sm | lg"',
        detail: 'Changes the padding and the text.',
      },
      {
        html: '[data-part="actions"]',
        react: 'actions',
        detail: 'One or two buttons under the text.',
      },
      {
        html: 'data-layout="inline"',
        react: 'layout="inline"',
        detail:
          'Puts the actions at the end of the row. They go under the text when the callout is narrow.',
      },
      {
        html: 'button[data-part="dismiss"], fui:dismiss',
        react: 'dismissible, dismissLabel, onDismiss',
        detail:
          'Adds a close button. It hides the callout, moves the focus to what follows and stores nothing. preventDefault() keeps it.',
      },
    ],
  },
  {
    id: 'flag',
    name: 'Flag',
    category: 'Data display',
    icon: Flag,
    description: 'Identify a country or territory alongside its name.',
    api: [
      {
        html: 'data-country',
        react: 'country',
        detail:
          'Use an ISO 3166-1 alpha-2 code. The bundled set also includes selected territories and subdivisions such as GB-SCT.',
      },
      {
        html: 'role="img" and aria-label',
        react: 'label',
        detail:
          'Supply a localized country name. A printed code is the fallback for an unknown flag.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md, lg, or text for one as high as the text around it.',
      },
      {
        html: 'data-shape',
        react: 'shape',
        detail: 'Switch from a rectangle to a circle.',
      },
    ],
  },
  {
    id: 'heading',
    name: 'Heading',
    category: 'Layout',
    icon: Heading2,
    description: 'Set the document outline and heading scale separately.',
    api: [
      {
        html: 'h1 through h6',
        react: 'level',
        detail: 'Pick the semantic level for the surrounding section. React defaults to h2.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md (default), lg, xl, 2xl or display independently from the heading level. The two largest follow the width of the window.',
      },
      {
        html: 'data-tone, data-align',
        react: 'tone, align',
        detail: 'Choose muted or one of the tones, and start, center or end.',
      },
      {
        html: 'data-lines="1" to "4"',
        react: 'lines',
        detail: 'Cuts the text after that many lines, for a card or a row of fixed height.',
      },
    ],
  },
  {
    id: 'icon',
    name: 'Icon',
    category: 'Data display',
    icon: Shapes,
    description: 'Use a named editorial icon at any control size.',
    api: [
      {
        html: 'data-icon',
        react: 'name',
        detail:
          'Supported names: activity, archive, arrow-down, arrow-left, arrow-right, arrow-up, bell, bold, bookmark, calendar, captions, chart-column, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-up-down, circle, circle-alert, circle-check, circle-check-solid, circle-dashed, circle-x, clock, code, columns-2, command, copy, credit-card, download, ellipsis, external-link, eye, eye-off, file, file-text, flag, folder, folder-open, funnel, globe, grid, grip-vertical, heading, highlighter, history, house, image, inbox, info, italic, key-round, layers, layout-dashboard, life-buoy, link, list, list-ordered, loader-circle, lock, log-out, mail, map-pin, maximize-2, megaphone, menu, message-square, minus, monitor, moon, outdent, package, palette, panel-left, panel-right, paperclip, pause, pencil, pilcrow, play, plus, printer, quote, receipt, redo, refresh-cw, rotate-ccw, search, send, settings, shopping-bag, slash, sliders-horizontal, sliders-vertical, sparkles, star, store, strikethrough, sun, tag, text-align-center, text-align-end, text-align-justify, text-align-start, ticket-percent, trash-2, trending-down, trending-up, triangle-alert, truck, underline, undo, upload, user, users, video, volume-2, volume-x, wallet, x, zap.',
      },
      {
        html: 'data-icon="custom" and style="--fui-icon-image: url(…)"',
        react: 'src',
        detail: 'A drawing of your own from an SVG file. Its shape takes the color of the text.',
      },
      {
        html: 'role="img" and aria-label',
        react: 'label',
        detail:
          'Supply a standalone icon name. Mark icons next to visible text aria-hidden="true", the React default when label is omitted.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md or lg, or text for one as high as the text around it. Without a size it follows the control it stands in.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'Choose muted, accent, info, success, warning or danger. The default inherits the text color.',
      },
    ],
  },
  {
    id: 'item',
    name: 'Item',
    category: 'Data display',
    icon: Rows3,
    description: 'Pair a destination with a description and a trailing action cue.',
    api: [
      {
        html: '<a>, <button>, <div>',
        react: 'href, onClick',
        detail:
          'With a destination the row is a link, with an action a button, and with neither a plain row.',
      },
      {
        html: '[data-part="content"] > strong, small',
        react: 'children, description',
        detail: 'A primary label and an optional second line identify the destination.',
      },
      {
        html: '[data-part="leading"], [data-part="trailing"]',
        react: 'leading, trailing',
        detail: 'Supply an icon, an avatar or a badge.',
      },
      {
        html: '[data-part="actions"], a[data-part="link"]',
        react: 'actions',
        detail:
          'Buttons at the end. They stand beside the link of the row, not in it, so both can be reached.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: 'data-appearance, data-tone',
        react: 'appearance, tone',
        detail:
          'Outline has a frame (default), soft has a fill and ghost has neither. A tone colors any of them.',
      },
      {
        html: 'aria-current, data-selected, aria-disabled',
        react: 'selected, disabled',
        detail: 'Mark the chosen row, or one that cannot be followed now.',
      },
      {
        html: 'ul[data-fui="item-list"]',
        react: '<ItemList>',
        detail:
          'Rows under each other with a hairline between them. Give it data-appearance="outline" for one frame around all.',
      },
      {
        html: '<a>',
        react: 'linkAs',
        detail: 'Render a row with an href through the link component of your router.',
      },
    ],
  },
  {
    id: 'swipe-list',
    name: 'Swipe list',
    category: 'Data display',
    icon: MoveHorizontal,
    description: 'Pull a row aside to see what can be done with it.',
    api: [
      {
        html: 'ul > li > [data-fui="item"]',
        react: '<SwipeList>, <SwipeListItem>, <Item>',
        detail:
          'A plain list with an Item in every row. A little pull opens the actions. A far one lets the outermost action take the whole width, and letting go does it.',
      },
      {
        html: 'button[value] in [data-part="actions"]',
        react: '<SwipeAction value> in actions of the Item',
        detail:
          'Real buttons, which a pointer, a key and a screen reader find at the end of the row. The script makes the tiles beside a pulled row from them.',
      },
      {
        html: 'aria-label, data-label',
        react: 'label, aria-label',
        detail:
          'The name of the button. Its tile says the same, or the shorter words of data-label. In React, label is for the tile, and aria-label can say more.',
      },
      {
        html: 'data-side="start"',
        react: 'side="start"',
        detail: 'This action is on the other side of the row, where reading begins.',
      },
      {
        html: 'data-leaves',
        react: 'leaves',
        detail:
          'The row leaves the list with this action. In HTML the script takes it out. In React take it out of your data, and the others close over it. Without the attribute the row goes back to its place.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'What the color of a tile means: accent, info, success, warning or danger. Without it the tile is gray. The button at the end of the row is always quiet.',
      },
      {
        html: 'fui:swipe-action',
        react: 'onAction',
        detail:
          'Comes from the row. event.detail has the value of the button, leaves, and the reason: swipe for a far pull, press for a button or a tile. Call preventDefault(), or return false in React, and the row goes back.',
      },
      {
        html: 'event.detail.waitUntil()',
        react: 'onAction, returning a promise',
        detail:
          'Hand over a promise for your server, and the tile shows that it is busy. If the promise fails or answers false, the row comes back.',
      },
      {
        html: 'event.detail.undo()',
        react: 'Put the row back in your data',
        detail:
          'The row opens its gap again and comes from the side to which it left. It also brings back one whose server has not answered yet, and the answer no longer counts. Offer it with notifyUndo from Toast.',
      },
      {
        html: 'data-shape="round"',
        react: 'shape="round"',
        detail: 'Round buttons without words in place of the tiles.',
      },
      {
        html: '[data-part="actions"], data-actions-label',
        react: 'actionsLabel',
        detail:
          'The buttons are a toolbar with a name, such as “Actions for Ana Freitas”. Write other words on the list, with {name} where the title of the item belongs.',
      },
      {
        html: 'Touch',
        react: 'Touch',
        detail:
          'Scrolling up and down always stays with the page. On touch nothing shows that a row can be pulled, and not everybody can pull. Offer the same actions on the page that the row opens too.',
      },
      {
        html: 'Trackpad',
        react: 'Trackpad',
        detail:
          'Two fingers open and close a row, but never do what it offers. No browser says when they let go.',
      },
      {
        html: 'Without the script',
        react: 'Before the script',
        detail: 'The buttons stand at the end of every row.',
      },
    ],
  },
  {
    id: 'link',
    name: 'Link',
    category: 'Navigation',
    icon: Link2,
    description: 'Lead to another page, by itself or in a line of words.',
    api: [
      {
        html: 'a[data-fui="link"]',
        react: 'href, children',
        detail:
          'It takes the font and the size of the words around it. A plain link in [data-fui="text"] looks the same without the attribute.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'Without it the link has the main color. Muted steps back, neutral has the color of the words around it, and accent, info, success, warning and danger say what it leads to.',
      },
      {
        html: 'data-underline="always | hover | none"',
        react: 'underline',
        detail:
          'The line is there from the start (default), with the pointer, or never. In a line of words keep it: color alone does not tell everyone that this is a link.',
      },
      {
        html: '[data-fui="icon"] in the link',
        react: '<Icon> in children',
        detail:
          'An icon before or after the words, as large as they are. Arrows turn over in a language that runs from right to left.',
      },
      {
        html: 'data-external, target="_blank", [data-part="sr-label"]',
        react: 'external, externalLabel',
        detail:
          'A small arrow for a link that leaves the site. React opens a new tab, unless target says something else, and adds words for screen readers, which externalLabel replaces. In HTML write both yourself. Inside a paragraph, leave no space before the closing tag.',
      },
      {
        html: '<a>',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
      {
        html: 'No disabled link',
        react: 'No disabled prop',
        detail:
          'A link always leads somewhere. Where it cannot now, write the words without a link and say why, or use a Button that is disabled.',
      },
    ],
  },
  {
    id: 'navbar',
    name: 'Navbar',
    category: 'Navigation',
    icon: PanelTop,
    description: 'Navigate sections with a menu that adapts to its container.',
    api: [
      {
        html: 'aria-label',
        react: 'label',
        detail: 'Name the navigation landmark and use real anchors for destinations.',
      },
      {
        html: '[data-part="trigger"]',
        react: 'menuLabel',
        detail:
          "Where scripts run, a narrow bar folds its links behind this button. In HTML, start with aria-expanded=\"false\", so it is folded from the first paint. Escape closes it and restores focus. For a button with only an icon, give the icon here and its name as aria-label, in React with parts={{ trigger: { 'aria-label': 'Menu' } }}.",
      },
      {
        html: '[data-part="links"]',
        react: 'children',
        detail:
          'Set aria-current="page" on the active link. Without scripts the links are always visible.',
      },
      {
        html: '[data-part="links"] > [data-fui="dropdown"]',
        react: '<Dropdown label>',
        detail:
          'A menu among the links. Its button looks like them, and is marked when the page in view is one of its rows. Write the pages in the panel as plain links. On a narrow bar they unfold under the button.',
      },
      {
        html: '[data-fui="brand"]',
        react: 'brand',
        detail: 'Optionally place a home link before the menu.',
      },
      {
        html: '[data-part="actions"]',
        react: 'actions',
        detail:
          'Buttons at the end, such as search or sign in. They stay in view when the links fold.',
      },
      {
        html: 'data-breakpoint',
        react: 'breakpoint',
        detail:
          'The width of the bar itself, not of the window, under which the links fold: sm (default) is 24rem, md 40rem and lg 56rem.',
      },
      {
        html: 'data-current',
        react: 'current',
        detail:
          'How the link of the page in view is marked. Without it the link has a ground. Choose underline, or text for its color alone.',
      },
      {
        html: 'data-size, data-appearance="frameless"',
        react: 'size, appearance',
        detail:
          'Choose sm, md (default) or lg. A frameless bar has no ground and no border, for a header that has its own.',
      },
      {
        html: 'data-placement="bottom"',
        react: 'placement="bottom"',
        detail:
          'The bar at the bottom of a phone: an icon over each name, all links in view, and no menu button. Write it last in the page, where it sticks to the edge and keeps clear of the system’s own line.',
      },
      {
        html: 'data-placement="bottom" data-appearance="floating"',
        react: 'placement="bottom" appearance="floating"',
        detail:
          'The same bar, floating over the page, for two to five links. While the page scrolls down it draws itself together around the page in view, and on the way up it is back. A press on the small bar brings it back too, and a press on the page in view goes to its top. Without scripts it is a plain bar.',
      },
      {
        html: 'data-labels',
        react: 'labels',
        detail:
          'The words in a floating bar: all (default) has one under every icon, current only the one of the page in view, beside its icon, and none has icons alone. A screen reader says all of them. A word without room ends in an ellipsis, or in current makes room for its icon.',
      },
      {
        html: '[data-part="links"] > a > [data-part="label"]',
        react: '<span data-part="label">',
        detail: 'The word of a link in a floating bar. Write it after the icon.',
      },
      {
        html: '[data-part="links"] > a[aria-current="page"]',
        react: 'aria-current="page"',
        detail:
          'The mark of a floating bar goes to this link when your router moves the attribute, and the whole bar comes back. It stays at the bottom while the page is replaced.',
      },
      {
        html: '[data-part="actions"] > button, [data-fui="dropdown"]',
        react: 'actions',
        detail:
          'The main action beside a floating bar: one Button with an icon, which is round and as high as the bar here. In a Dropdown its menu grows out of the button and covers it.',
      },
    ],
  },
  {
    id: 'page-header',
    name: 'Page header',
    category: 'Layout',
    icon: Heading1,
    description: 'Say where someone is, what the page holds and what can be done.',
    api: [
      {
        html: 'header[data-fui="page-header"] > [data-part="heading"] > h1[data-part="title"]',
        react: 'title, level',
        detail:
          'The title of the page, an h1 by default. Give it another level where the page has a title already. A long title wraps into lines of the same length.',
      },
      {
        html: '[data-part="description"]',
        react: 'description',
        detail: 'One or two lines under the title.',
      },
      {
        html: '[data-part="above"]',
        react: 'above',
        detail: 'Over the title: breadcrumbs, or a link back to the list.',
      },
      {
        html: '[data-part="count"], [data-part="beside"]',
        react: 'count, beside',
        detail:
          'After the last word of the title: a quiet number of the same size, or something small such as a badge.',
      },
      {
        html: '[data-part="actions"]',
        react: 'actions',
        detail:
          'Buttons on the line of the title. Where they do not fit beside the text they go under it, each in one piece, so a short button stays beside a title on a phone.',
      },
      {
        html: '[data-part="below"]',
        react: 'children',
        detail: 'What belongs to the head of the page, such as tabs or a filter bar.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md (default) or lg. The two larger titles follow the width of the window.',
      },
      {
        html: 'data-divider',
        react: 'divider',
        detail: 'A quiet line under it all.',
      },
    ],
  },
  {
    id: 'pagination',
    name: 'Pagination',
    category: 'Navigation',
    icon: ListOrdered,
    description: 'Move through pages with links or change the results in place with buttons.',
    api: [
      {
        html: 'a[rel="prev"], a[rel="next"], button[data-part="previous"], button[data-part="next"]',
        react: 'previousLabel, nextLabel',
        detail:
          'Give each arrow a visible label. Previous stops at the first page and Next stops at the last.',
      },
      {
        html: 'a[data-page]',
        react: 'pages',
        detail: 'Provide real URLs. Each page accepts href, optional label and accessibleLabel.',
      },
      {
        html: '<li data-part="gap" aria-hidden="true">',
        react: 'count, href(page), siblings',
        detail:
          'For many pages, give their number and a function that returns each address. The first and last pages stay in view. siblings sets how many numbers appear on each side of the current page.',
      },
      {
        html: 'button[type="button"][data-page]',
        react: 'count, current, onPageChange(page)',
        detail:
          'For results without URLs, omit href and pages. The buttons request a page starting at 1. Update current when the results arrive. The current page button is disabled. Use links for pages that must work without scripts.',
      },
      {
        html: 'button[disabled], aria-busy="true"',
        react: 'disabled, loading',
        detail:
          'Either option prevents changes to the page and the number of rows. loading also marks the navigation busy for assistive technology.',
      },
      {
        html: '[data-part="status"], data-layout="compact"',
        react: 'layout="compact"',
        detail:
          'Show “3 of 13” between two arrows. A long row of numbers changes to this by itself where it has no room.',
      },
      {
        html: '[data-part="summary"]',
        react: 'summary',
        detail: 'What is in view, such as “1–20 of 312”. It stands at the start of the row.',
      },
      {
        html: '[data-part="page-size"] with a <select>',
        react: 'pageSize, pageSizes, onPageSizeChange',
        detail: 'Let people choose how many rows a page has. It stands at the end of the row.',
      },
      {
        html: 'data-size, data-appearance, data-tone',
        react: 'size, appearance, tone',
        detail:
          'Choose sm, md (default) or lg. outline draws a frame around every page and solid fills the current one. tone colors the current one.',
      },
      {
        html: 'aria-current="page"',
        react: 'current',
        detail: 'Number the first page 1. Links navigate normally unless you handle the change.',
      },
      {
        html: 'data-page-target',
        react: 'targetId',
        detail:
          'Optional ID of a sibling result container. Children carry data-page="1", "2" and so on, and the links switch between them. Give hidden to all but the current one, so nothing moves when the script starts. Without scripts all of them show.',
      },
      {
        html: 'fui:before-page-change, fui:page-change',
        react: 'onPageChange(page)',
        detail:
          'The first event carries detail.page when a button is pressed or a link is followed. Call preventDefault() on a link to load the page yourself. The second event follows a change in the target. In React, onPageChange receives the page number.',
      },
      {
        html: '<a>',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
    ],
  },
  {
    id: 'profile',
    name: 'Profile',
    category: 'Data display',
    icon: ContactRound,
    description: 'Show a person’s identity and role together.',
    api: [
      {
        html: '[data-part="identity"] > strong, small',
        react: 'name, detail',
        detail: 'Supply the name and optionally a role, team or account address.',
      },
      {
        html: '[data-part="avatar"]',
        react: 'avatar, src, presence',
        detail:
          'React makes an avatar from the name. Pass a picture, or an avatar of your own. The visible name already identifies the person.',
      },
      {
        html: 'data-size, data-orientation="vertical"',
        react: 'size, orientation',
        detail: 'Choose sm, md (default) or lg, and put the picture over the name.',
      },
      {
        html: 'Containing link or button',
        react: 'parent element',
        detail: 'The profile itself is static and can be placed inside a link or menu trigger.',
      },
    ],
  },
  {
    id: 'radio',
    name: 'Radio',
    category: 'Forms',
    icon: CircleDot,
    description: 'Choose one option from a labeled set.',
    api: [
      {
        html: 'type="radio" and name',
        react: 'Radio name',
        detail:
          'Give every option the same name for native exclusivity, keyboard arrows and form submission.',
      },
      {
        html: 'checked | disabled',
        react: 'defaultChecked, checked, disabled',
        detail:
          'Use defaultChecked for an initial choice, or checked with onChange for a controlled field.',
      },
      {
        html: 'fieldset[data-fui="radio-group"] + legend',
        react: 'RadioGroup legend, hideLegend, layout',
        detail:
          'Group options with a meaningful legend. Set data-variant, or layout in React, to inline, cards or tiles. data-part="sr-label" on the legend keeps it for assistive technology only.',
      },
      {
        html: 'data-part="tiles", "tile" and "picture"',
        react: 'RadioGroup layout="tiles" with options[].picture',
        detail:
          'A picture above each name, for a choice that is easier to see than to read. The picture is only looked at: it is inert, hidden from assistive technology, and stands beside the label.',
      },
      {
        html: 'data-error-required',
        react: 'data-error-required',
        detail:
          'Say what is missing when no choice was made and the radios are required. The words appear below the group once someone tries to submit.',
      },
      {
        react: 'size, tone',
        html: 'data-size, data-tone',
        detail: 'Set them on one radio, or as size and tone on the group for all of them.',
      },
      {
        react: 'RadioGroup options, name, value, onValueChange',
        html: '—',
        detail:
          'A shorter way to write a group in React. Each option has a value, a label and maybe a description, an icon, a picture or disabled.',
      },
    ],
  },
  {
    id: 'skeleton',
    name: 'Skeleton',
    category: 'Feedback',
    icon: RectangleHorizontal,
    description: 'Reserve space while a profile, image or text is loading.',
    api: [
      {
        html: 'data-shape',
        react: 'shape',
        detail:
          'Choose line, text, avatar, button or block. Decorative placeholders are hidden from assistive technology.',
      },
      {
        html: '--fui-skeleton-width, --fui-skeleton-height',
        react: 'style',
        detail: 'Set dimensions that match the incoming content to prevent layout shifts.',
      },
      {
        html: 'role="status" on the group',
        react: 'surrounding status',
        detail:
          'Give the loading group one accessible name. Motion follows the visitor’s reduced-motion preference.',
      },
      {
        html: 'data-animation="static"',
        react: 'animation="static"',
        detail: 'Turn off the shimmer for a placeholder that stays on screen.',
      },
      {
        html: 'data-shape="text" with a span for each line',
        react: 'lines',
        detail:
          'Lines as high as the text around them, so the words that arrive move nothing. The last one is shorter.',
      },
      {
        html: 'data-shape="button", data-size="sm | lg"',
        react: 'shape="button", size',
        detail: 'The size of the avatar or the button it stands for.',
      },
      {
        html: 'Real content inside',
        react: 'children',
        detail:
          'Put the real thing inside with sample content, for a placeholder of exactly its size.',
      },
      {
        html: 'data-animation="pulse"',
        react: 'animation="pulse"',
        detail: 'Fades in place instead of the shimmer, which suits many small shapes.',
      },
    ],
  },
  {
    id: 'slider',
    name: 'Slider',
    category: 'Forms',
    icon: SlidersHorizontal,
    description: 'Adjust a numeric value with a labeled native range.',
    api: [
      {
        html: 'min, max, step',
        react: 'min, max, step',
        detail:
          'Set limits and increments on the native range input. Arrow keys adjust by one step.',
      },
      {
        html: 'data-unit',
        react: 'unit',
        detail: 'An optional suffix appears in the connected output and accessible value.',
      },
      {
        html: 'fui:format',
        react: 'format',
        detail:
          'Say the value in other words, like a time or a price. In HTML, listen to the event and set event.detail.text from event.detail.value. It bubbles, so one listener on the document also gets the first value. Added later, dispatch fui:refresh on the slider.',
      },
      {
        html: 'value',
        react: 'value or defaultValue',
        detail:
          'Listen to the input event in HTML, or onChange in React. After changing .value from a script, dispatch input to refresh the output.',
      },
      {
        html: 'label[for], output[for]',
        react: 'label, id',
        detail: 'The React wrapper connects the label, numeric value and range automatically.',
      },
      {
        react: 'defaultValue={[20, 80]}',
        html: 'two inputs in <div data-part="control">',
        detail:
          'A range with two thumbs. Each input has its own name, and neither thumb passes the other.',
      },
      {
        react: 'endName, thumbLabels',
        html: 'name, aria-label on both inputs',
        detail:
          'With two thumbs: the field name of the upper one, and what a screen reader calls each of them.',
      },
      {
        react: 'onValueChange',
        html: 'input event',
        detail: 'Get the value as a number while the thumb moves, or both numbers of a range.',
      },
      {
        react: 'marks',
        html: 'list, datalist',
        detail: 'Values to aim for under the track, with a label where the option has one.',
      },
      {
        react: 'orientation="vertical"',
        html: 'data-orientation="vertical"',
        detail:
          'Stands upright, with the greatest value at the top. Its length is --fui-slider-height.',
      },
      {
        react: 'size, tone',
        html: 'data-size, data-tone',
        detail: 'The thickness of the track and the thumb, and what the value means.',
      },
      {
        react: 'showValue={false}',
        html: 'no output',
        detail: 'Leave the value out where something else shows it.',
      },
      {
        react: 'amounts={[0, 2, 5, 3]}',
        html: 'data-amounts="0 2 5 3"',
        detail:
          'How much there is at each place, from the lowest value to the highest, above the line. 30 to 60 numbers look best. One for each step stands between two values, and one more stands on the values, as with years. Press or pull anywhere on it, and pull between two thumbs to move both. Not for an upright slider.',
      },
      {
        react: 'face="curve"',
        html: 'data-face="curve"',
        detail: 'One soft curve instead of bars.',
      },
      {
        react: 'amountsLabel',
        html: 'data-amounts-label',
        detail:
          'What the amounts show, in a short sentence for a screen reader, such as “Most places cost between €75 and €160.”',
      },
      {
        react: 'inputTarget="from-id to-id"',
        html: 'data-input-target="from-id to-id"',
        detail:
          'The ids of number fields that say the same as the thumbs, the lower one first. What is typed moves the thumb, and what does not fit goes to the nearest value that does when the field is left. In React, give these fields a defaultValue.',
      },
      {
        react: 'hideLabel',
        html: 'data-part="sr-label" on the label',
        detail: 'Keeps the label for a screen reader only, where a title says the same.',
      },
    ],
  },
  {
    id: 'knob',
    name: 'Knob',
    category: 'Forms',
    icon: CircleGauge,
    description: 'Turn a dial to set an amount that is worth its space.',
    api: [
      {
        html: 'min, max, step',
        react: 'min, max, step',
        detail:
          'Set limits and increments on the native range input. Where the range goes below zero, the ring is lit from zero.',
      },
      {
        html: 'label[for], output[for]',
        react: 'label, id',
        detail:
          'The label names the input and stands under the number. With a line in its place it is only read out.',
      },
      {
        html: 'value',
        react: 'value or defaultValue, onValueChange',
        detail:
          'Listen to input while it turns and to change when it is let go. After changing .value from a script, dispatch input or fui:refresh, and the needle glides there.',
      },
      {
        html: 'data-unit',
        react: 'unit',
        detail: 'What follows the number, such as °, % or a word with a space before it.',
      },
      {
        html: 'data-now',
        react: 'now',
        detail:
          'How it is now, where the value is what it shall become. The ring is lit between the two. A small knob has no room for the figure.',
      },
      {
        html: '<p data-part="line">',
        react: 'line',
        detail:
          'Words under the number: data-above, data-same, data-below and data-off, for the value beside how it is now. {value} and {now} stand for the numbers. In React it can be a function too. A small knob shows the label instead.',
      },
      {
        html: 'fui:format',
        react: 'format',
        detail:
          'Say the value in other words, like a time or a price. In HTML, listen to the event and set event.detail.text from event.detail.value, and event.detail.line for the words under it. It also asks for both ends, to find the size of the number, so only write words in it.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md (default) or lg. --fui-knob-size sets any other width. It never gets wider than its container.',
      },
      {
        html: 'data-face',
        react: 'face',
        detail: 'What the ring is made of: ticks (default), dots or a line.',
      },
      {
        html: 'data-detent',
        react: 'detent',
        detail:
          'How far the long marks are apart. The needle rests on them while it is turned, and Page Up and Page Down go from one to the next. Without it you get round numbers, counted from min where a mark for each step has no room.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'The color of the needle, for what the value means.',
      },
      {
        html: 'disabled',
        react: 'disabled',
        detail: 'It cannot be turned and is not sent. The value stays to be read.',
      },
    ],
  },
  {
    id: 'ruler',
    name: 'Ruler',
    category: 'Forms',
    icon: Ruler,
    description: 'Slide a scale under a needle to set an amount exactly, out of many.',
    api: [
      {
        html: 'min, max, step',
        react: 'min, max, step',
        detail:
          'Set limits and increments on the native range input. The scale has a mark for every step.',
      },
      {
        html: 'label[for], output[for]',
        react: 'label, id',
        detail:
          'The label names the input and stands over the number. In the output, put the unit into a small element, so it looks the same before the script has come.',
      },
      {
        html: '<label data-part="sr-label">',
        react: 'hideLabel',
        detail: 'Only read the name out, where a heading already says it.',
      },
      {
        html: 'value',
        react: 'value or defaultValue, onValueChange',
        detail:
          'Listen to input while it slides and to change once it has come to rest. Who presses something else in the meantime, or sends the form, gets the value at which it will rest. After changing .value from a script, dispatch input or fui:refresh, and the scale glides there.',
      },
      {
        html: 'fui:ruler-slide',
        react: 'onSlide',
        detail:
          'The exact place while it moves, also between two steps, for a photo that turns or a light that gets brighter with it. The value of the form is always a whole step.',
      },
      {
        html: 'A press on the number, or 0–9',
        react: '<Ruler />',
        detail:
          'The number becomes a field to type in, because a far value takes a finger two or three throws. Enter or a press elsewhere takes the number, and Escape leaves it as it was.',
      },
      {
        html: 'data-unit',
        react: 'unit',
        detail: 'What follows the number, such as °, % or a word with a space before it.',
      },
      {
        html: 'fui:format',
        react: 'format',
        detail:
          'Say the value in other words, like a time or a price. In HTML, listen to the event and set event.detail.text from event.detail.value. It also asks for the figures on the scale, so keep the words short. Such a value cannot be typed.',
      },
      {
        html: 'input[list], datalist',
        react: 'list',
        detail:
          'A datalist gives single figures another name, with the value and the label of an option. They are there before a script of the page has run.',
      },
      {
        html: 'data-detent',
        react: 'detent',
        detail:
          'How far the long marks are apart, in the unit of the value. They have the figures, and Page Up and Page Down go from one to the next. Without it, every tenth mark is long.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md (default) or lg. --fui-ruler-width sets its width and --fui-ruler-gap how far the marks are apart.',
      },
      {
        html: 'data-face',
        react: 'face',
        detail: 'The scale lies on a straight tape (default) or on an arc.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'The color of the needle, for what the value means.',
      },
      {
        html: 'disabled',
        react: 'disabled',
        detail: 'It cannot be moved and is not sent. The value stays to be read.',
      },
    ],
  },
  {
    id: 'text',
    name: 'Text',
    category: 'Layout',
    icon: Pilcrow,
    description: 'Set body copy, secondary details and inline links.',
    api: [
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md or lg. Text wraps at a readable maximum line length.',
      },
      {
        html: 'data-tone, data-align',
        react: 'tone, align',
        detail:
          'Choose muted or one of the tones, and start, center or end. Links and emphasis remain ordinary HTML.',
      },
      {
        html: 'data-lines="1" to "4"',
        react: 'lines',
        detail: 'Cuts the text after that many lines.',
      },
      {
        html: 'data-layout="article"',
        react: 'layout="article"',
        detail:
          'Sets the plain headings, lists, quotes and pictures that an editor or a CMS puts inside. Set --fui-text-gap and --fui-text-line-height for its rhythm, or data-paragraphs="indent" and paragraphs for indented paragraphs without a space between them.',
      },
    ],
  },
  {
    id: 'timeline',
    name: 'Timeline',
    category: 'Data display',
    icon: GitCommitHorizontal,
    description: 'Present an ordered history or a sequence of steps.',
    api: [
      {
        html: 'ol[data-fui="timeline"]',
        react: '<Timeline>',
        detail: 'Keep events in chronological order and give the list an accessible name.',
      },
      {
        html: 'strong, time, p',
        react: 'heading, time, dateTime, children',
        detail: 'Give each event a short label and optionally a time and a description.',
      },
      {
        html: 'li[data-state]',
        react: '<TimelineItem state>',
        detail:
          'Choose complete, current or upcoming. A current item also gets aria-current="step".',
      },
      {
        html: 'li[data-tone]',
        react: 'tone',
        detail: 'Color one event by what happened, such as danger for a delivery that failed.',
      },
      {
        html: 'li > [data-part="icon"]',
        react: 'icon',
        detail: 'An icon in a larger circle in place of the dot.',
      },
      {
        html: 'li[data-part="group"]',
        react: '<TimelineGroup heading level>',
        detail:
          'The name of a day over the events that belong to it. It is an h3 unless you say another level.',
      },
      {
        html: 'data-times="start"',
        react: 'times="start"',
        detail: 'Puts the times in a column before the dots, where there is room for one.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: 'data-orientation, data-variant',
        react: 'orientation, variant',
        detail:
          'Lay the events out horizontally, or choose activity to line up the digits in their times.',
      },
    ],
  },
  {
    id: 'hold-button',
    name: 'Hold button',
    category: 'Actions',
    icon: Hourglass,
    description: 'Hold it to the end for what cannot be undone.',
    api: [
      {
        html: 'click',
        react: 'onClick',
        detail:
          'Listen as with any button. There is one click, at the end of the hold. Only a listener that catches clicks on their way down (capture) hears every press. On touch it comes while the finger is still down, and a browser may refuse to open a window, a file dialog or its payment sheet then. Take a Button for those.',
      },
      {
        html: 'Two presses',
        react: 'Two presses',
        detail:
          'Not everybody can hold. After a short press the button asks for a second one and waits for four seconds. Screen readers, voice control and switches press without holding. For them and for a keyboard it says so aloud and waits for twenty seconds.',
      },
      {
        html: 'Without the script',
        react: 'Before the script',
        detail:
          'It is a plain button then, and acts at the first press. Where that would be a loss, let your server ask again, or open an Alert dialog that is there without a script. Once enhance() runs, no press gets through before the button is ready.',
      },
      {
        html: 'data-duration',
        react: 'duration',
        detail:
          'How long to hold, in milliseconds. The default is 1000. With less motion the time stays, and the level comes in steps.',
      },
      {
        html: 'data-appearance="solid"',
        react: 'appearance="solid"',
        detail:
          'For the main action of a page. The default is soft, which says that the first press does nothing yet.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'Use danger for what cannot be undone. Accent, info, success and warning are there too.',
      },
      {
        html: 'data-size, data-full-width',
        react: 'size, fullWidth',
        detail: 'Choose sm, md (default) or lg, at the heights of a Button, or fill the width.',
      },
      {
        html: 'data-shape="round"',
        react: 'shape="round"',
        detail: 'The icon stands in a ring that closes, and the words are below it.',
      },
      {
        html: 'data-icon-only',
        react: 'iconOnly',
        detail:
          'A small round one for a single icon. Give it an aria-label that says to hold, such as Hold to delete. A short press shows its words above it.',
      },
      {
        html: '[data-fui="icon"]',
        react: 'icon',
        detail: 'Before the words, or in the ring.',
      },
      {
        html: 'data-busy="auto", fui:action',
        react: 'onClick, returning a promise',
        detail:
          'It is busy while the work runs, as a Button is. In HTML, hand the promise to event.detail.waitUntil(). For a form, put the attribute on the button or on the form.',
      },
      {
        html: 'aria-busy="true", aria-disabled="true"',
        react: 'loading',
        detail:
          'Show yourself that it is busy. In React this wins over the promise, and the tick then comes after a promise only.',
      },
      {
        html: 'data-done-tick',
        react: 'doneTick',
        detail:
          'Fill up and show a tick when it went well: after the promise, or at once where there is none. After four seconds the button is ready again. With stay it keeps the tick until you take the value away. A form that goes to your server without data-busy shows none.',
      },
      {
        html: 'disabled',
        react: 'disabled',
        detail: 'Nobody can press it. One that is held at that moment lets go.',
      },
      {
        html: 'data-holding-label, data-again-label, data-done-label',
        react: 'holdingLabel, againLabel, doneLabel',
        detail:
          'The words for the three moments: Keep holding, Press again and Done. The button is as wide as the longest, so nothing moves.',
      },
    ],
  },
  {
    id: 'toggle',
    name: 'Toggle',
    category: 'Actions',
    icon: Bold,
    description: 'Press a button to enable or disable a persistent choice.',
    api: [
      {
        html: 'aria-pressed',
        react: 'defaultPressed',
        detail: 'Keep a stable button label. Space and Enter both work on the native button.',
      },
      {
        html: 'data-controlled, fui:toggle',
        react: 'pressed, onPressedChange',
        detail:
          'A controlled button emits its intended next state without overriding application state. Uncontrolled buttons update automatically.',
      },
      {
        html: 'data-size, disabled',
        react: 'size, disabled',
        detail: 'Choose sm, md or lg. A disabled button ignores keyboard and pointer activation.',
      },
      {
        html: 'data-tone, data-appearance',
        react: 'tone, appearance',
        detail:
          'The color while it is on: accent, info, success, warning or danger. Choose soft (default), solid to fill it, or ghost for a toolbar, without a frame while it is off.',
      },
      {
        html: '[data-part="count"]',
        react: 'count',
        detail: 'A number after the label, such as how many people saved the story.',
      },
      {
        html: 'data-inset',
        react: 'inset',
        detail:
          'Line up the words or the glyph of a ghost toggle with the edge around it: start, end or block, or several with a space between them.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
