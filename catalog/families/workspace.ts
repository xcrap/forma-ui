import { FolderTree, ListChecks, PanelLeft, PanelsLeftBottom } from 'lucide-react';
import type { ComponentDoc } from './types';

export const workspace = [
  {
    id: 'sidebar',
    name: 'Sidebar',
    category: 'Navigation',
    icon: PanelLeft,
    description: 'Frame an app with a side navigation that folds away.',
    api: [
      {
        html: '[data-ui="sidebar"] > [data-part="panel"] + [data-part="content"]',
        react: 'groups, children',
        detail:
          'The shell fills the window and scrolls its panel and its content apart. Wrap your page in a <main> inside the content. The examples leave it out, because the page around them has one. On paper only the content prints.',
      },
      {
        html: '[data-part="group"] with <ul>, <a> and <details>',
        react: 'groups',
        detail:
          'Each group has an optional label and a list of items. An item is a link with an icon, a count or a badge, or a section with links one level down.',
      },
      {
        html: 'aria-current="page"',
        react: 'current',
        detail:
          'The href of the page on screen. A section opens when that page is in it, and stays open when you leave.',
      },
      {
        html: 'aria-label on <nav>',
        react: 'label',
        detail: 'Names the navigation, and the sheet that replaces it in a narrow shell.',
      },
      {
        html: '[data-part="header"], [data-part="footer"]',
        react: 'header, footer',
        detail:
          'Hold a brand, a profile, or a dropdown that opens from one. Both keep their mark or avatar on the rail.',
      },
      {
        html: 'button[data-sidebar-toggle]',
        react: 'bar, SidebarTrigger',
        detail:
          'Any button with this attribute inside the shell toggles the panel. The bar over the content starts with one. Without a bar, place SidebarTrigger yourself.',
      },
      {
        html: 'data-variant="inset"',
        react: 'variant',
        detail: 'Choose flush (default), or inset to lift the content off the shell.',
      },
      {
        html: 'data-collapsed',
        react: 'collapsed, defaultCollapsed',
        detail:
          'Folds the panel to a rail of icons, with each label in a tip. Pass collapsed with onCollapsedChange to control it.',
      },
      {
        html: 'data-collapse-mode="hide"',
        react: 'collapseMode',
        detail:
          'Choose rail (default), or hide to remove the panel. Use hide when items have no icons.',
      },
      {
        html: 'ui:sidebar-change',
        react: 'onCollapsedChange',
        detail:
          'Fires with { collapsed } before the panel folds or unfolds. Call preventDefault() to keep it as it is. Save the value yourself if it should last.',
      },
      {
        html: 'ui:sidebar-sheet',
        react: 'onSheetChange',
        detail:
          'Below 40rem of shell width the panel becomes a modal sheet. This event reports { open }. Escape, the backdrop, the close button and any link close it.',
      },
      {
        html: '<a href>',
        react: 'linkAs',
        detail: 'Pass the link component of your router. It receives href and aria-current.',
      },
      {
        html: '--ui-sidebar-height',
        react: 'style',
        detail:
          'Set the height of the shell. The default is 100dvh. To put a Banner above it, place both in a flex column that is 100dvh high, and give the shell flex: 1.',
      },
      {
        html: '--ui-sidebar-width, --ui-sidebar-body-padding',
        react: 'style',
        detail:
          'Set the width of the open panel and the space around the page. The defaults are 15.5rem and 1.25rem.',
      },
    ],
  },
  {
    id: 'tree',
    name: 'Tree',
    category: 'Data display',
    icon: FolderTree,
    description: 'Browse files or sections that nest.',
    api: [
      {
        html: 'Nested <ul> and <li data-value>',
        react: 'items',
        detail:
          'Each item has a value, a label and, for a branch, its own items. The script adds the tree roles, so without it the markup stays a plain nested list.',
      },
      {
        html: 'aria-label',
        react: 'label',
        detail: 'Say what the tree holds, such as “Issue files”.',
      },
      {
        html: 'data-expanded on <li>',
        react: 'expanded, defaultExpanded',
        detail:
          'The values of the open branches. Use expanded with onExpandedChange to control it. In HTML, dispatch ui:refresh on the root after you change these attributes yourself.',
      },
      {
        html: 'data-selected on <li>',
        react: 'selected, defaultSelected',
        detail: 'The value of the selected item. One item can be selected at a time.',
      },
      {
        html: '<a data-part="item" href>',
        react: 'items[].href',
        detail:
          'Makes the row a link. Its chevron still opens and closes the branch without leaving the page.',
      },
      {
        html: '[data-ui="icon"], [data-part="meta"]',
        react: 'items[].icon, items[].meta',
        detail:
          'An icon before the label and a short note after it. A folder icon opens with its branch. A button or a field in a row keeps its own clicks and keys.',
      },
      {
        html: 'data-disabled on <li>',
        react: 'items[].disabled',
        detail: 'The item stays readable and can take focus, but cannot be selected.',
      },
      {
        html: 'data-size="sm", data-guides="none"',
        react: 'size, guides',
        detail: 'Use compact rows, or remove the lines that mark each level.',
      },
      {
        html: 'ui:tree-expand, ui:tree-select',
        react: 'onExpandedChange, onSelectedChange',
        detail:
          'Fire before the change with { value, expanded, values } and { value }. Call preventDefault() to stop it.',
      },
      {
        html: 'Keyboard',
        react: 'Keyboard',
        detail:
          'Up and Down move. Right opens a branch or enters it, Left closes it or goes to its parent, and both flip in right-to-left text. Home, End and typing jump, Enter opens, Space selects, * opens every sibling.',
      },
    ],
  },
  {
    id: 'resizable',
    name: 'Resizable',
    category: 'Layout',
    icon: PanelsLeftBottom,
    description: 'Let people divide the space between two or three panels.',
    api: [
      {
        html: '[data-part="panel"] and [data-part="handle"]',
        react: 'panels',
        detail:
          'Alternate panels with separators. The group is as tall as its container, or as its content when the container has no height.',
      },
      {
        html: '--ui-resizable-height',
        react: 'style',
        detail:
          'Height of the group while its panels are side by side or in rows. Longer panels scroll on their own.',
      },
      {
        html: 'data-stack="never"',
        react: 'stack',
        detail:
          'Below 40rem of its own width a horizontal group places its panels under each other, at the height of their content and without separators. Use never to keep short panels side by side.',
      },
      {
        html: '--ui-panel-size',
        react: 'panels[].defaultSize',
        detail:
          'Share of the whole, from 0 to 100. The layout holds without scripts. Panels without a size divide the rest, and a saved size of 0 starts closed.',
      },
      {
        html: 'data-min, data-max',
        react: 'panels[].min, panels[].max',
        detail: 'Limits in the same unit. The defaults are 10 and 100.',
      },
      {
        html: 'data-collapsible',
        react: 'panels[].collapsible',
        detail:
          'Drag the separator past half of the minimum, or press Enter on it, to close the panel. Enter opens it at the size it had before.',
      },
      {
        html: 'data-collapsed',
        react: 'panels[].collapsed, panels[].defaultCollapsed',
        detail:
          'Closes the panel. Set or remove it at any time, for example from a button in a toolbar. Provide that button when the panels can stack, because a closed panel stays closed and there is no separator to open it. The last open panel stays open.',
      },
      {
        html: 'ui:panel-change',
        react: 'panels[].onCollapsedChange',
        detail:
          'Fires with { index, collapsed } before the separator opens or closes a panel. Call preventDefault() to refuse. In React, pass collapsed and leave it as it is.',
      },
      {
        html: 'id on the panel',
        react: 'panels[].value',
        detail:
          'A name for the panel, and part of its id. Give every panel one when panels come and go, so the others keep their content.',
      },
      {
        html: 'aria-label on the separator',
        react: 'panels[].label',
        detail: 'Names the separator after the panel before it.',
      },
      {
        html: 'data-orientation="vertical"',
        react: 'orientation',
        detail: 'Choose horizontal (default) for columns or vertical for rows.',
      },
      {
        html: 'data-variant="framed"',
        react: 'variant',
        detail: 'Draw a border and a surface around the group.',
      },
      {
        html: 'ui:resize',
        react: 'onSizesChange',
        detail:
          'Reports { sizes }, whole numbers in panel order, on every step. The event bubbles, so check event.target when groups are nested.',
      },
      {
        html: 'Keyboard',
        react: 'Keyboard',
        detail:
          'Arrow keys move the separator by 2, with Shift by 10. Home and End go to the limits. Double-click resets, and Escape cancels a drag.',
      },
    ],
  },
  {
    id: 'stepper',
    name: 'Stepper',
    category: 'Navigation',
    icon: ListChecks,
    description: 'Show where someone is in a task with several steps.',
    api: [
      {
        html: '<ol data-ui="stepper">',
        react: 'steps',
        detail: 'List the steps in order. Each has a value, a label and an optional description.',
      },
      {
        html: 'aria-current="step" on [data-part="step"]',
        react: 'current',
        detail:
          'The value of the step on screen. Steps before it count as complete. Without it, or with a value that is not in the list, none of them do.',
      },
      {
        html: 'data-state="complete" on every <li>',
        react: 'complete',
        detail: 'Marks every step as complete, once the task is done.',
      },
      {
        html: 'data-state',
        react: 'steps[].state',
        detail: 'Set complete, current, upcoming or error when position alone does not say it.',
      },
      {
        html: '[data-part="state"]',
        react: 'stateLabels',
        detail: 'Hidden words that say the state of each step. Translate them here.',
      },
      {
        html: '<a data-part="step" href>',
        react: 'steps[].href',
        detail: 'Use a link when the step has an address of its own.',
      },
      {
        html: '<button data-part="step">',
        react: 'onStepSelect, steps[].selectable',
        detail:
          'Turns every step but the upcoming ones into a button, for flows inside one page. Set selectable to decide for one step, such as an unfinished one that was open before.',
      },
      {
        html: 'data-orientation="vertical"',
        react: 'orientation',
        detail:
          'Choose horizontal (default) or vertical. When a horizontal stepper has less than 7.5rem for each step, or 30rem in all, only the current step keeps its label.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
