import {
  Bold,
  CircleDot,
  ContactRound,
  Flag,
  GitCommitHorizontal,
  Heading2,
  Hexagon,
  ListOrdered,
  MessageSquareWarning,
  PanelTop,
  Pilcrow,
  RectangleHorizontal,
  Route,
  Rows3,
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
        detail: 'The mark is optional. The visible brand name supplies the accessible link name.',
      },
      {
        html: 'Anchor content',
        react: 'children',
        detail: 'Supply the product or workspace name.',
      },
      {
        html: 'data-display="mark"',
        react: 'display="mark"',
        detail: 'Show the mark alone. The name is hidden, so give the link an aria-label.',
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
        detail: 'Choose neutral, info, success, warning or danger.',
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
        detail: 'Choose sm, md or lg, or set --ui-flag-size to a CSS length.',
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
        detail: 'Choose sm, md, lg or xl independently from the heading level.',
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
          'Supported names: activity, archive, arrow-down, arrow-left, arrow-right, arrow-up, bell, bookmark, calendar, chart-column, check, chevron-down, chevron-left, chevron-right, circle-check, clock, copy, download, ellipsis, external-link, eye, file-text, flag, folder, globe, grid, house, image, inbox, info, layers, link, list, lock, mail, menu, message-square, minus, moon, pencil, plus, search, settings, sliders-horizontal, sparkles, star, sun, trash-2, triangle-alert, upload, user, users, x, zap, bold, italic, code, heading, pilcrow, list-ordered, quote, outdent, undo, redo, circle-alert, paperclip, rotate-ccw, send, slash, eye-off, panel-left, chevrons-up-down, chevron-up, grip-vertical, trending-up, trending-down, maximize-2, megaphone, folder-open, file, columns-2, key-round, credit-card, life-buoy, command, refresh-cw, sliders-vertical, panel-right, circle-x and loader-circle.',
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
          'Choose sm, md or lg. Set --ui-icon-size for a custom dimension. Icons inherit the current text color.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'Choose muted or accent. The default inherits the text color.',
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
        html: 'href',
        react: 'href',
        detail: 'Set a genuine destination for a linked row. A static HTML row may use a div.',
      },
      {
        html: '[data-part="content"]',
        react: 'children, description',
        detail: 'A primary label and optional second line identify the destination.',
      },
      {
        html: '[data-part="leading"], [data-part="trailing"]',
        react: 'leading, trailing',
        detail:
          'Supply an icon, avatar or badge. Keep additional interactive controls outside the anchor.',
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
          'Enhancement collapses narrow navigation to a menu button. Escape closes it and restores focus.',
      },
      {
        html: '[data-part="links"]',
        react: 'children',
        detail:
          'Set aria-current="page" on the active link. Links are always available before enhancement.',
      },
      {
        html: '[data-ui="brand"]',
        react: 'brand',
        detail: 'Optionally place a home link before the menu.',
      },
    ],
  },
  {
    id: 'pagination',
    name: 'Pagination',
    category: 'Navigation',
    icon: ListOrdered,
    description: 'Move through pages with real links or an in-place result list.',
    api: [
      {
        html: 'a[rel="prev"], a[rel="next"]',
        react: 'previousLabel, nextLabel',
        detail:
          'Optional adjacent-page links follow the current result and disable at the first or last page.',
      },
      {
        html: 'a[data-page]',
        react: 'pages',
        detail: 'Provide real URLs. Each page accepts href, optional label and accessibleLabel.',
      },
      {
        html: 'aria-current="page"',
        react: 'current',
        detail: 'Use a one-based current page. Without a target, links navigate normally.',
      },
      {
        html: 'data-page-target',
        react: 'targetId',
        detail:
          'Optional ID of a sibling result container. Children carry data-page="1", "2" and so on; enhancement switches which page is visible.',
      },
      {
        html: 'ui:page-change',
        react: 'DOM custom event',
        detail: 'In-place navigation emits detail.page from the selected link.',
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
        html: '[data-part="avatar"]',
        react: 'avatar',
        detail: 'Compose an Avatar or image. The visible name already identifies the person.',
      },
      {
        html: '[data-part="identity"]',
        react: 'name, detail',
        detail: 'Supply the name and optionally a role, team or account address.',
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
        html: 'fieldset[data-ui="radio-group"] + legend',
        react: 'RadioGroup legend, layout',
        detail:
          'Group options with a meaningful legend. Set data-variant, or layout in React, to inline or cards.',
      },
      {
        html: 'data-error-required',
        react: 'data-error-required',
        detail:
          'Say what is missing when no choice was made and the radios are required. The words appear below the group once someone tries to submit.',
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
          'Choose line, avatar or block. Decorative placeholders are hidden from assistive technology.',
      },
      {
        html: '--ui-skeleton-width, --ui-skeleton-height',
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
        html: 'ui:format',
        react: 'format',
        detail:
          'Say the value in other words, like a time or a price. In HTML, listen to the event and set event.detail.text from event.detail.value. It bubbles, so one listener on the document also gets the first value. Added later, dispatch ui:refresh on the slider.',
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
        html: 'data-tone',
        react: 'tone',
        detail:
          'Choose default, muted or accent. Semantic links and inline emphasis remain ordinary HTML.',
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
        html: 'ol[data-ui="timeline"]',
        react: 'Timeline',
        detail: 'Keep events in chronological order and give the list an accessible name.',
      },
      {
        html: 'li[data-state]',
        react: 'TimelineItem state',
        detail:
          'Choose complete, current or upcoming. A current item also gets aria-current="step".',
      },
      {
        html: 'strong, time, p',
        react: 'heading, children',
        detail: 'Give each event a short label and optional timestamp or description.',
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
        html: 'data-controlled, ui:toggle',
        react: 'pressed, onPressedChange',
        detail:
          'A controlled button emits its intended next state without overriding application state. Uncontrolled buttons update automatically.',
      },
      {
        html: 'data-size, disabled',
        react: 'size, disabled',
        detail: 'Choose sm, md or lg. A disabled button ignores keyboard and pointer activation.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
