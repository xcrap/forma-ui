import {
  Files,
  IdCard,
  Keyboard,
  Megaphone,
  OctagonAlert,
  SquareSplitHorizontal,
} from 'lucide-react';
import type { ComponentDoc } from './types';

export const surfaces = [
  {
    id: 'alert-dialog',
    name: 'Alert dialog',
    category: 'Feedback',
    icon: OctagonAlert,
    description: 'Ask before an action that is hard to take back.',
    api: [
      {
        html: 'dialog[data-fui="dialog"][role="alertdialog"]',
        react: '<AlertDialog>',
        detail:
          'The native dialog inside a [data-fui="alert-dialog"] wrapper. A click outside does nothing, Escape cancels, and focus returns to where it was. For a form or for content, use Dialog.',
      },
      {
        html: 'h1, [data-part="description"]',
        react: 'title, description',
        detail:
          'Ask the question and name the thing, then say what will happen. Both are read out when the dialog opens.',
      },
      {
        html: 'data-dialog-open="id"',
        react: 'trigger, triggerProps',
        detail:
          'The button that opens the dialog. In HTML it also works on a menu item. In React, set open from the item. Focus then goes back to the button of the menu.',
      },
      {
        html: '[data-part="confirm"], [data-part="cancel"]',
        react: 'confirmLabel, cancelLabel',
        detail:
          'Repeat the verb of the question instead of “Yes” or “OK”. The cancel button has focus when the dialog opens.',
      },
      {
        html: 'data-tone="danger" with data-variant="danger" on confirm',
        react: 'tone="danger"',
        detail: 'Marks an action that destroys something. The default is neutral.',
      },
      {
        html: '[data-part="icon"]',
        react: 'icon',
        detail: 'An optional icon above the title. It takes its color from the tone.',
      },
      {
        html: 'input[data-phrase="…"]',
        react: 'phrase, phraseLabel',
        detail:
          'The confirm button stays disabled until this text is typed. Capital letters matter, extra spaces do not. Keep it for what cannot be undone.',
      },
      {
        html: 'fui:confirm event',
        react: 'onConfirm',
        detail:
          'Return a promise, or pass promises to event.detail.waitUntil(), to show the work on the confirm button. The dialog closes when all of it is done and stays open when any of it fails. preventDefault() also keeps it open.',
      },
      {
        html: '[data-part="error"][role="alert"][hidden]',
        react: 'errorText',
        detail:
          'Appears when the promise rejects, and goes away on the next attempt. Always write one if you use a promise, because without it the reader only sees the button stop.',
      },
      {
        html: 'showModal(), close(), fui:open-change event',
        react: 'open, defaultOpen, onOpenChange(open, { reason })',
        detail:
          'Control the dialog from your own state, for example without a trigger. In HTML, dialog.returnValue is “confirm” after the action and “cancel” or empty otherwise.',
      },
      {
        html: 'data-size="sm | lg"',
        react: 'size="sm | lg"',
        detail: 'Smaller for one short question, larger when the reader has to compare or type.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'The color of the icon: accent, info, success or warning. Only danger also colors the button.',
      },
    ],
  },
  {
    id: 'hover-card',
    name: 'Hover card',
    category: 'Data display',
    icon: IdCard,
    description: 'Preview the person or story behind a link.',
    api: [
      {
        html: '[data-fui="hover-card"] > a[href]',
        react: 'children',
        detail:
          'One real link. A tap, a click and a page without scripts all follow it, so everything in the card must also be on that page.',
      },
      {
        html: '[data-part="surface"][popover="hint"]',
        react: 'content',
        detail:
          'Opens on hover and on keyboard focus, stays while the pointer moves into it and closes with Escape. Inside a paragraph, build it from spans and images.',
      },
      {
        html: 'aria-describedby on the link',
        react: 'Added for you',
        detail: 'Points to the card, so screen readers offer the same preview as a description.',
      },
      {
        html: '[data-part="cover"], [data-part="title"], [data-part="description"], [data-part="meta"]',
        react: 'The same attributes in content',
        detail:
          'Ready styles for an image that runs to the edges, a title, a line of text and facts.',
      },
      {
        html: 'data-position',
        react: 'position',
        detail:
          'Prefer bottom (default), top, left or right. The card moves to the other side when it does not fit. With no room to the left or right it opens below or above, so it never covers its link.',
      },
      {
        html: 'data-open-delay, data-close-delay',
        react: 'openDelay, closeDelay',
        detail:
          'Milliseconds, 400 and 200 by default. Moving straight from one card to the next link skips the wait.',
      },
      {
        html: 'fui:open-change event',
        react: 'onOpenChange(open, { reason })',
        detail: 'Use it to load the preview the first time the card opens.',
      },
      {
        html: 'data-tap="open"',
        react: 'tap="open"',
        detail:
          'A finger cannot hover. With this the first tap shows the card and the next one follows the link, which suits a mark too small to be a link alone. The anchor can then also be a button, which only shows the card.',
      },
      {
        html: 'a[data-part="source"]',
        react: '<SourceMark count name href content>',
        detail:
          'The small mark of a source in a text, with its card. It is made for the answer of Work steps and works in any text.',
      },
      {
        html: 'data-size="sm | lg"',
        react: 'size="sm | lg"',
        detail: 'Changes the largest width, the padding and the title.',
      },
      {
        html: 'data-align, data-gap, data-arrow',
        react: 'align, gap, arrow',
        detail:
          'Line the card up with the start (the default), the center or the end of its link, set the distance in pixels, or point at the link.',
      },
    ],
  },
  {
    id: 'banner',
    name: 'Banner',
    category: 'Feedback',
    icon: Megaphone,
    description: 'Tell everyone on the page about one thing.',
    api: [
      {
        html: '[data-fui="banner"] > [data-part="strip"]',
        react: '<Banner>',
        detail:
          'A strip across the whole page, above the navigation. A note that belongs to one section goes in a Callout, and the result of an action in a Toast.',
      },
      {
        html: 'role="region", aria-label',
        react: 'label',
        detail: 'Names the strip as a landmark. Use a different name for each banner on a page.',
      },
      {
        html: '[data-part="message"] with an optional strong',
        react: 'children, heading',
        detail: 'One sentence. The heading is a few words in front of it, on the same line.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'Choose neutral (default), accent, info, success, warning or danger.',
      },
      {
        html: 'data-appearance="outline | solid"',
        react: 'appearance',
        detail:
          'Soft is the default. Outline keeps the ground of the page, and solid fills the strip with the color of the tone.',
      },
      {
        html: '[data-part="icon"], [data-part="action"]',
        react: 'icon, action',
        detail:
          'An icon and one link or small button. In a narrow page the action moves under the message.',
      },
      {
        html: 'button[data-part="dismiss"]',
        react: 'dismissible, dismissLabel',
        detail: 'Adds a close button. Leave it out while the message still matters.',
      },
      {
        html: 'fui:dismiss event, hidden',
        react: 'onDismiss, hidden',
        detail:
          'Dismissing hides the strip, moves focus to what comes after it and stores nothing. Remember the choice in the handler, or call event.preventDefault() to keep the strip. In React, once you pass hidden, only that prop shows or hides it.',
      },
      {
        html: 'hidden = false',
        react: 'key',
        detail:
          'A dismissed strip stays hidden when only its text changes. Give each message its own key, for example <Banner key={message.id}>{message.text}</Banner>. In HTML, set hidden to false after you change the text.',
      },
      {
        html: 'data-size="sm | lg"',
        react: 'size="sm | lg"',
        detail: 'Changes the height of the strip and its text.',
      },
      {
        html: 'data-align="start"',
        react: 'align="start"',
        detail: 'Begins at the edge instead of in the middle of a wide page.',
      },
    ],
  },
  {
    id: 'empty-state',
    name: 'Empty state',
    category: 'Feedback',
    icon: Files,
    description: 'Explain an empty place and offer the next step.',
    api: [
      {
        html: 'data-kind',
        react: 'kind',
        detail: 'Choose first-use (default), no-results or error. Each one has its own icon.',
      },
      {
        html: 'h3[data-part="title"]',
        react: 'title, level',
        detail: 'Say what is missing or what to do. Pick the heading level that fits the page.',
      },
      {
        html: '[data-part="description"]',
        react: 'description',
        detail: 'One line of help.',
      },
      {
        html: '[data-part="actions"]',
        react: 'actions',
        detail: 'One or two buttons or links, the main one first.',
      },
      {
        html: '[data-part="illustration"], [data-part="sign"]',
        react: 'icon, illustration',
        detail:
          'The icon follows the kind. Pass another one, put your own picture in its place, or pass null to leave it out.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm for a panel, md (default) or lg for a whole page.',
      },
      {
        html: 'data-surface="dashed | soft"',
        react: 'surface',
        detail: 'A dashed outline around a place that can be filled, or a quiet ground.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'The color of the icon. An error is red without it.',
      },
      {
        html: 'data-align="start"',
        react: 'align="start"',
        detail: 'Begins at the edge, for a panel whose text does too.',
      },
    ],
  },
  {
    id: 'compare',
    name: 'Image compare',
    category: 'Data display',
    icon: SquareSplitHorizontal,
    description: 'Drag a line between two versions of an image.',
    api: [
      {
        html: '[data-part="before"], [data-part="after"]',
        react: 'before, after',
        detail:
          'Two images with the same proportions, each with its own alt text. Without scripts they sit side by side.',
      },
      {
        html: 'input[type="range"]',
        react: 'defaultPosition, position',
        detail:
          'A native range moves the line with a pointer, the arrow keys and Page Up and Down. On touch screens you drag the line itself, so a swipe still scrolls the page. The value is how much of the first image shows, from 0 to 100. In HTML, give the frame the same place for the time before the script runs: --fui-compare-position: 58%.',
      },
      {
        html: 'input event',
        react: 'onPositionChange(position)',
        detail: 'Receives the new position while the line moves.',
      },
      {
        html: 'aria-label on the input',
        react: 'label',
        detail: 'Names the line, for example “Divider between the proof and the final print”.',
      },
      {
        html: '[data-part="label"]',
        react: 'beforeLabel, afterLabel',
        detail: 'Short names in the corners. Each one is covered together with its image.',
      },
      {
        html: 'data-orientation="vertical"',
        react: 'orientation="vertical"',
        detail: 'Moves the line from top to bottom.',
      },
      {
        html: '<figcaption>',
        react: 'caption',
        detail: 'An optional line under the images.',
      },
      {
        html: '--fui-compare-color, --fui-compare-ink, --fui-compare-shade',
        react: 'style',
        detail:
          'Replace the white of the line, the handle and the label text, the arrows on the handle, and the ground under the labels. They stay the same in light and dark, because they lie on photographs.',
      },
    ],
  },
  {
    id: 'kbd',
    name: 'Keyboard key',
    category: 'Data display',
    icon: Keyboard,
    description: 'Show the keys of a shortcut.',
    api: [
      {
        html: '<kbd data-fui="kbd">',
        react: 'children',
        detail: 'One key with any text on it.',
      },
      {
        html: '<kbd data-fui="kbd"> with a <kbd> for each key',
        react: 'keys={[…]}',
        detail:
          'Keys that are held down together. Write keys pressed in turn as separate shortcuts.',
      },
      {
        html: '<kbd data-key="command">Command</kbd>',
        react: 'keys="command"',
        detail:
          'Names for command, control, option, shift, enter, escape, backspace, up, down, left and right. The cap shows the symbol and is read out by its text, so a button says “Publish Command Enter”.',
      },
      {
        html: '<dl data-fui="kbd-list">',
        react: '<KbdList>, <KbdItem label keys>',
        detail:
          'All the shortcuts of a page, with the keys at the end of each row. In HTML every row is a div with a dt and a dd.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: 'data-appearance',
        react: 'appearance',
        detail:
          'A raised cap by default. soft lies flat, for a page full of shortcuts. ghost has no cap at all, for a hint at the end of a line.',
      },
      {
        html: 'Inside a button, tooltip or menu',
        react: 'Inside Button, Tooltip or Dropdown',
        detail:
          'The caps lie flat and take the color of the control. In a menu they become plain text at the end of the row, like the shortcuts of a context menu.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
