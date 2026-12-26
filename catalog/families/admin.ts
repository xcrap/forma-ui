import { PanelBottom } from 'lucide-react';
import type { ComponentDoc } from './types';

export const admin = [
  {
    id: 'action-bar',
    name: 'Action bar',
    category: 'Actions',
    icon: PanelBottom,
    description: 'Keep the actions for a long form or for selected rows in reach.',
    api: [
      {
        html: 'last child of a form or a box',
        react: '<ActionBar>',
        detail:
          'It has a place of its own at the end and holds on to the bottom of the window until you get there, so it never covers the last field. A field that gets the focus scrolls clear of it, and while someone writes on a phone it stays at its place.',
      },
      {
        html: '[data-part="message"]',
        react: 'message, detail',
        detail:
          'What the bar is about, in a few words. A <small> in it is a second, quieter line. A screen reader says the message when the bar comes. F6 moves the focus to the bar, and back to where it was. When messages are on screen too, F6 goes to them first, because they leave by themselves.',
      },
      {
        html: '[data-part="actions"]',
        react: 'children',
        detail:
          'The buttons, the main one last. On a phone they go under the message, without the icons before their words.',
      },
      {
        html: '[data-part="dismiss"]',
        react: 'dismissLabel, onDismiss',
        detail:
          'A button at the end that closes the bar, and stays beside the message on a phone. With data-select="none" it unchecks the rows. Anywhere else your own script hides the bar.',
      },
      {
        html: 'data-show="changes"',
        react: 'show="changes"',
        detail:
          'Show the bar while the form around it differs from what it held at first. Undoing a change by hand counts too, and changes that the browser brings back after the Back button are still there. Discard is a reset button. Without JavaScript the bar is always there. When somebody sends the form and comes back, the page cannot know what the server did with it. A value that the page itself comes with is saved. For the others the bar says "Already sent" in place of its message, keeps its buttons and does not ask before leaving. As soon as one of them is changed again, it is an unsaved change. Replace those words with data-sent-label or setWords().',
      },
      {
        html: 'data-changed',
        react: 'changed',
        detail:
          'With data-show="changes", the form starts with something that is not saved: an answer of the server with what it has refused. A number says how many fields, and 0 is none. A reset only goes back to that answer, so make Discard a link to the page there. fui:saved takes it away.',
      },
      {
        html: '[data-part="count"]',
        react: '<span data-part="count">',
        detail: 'In the message: how many fields have changed, or how many rows are checked.',
      },
      {
        html: 'fui:saved on the bar',
        react: 'fui:saved on the ref',
        detail:
          'Send this event after saving without leaving the page. What the form holds then is the new start, and the bar goes. A reset button then goes back to the saved values, in all components and in React too. A password is not kept, a hidden field stays as it is, and in React a field with value or checked follows the page, so put its saved value back in onReset.',
      },
      {
        html: 'fui:refresh on the bar',
        react: 'fui:refresh on the ref',
        detail: 'Send this event after a script has changed a field, so the bar compares again.',
      },
      {
        html: 'fui:changes',
        react: 'onChanges(event)',
        detail:
          'Sent when the number of changed fields is another one, with { count, changed } in event.detail.',
      },
      {
        html: 'data-confirm-leave',
        react: 'confirmLeave',
        detail:
          'With data-show="changes", the browser asks before the page is closed or left with unsaved changes. A router that changes the page by itself, as in most React apps, does not make it ask. There, keep the number from onChanges and ask yourself. The guide on forms has an example.',
      },
      {
        html: 'data-part="selection" in a table-frame',
        react: 'selection',
        detail: 'Show the bar while rows of the table are checked. The table keeps the count.',
      },
      {
        html: 'data-layout="floating"',
        react: 'layout="floating"',
        detail: 'As wide as its content, in the middle. Otherwise it is as wide as its box.',
      },
      {
        html: 'data-theme="invert"',
        react: 'theme="invert"',
        detail:
          'Dark on a light page and light on a dark one, with everything in it: buttons, focus rings and menus.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Room around the actions and the size of the message: sm, md (default) or lg.',
      },
      {
        html: 'hidden',
        react: 'hidden',
        detail: 'Decide yourself when it shows. It is announced then as well.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
