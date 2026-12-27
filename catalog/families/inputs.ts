import { KeyRound, PanelsTopLeft, Star, TableColumnsSplit, Diff } from 'lucide-react';
import type { ComponentDoc } from './types';

/** The options that every control holding text has. */
const looks = [
  {
    react: 'size',
    html: 'data-size',
    detail:
      'Choose sm, md (default) or lg. The type, the padding and the icons go along, and it stays as high as a button of that size.',
  },
  {
    react: 'appearance',
    html: 'data-appearance',
    detail:
      'Choose outline (default), soft for a filled ground, underline, or ghost, which shows only the text until someone comes to edit it.',
  },
  {
    react: 'tone',
    html: 'data-tone',
    detail:
      'What the value means: accent, info, success, warning or danger. For a mistake, set aria-invalid.',
  },
];

export const inputs = [
  {
    id: 'segmented',
    name: 'Segmented control',
    category: 'Forms',
    icon: PanelsTopLeft,
    description: 'Choose one of a few short options that stay in view.',
    api: [
      {
        html: '<fieldset> and <legend>',
        react: 'legend, hideLegend',
        detail:
          'The legend names the control. Hide it with data-part="sr-label" when the context already does. In React, a FormField around it brings the name instead.',
      },
      {
        html: '[data-part="track"] > label',
        react: 'options',
        detail:
          'Two to five labels, or more with the ghost appearance. Each has a native radio, an optional icon and its text in a span. React takes value, label, icon and disabled.',
      },
      {
        html: 'name, value, checked',
        react: 'name, value, defaultValue, onValueChange',
        detail:
          'Radios submit and reset with their form. Listen to change in HTML, or onValueChange in React. Without a name, the React control stays out of the submitted data.',
      },
      {
        html: 'data-clearable, fui:before-segment-change',
        react: 'clearable',
        detail:
          'Press a choice again to clear it. Use the arrows, Home or End to move between buttons and Space or Enter to choose. In React, an empty string means no choice in value, defaultValue and onValueChange. In HTML, wrap each label in a span. The script adds the buttons. To refuse a change, call preventDefault() on the event.',
      },
      {
        html: 'required, data-error-required',
        react: 'required, data-error-required',
        detail:
          'Put required on every radio in HTML. A form that is sent without an answer shows a message under the control, in your words when the fieldset has them.',
      },
      {
        html: 'form, aria-invalid',
        react: 'form, aria-invalid',
        detail:
          'Set aria-invalid on the fieldset to mark the whole control. To belong to a form elsewhere on the page, put form on every radio in HTML, or on the component in React.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg. Heights match buttons, inputs and selects.',
      },
      {
        html: 'data-appearance, data-tone',
        react: 'appearance, tone',
        detail:
          'Choose soft (default), solid to fill the choice, outline to frame the control without a track, or ghost for words alone, which go on in the next line where they do not fit. tone colors the choice.',
      },
      {
        html: '[data-part="count"]',
        react: 'options[].count',
        detail: 'A number after the text, such as how many results an option has.',
      },
      {
        html: 'data-icon-only',
        react: 'iconOnly',
        detail:
          'Show icons alone. In HTML, name each radio with aria-label. React uses the option labels. The name shows as a hint on hover, and when the control is reached with Tab.',
      },
      {
        html: 'data-full-width',
        react: 'fullWidth',
        detail:
          'Fill the container. Options share one width while they fit. Otherwise each takes the width of its text, and the track scrolls sideways with the choice in view.',
      },
      {
        html: 'disabled',
        react: 'disabled',
        detail: 'Set it on the fieldset for the whole control, or on one radio or option.',
      },
    ],
  },
  {
    id: 'number-input',
    name: 'Number input',
    category: 'Forms',
    icon: Diff,
    description: 'Type a number, or step it up and down.',
    api: [
      {
        html: 'min, max, step',
        react: 'min, max, step',
        detail:
          'The browser does the stepping. A button is disabled once its next step would pass a limit.',
      },
      {
        html: '[data-part="decrement"], [data-part="increment"]',
        react: 'decrementLabel, incrementLabel',
        detail:
          'Hold a button to repeat. Both stay out of the tab order, because the arrow keys do the same from the field.',
      },
      {
        html: 'input and change events',
        react: 'onChange, onValueChange(value)',
        detail:
          'Every step sends input. Releasing the button sends change, once for each new value. After setting .value from a script, dispatch input to refresh the buttons. In React onValueChange gets the number, or null while the field is empty.',
      },
      {
        html: 'data-layout="split"',
        react: 'layout="split"',
        detail: 'Put a button on either side of a centered value, for small quantities.',
      },
      {
        html: '[data-part="addon"]',
        react: 'prefix, suffix',
        detail:
          'Show a unit before or after the value, or a control such as a currency select. Name a plain unit in the label too, or link it with aria-describedby.',
      },
      {
        html: 'data-error-min | max | step | required',
        react: 'data-error-min | max | step | required',
        detail:
          'What to say about a number that breaks a rule. The words appear below the control once someone leaves it or tries to submit. Without them the browser’s own sentence is used.',
      },
      {
        html: 'disabled, readonly, aria-invalid',
        react: 'disabled, readOnly, aria-invalid',
        detail:
          'Native states on the input. A disabled fieldset around it works too. React sends every prop except className and style to the input.',
      },
      ...looks,
      {
        react: 'fullWidth',
        html: 'data-full-width',
        detail: 'As wide as its container, where it would be as wide as its value.',
      },
    ],
  },
  {
    id: 'password-input',
    name: 'Password input',
    category: 'Forms',
    icon: KeyRound,
    description: 'Enter a password, check it and see what it still needs.',
    api: [
      {
        html: 'input event',
        react: 'onValueChange(value)',
        detail: 'Get what is in the field with every change.',
      },
      {
        html: 'autocomplete',
        react: 'autoComplete',
        detail:
          'Use current-password to sign in and new-password to choose one, so password managers fill and save it.',
      },
      {
        html: 'button[data-part="reveal"]',
        react: 'revealLabel',
        detail:
          'Shows the password and keeps the caret in place. It appears once its script runs, and hides the password again on submit and on reset.',
      },
      {
        html: '[data-part="caps-lock"]',
        react: 'capsLockLabel',
        detail: 'An optional note inside the field while caps lock is on.',
      },
      {
        html: '[data-part="requirements"] > [data-pattern]',
        react: 'requirements',
        detail:
          'Each item holds a regular expression, compiled with the u flag, and is ticked once the password matches. An invalid one is skipped and reported in the console. The list informs only. Add minlength or pattern to block submission, and check again on the server.',
      },
      {
        html: 'data-met-label, data-unmet-label',
        react: 'metLabel, unmetLabel',
        detail:
          'What a screen reader hears after each requirement, in place of Met and Not met. In HTML, set both on the list.',
      },
      {
        html: '<meter aria-label>',
        react: 'requirementsLabel',
        detail:
          'A bar with one segment for each requirement. It turns green when all of them are met.',
      },
      {
        html: 'fui:reveal',
        react: 'automatic',
        detail: 'Sent when the password is shown or hidden. event.detail.revealed holds the state.',
      },
      ...looks,
    ],
  },
  {
    id: 'rating',
    name: 'Rating',
    category: 'Forms',
    icon: Star,
    description: 'Give a score in stars, or show an average.',
    api: [
      {
        html: '[data-part="stars"] > label, legend[data-part="sr-label"]',
        react: 'legend, hideLegend, labels',
        detail:
          'Five native radios with the values 1 to 5. The text of each label names its star and is visually hidden. The legend can be hidden the same way.',
      },
      {
        html: 'name, value, checked',
        react: 'name, value or defaultValue',
        detail:
          'The rating submits and resets with its form. onValueChange receives a number, and zero for an empty rating. Without a name, the React control stays out of the submitted data.',
      },
      {
        html: 'required, data-error-required',
        react: 'required, data-error-required',
        detail:
          'Put required on every radio in HTML. A form that is sent without an answer shows a message under the stars, in your words when the fieldset has them.',
      },
      {
        html: 'form, aria-invalid',
        react: 'form, aria-invalid',
        detail:
          'Set aria-invalid on the fieldset to mark the whole control. To belong to a form elsewhere on the page, put form on every radio in HTML, or on the component in React.',
      },
      {
        html: 'label[data-part="clear"]',
        react: 'clearLabel',
        detail:
          'A last radio with an empty value clears the rating. It shows once a star is chosen. Leave it out when a rating is required, because an empty value would count as an answer. React does that by default.',
      },
      {
        html: 'role="img", data-value, aria-label',
        react: 'RatingValue',
        detail:
          'Show a score from 0 to 5 without a control, in steps of one half. The label carries the figure, which React rounds to one decimal.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: '--fui-rating-color',
        react: 'style',
        detail:
          'Replace the star color, which is the text color by default. Keep yours at 3:1 or more against the surface.',
      },
      {
        react: 'max',
        html: 'one label for each star',
        detail:
          'How many stars there are, five by default. For a score, set --fui-rating-max and --fui-rating-value in HTML.',
      },
      {
        react: 'readOnly',
        html: 'data-readonly, disabled',
        detail:
          'Show a rating that is sent with its form but takes no new answer. In HTML, disable the radios that are not chosen.',
      },
      {
        react: 'tone',
        html: 'data-tone',
        detail: 'A color with a meaning for the stars that are lit.',
      },
      {
        react: 'style',
        html: '--fui-rating-icon',
        detail:
          'A mask image in place of the star, such as a heart. What is not lit is the same shape in gray.',
      },
    ],
  },
  {
    id: 'button-group',
    name: 'Button group',
    category: 'Actions',
    icon: TableColumnsSplit,
    description: 'Join related actions into one control.',
    api: [
      {
        html: 'role="group", aria-label',
        react: 'label',
        detail: 'Name the group by what its actions share.',
      },
      {
        html: 'Child elements',
        react: 'children',
        detail:
          'Buttons, toggles and dropdowns, also inside a Tooltip, Popover or Dialog. Give them all the same size and, for solid buttons, the same variant. A row that does not fit scrolls sideways.',
      },
      {
        html: 'data-orientation="vertical"',
        react: 'orientation="vertical"',
        detail: 'Stack the members. Corners and shared lines follow.',
      },
      {
        html: 'data-size, data-full-width',
        react: 'size, fullWidth',
        detail:
          'One size for every button inside: sm, md or lg. At full width the buttons share the row.',
      },
      {
        html: '[data-fui="dropdown"] with a data-icon-only trigger',
        react: 'Dropdown with triggerProps.iconOnly',
        detail:
          'Put it last to make a split button. Name the trigger with aria-label. The menu lines up with the end of the group.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
