import { FolderTree, ListChecks, PanelLeft, PanelsLeftBottom, TableOfContents } from 'lucide-react';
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
        html: '[data-fui="sidebar"] > [data-part="panel"] + [data-part="content"]',
        react: 'groups, children',
        detail:
          'The shell fills the window and scrolls its panel and its content apart. Wrap your page in a <main> inside the content. The examples leave it out, because the page around them has one. On paper only the content prints.',
      },
      {
        html: 'data-placement="start | end"',
        react: 'placement',
        detail:
          'The panel starts on the left in LTR and the right in RTL. Choose end to put it on the other side. In HTML, put the content before the panel and the toggle last in the bar so Tab follows the layout.',
      },
      {
        html: '[data-part="group"] with <ul>, <a> and <details>',
        react: 'groups',
        detail:
          'Each group has an optional label and a list of items. An item is a link with an icon, a count or a badge, or a section with links one level down.',
      },
      {
        html: '[data-part="action"]',
        react: 'groups[].action, groups[].items[].action',
        detail:
          'Place an icon button after the group heading or beside the link in its list item. Give it a name such as Edit Photography. The row action takes the place of the count on hover or focus. Touch screens keep both visible.',
      },
      {
        html: '[data-part="chips"] > ul',
        react: 'groups[].layout',
        detail:
          'Use chips for a group of short links that wrap onto more lines. In HTML wrap the list and give its links data-fui="badge". The icon rail hides chip groups and actions.',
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
          'Hold a brand, a profile, or a dropdown that opens from one. Both keep their mark or avatar on the rail. Icon buttons after the brand stand at the end of the row, and step aside on the rail.',
      },
      {
        html: '[data-part="search"]',
        react: 'search',
        detail:
          'A row above the groups for a Button, or for a Command palette whose own button it is. The button holds an icon, a <span data-part="label"> and a <kbd data-fui="kbd">. The rail keeps the icon.',
      },
      {
        html: '[data-part="groups"][data-pin="end"]',
        react: 'endGroups',
        detail:
          'A second block of groups, such as settings and help. It stays in view at the end of the panel while the groups before it scroll.',
      },
      {
        html: 'button[data-sidebar-toggle]',
        react: 'bar, SidebarTrigger',
        detail:
          'Any button with this attribute inside the shell toggles the panel. The bar has one beside the panel. Without a bar, place SidebarTrigger yourself. In the header it stays on the rail when no bar shows one. With collapseMode="hide" it has to be in the content.',
      },
      {
        html: 'aria-label on the buttons that toggle and close',
        react: 'toggleLabel, closeLabel',
        detail: 'Say what the button in the bar and the one in the sheet do. Translate them here.',
      },
      {
        html: 'data-variant="inset"',
        react: 'variant',
        detail: 'Choose flush (default), or inset to lift the content off the shell.',
      },
      {
        html: 'data-size, data-appearance="solid"',
        react: 'size, appearance',
        detail:
          'Choose sm, md (default) or lg for the links. solid fills the link of the page on screen with the accent color.',
      },
      {
        html: 'data-breakpoint',
        react: 'breakpoint',
        detail:
          'The width of the shell under which the panel becomes a sheet: sm (default) is 40rem, md 48rem, lg 64rem and xl 80rem.',
      },
      {
        html: 'data-scroll="page"',
        react: 'scroll="page"',
        detail:
          'The window scrolls instead of the content. The panel and the bar stay in view, and the address bar of a phone can go.',
      },
      {
        html: 'data-show="narrow" on the bar',
        react: 'barVisibility="narrow"',
        detail:
          'Show the bar only where the panel is a sheet, for pages with a header of their own.',
      },
      {
        html: 'data-remember',
        react: 'remember',
        detail:
          'A name to keep the folded panel and the open sections under, in this browser. They come back on the next page without moving.',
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
        html: 'fui:sidebar-change',
        react: 'onCollapsedChange',
        detail:
          'Fires with { collapsed } before the panel folds or unfolds. Call preventDefault() to keep it as it is.',
      },
      {
        html: 'fui:sidebar-sheet',
        react: 'onSheetChange',
        detail:
          'In a narrow shell the panel becomes a modal sheet. Escape, the backdrop, the close button and any link close it. This event comes first, with { open }. Call preventDefault() to keep the panel as it is.',
      },
      {
        html: '<a href>',
        react: 'linkAs',
        detail: 'Pass the link component of your router. It receives href and aria-current.',
      },
      {
        html: '--fui-sidebar-height',
        react: 'style',
        detail:
          'Set the height of the shell. The default is 100dvh. To put a Banner above it, place both in a flex column that is 100dvh high, and give the shell flex: 1.',
      },
      {
        html: '--fui-sidebar-width, --fui-sidebar-body-padding',
        react: 'style',
        detail:
          'Set the width of the open panel and the space around the page. The defaults are 16rem and 1.5rem.',
      },
    ],
  },
  {
    id: 'contents-rail',
    name: 'Contents rail',
    category: 'Navigation',
    icon: TableOfContents,
    description: 'Show the headings of a long text as fine lines that open into a list.',
    api: [
      {
        html: '<nav> with <ol> and <a href="#id">',
        react: 'items',
        detail:
          'A link for each heading, with a list in the list for the smaller ones. They are normal links: the address changes, Back works, and without a script it is a plain list. A link can lead to any element with an id.',
      },
      {
        html: 'data-article',
        react: 'article',
        detail:
          'In place of a list: the id of the element with the text. The list is made from the headings in it, and follows when they change. A heading without an id gets one from its words.',
      },
      {
        html: 'data-headings',
        react: 'headings',
        detail: 'Which headings to take from it, as a selector. The default is h1, h2, h3.',
      },
      {
        html: 'aria-label on <nav>',
        react: 'label',
        detail: 'Names the list for a screen reader. Without it the name is “On this page”.',
      },
      {
        html: 'The place of the <nav>',
        react: 'The place of ContentsRail',
        detail:
          'Put it first in the element that holds the text. It takes no room there, and stays in sight for as long as that element does. Leave 4rem beside the text for the lines. Where there is less, it is the button of a phone. What scrolls can be the page or any box around it.',
      },
      {
        html: 'data-placement="start | end"',
        react: 'placement',
        detail:
          'At which edge the lines stand: end (default) or start. The list opens where it covers no text. If there is no such room it lies over the text while it is open.',
      },
      {
        html: 'data-face="dots"',
        react: 'face',
        detail: 'Lines (default), or dots of which the one that is read is long.',
      },
      {
        html: 'data-layout="list"',
        react: 'layout="list"',
        detail:
          'Always open, in a column that you make for it. Below 36rem it is a button like the others, so make the column from that width on.',
      },
      {
        html: 'scroll-margin-top, scroll-padding-top',
        react: 'scroll-margin-top, scroll-padding-top',
        detail:
          'Under a header that stays in place, give the page (html) a scroll-padding-top of its height. The rail keeps clear of it too.',
      },
      {
        html: 'aria-current="location"',
        react: 'aria-current="location"',
        detail:
          'The script puts it on the link of the heading that is read. Watch it if your page has to know.',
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
          'The values of the open branches. Use expanded with onExpandedChange to control it. In HTML, dispatch fui:refresh on the root after you change these attributes yourself.',
      },
      {
        html: 'data-selected on <li>',
        react: 'selected, defaultSelected',
        detail: 'The value of the selected item. Several need selection="multiple".',
      },
      {
        html: 'data-selection="multiple", [data-part="check"]',
        react: 'selection="multiple"',
        detail:
          'A box on every row. The value is a list of rows without a branch, and each branch follows from what is below it. A branch in the list chooses all of it.',
      },
      {
        html: 'data-lazy on <li>, fui:tree-load',
        react: 'items[].lazy, onLoadItems(value)',
        detail:
          'For rows that are fetched when their branch opens. Add the <ul>, or give the item its items, and the spinner goes. If it fails, call detail.fail() or let the promise reject, and the branch folds again.',
      },
      {
        html: '<a data-part="item" href>',
        react: 'items[].href',
        detail:
          'Makes the row a link. Its chevron still opens and closes the branch without leaving the page.',
      },
      {
        html: '<a data-part="item">',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
      {
        html: '[data-fui="icon"], [data-part="meta"]',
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
        html: 'data-size, data-guides="none"',
        react: 'size, guides',
        detail: 'Choose sm, md (default) or lg, or remove the lines that mark each level.',
      },
      {
        html: 'fui:tree-expand, fui:tree-select',
        react: 'onExpandedChange(values), onSelectedChange(value)',
        detail:
          'Fire before the change with { value, expanded, values } and { value }. With several rows to choose the second one has { value, selected, values }. Call preventDefault() to stop it.',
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
        html: '--fui-resizable-height',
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
        html: '--fui-panel-size',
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
        html: 'fui:panel-change',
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
        html: 'fui:resize',
        react: 'onSizesChange(sizes)',
        detail:
          'Reports { sizes }, whole numbers in panel order, on every step. The event bubbles, so check event.target when groups are nested.',
      },
      {
        html: 'Keyboard',
        react: 'Keyboard',
        detail:
          'Arrow keys move the separator by 2, with Shift by 10. Home and End go to the limits. Double-click resets, and Escape cancels a drag. A single click shows two buttons for who cannot drag, which move it by 5.',
      },
      {
        html: 'data-appearance="outline"',
        react: 'appearance="outline"',
        detail: 'One line around the panels, without a ground or a shadow.',
      },
      {
        html: 'fui:set-sizes',
        react: 'sizes',
        detail:
          'Puts back a layout that you saved from the resize event. Send { sizes }, whole numbers that add up to 100.',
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
        html: '<ol data-fui="stepper">',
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
        html: 'data-size, data-tone',
        react: 'size, tone',
        detail:
          'Choose sm, md (default) or lg. tone is the color of what is done: accent (default), info, success, warning or danger.',
      },
      {
        html: '[data-part="content"] after the step',
        react: 'steps[].content',
        detail: 'What belongs to a step, such as its fields. It shows in the vertical direction.',
      },
      {
        html: '<a data-part="step" href>',
        react: 'steps[].href',
        detail: 'Use a link when the step has an address of its own.',
      },
      {
        html: '<a data-part="step">',
        react: 'linkAs',
        detail: 'Render the link through the link component of your router.',
      },
      {
        html: '<button data-part="step">',
        react: 'onStepSelect(value), steps[].selectable',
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
