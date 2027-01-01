import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Clock3,
  FileUp,
  GalleryVertical,
  Palette,
  Phone,
  RectangleEllipsis,
  Signature,
  Tag,
  Tags,
  TextSearch,
} from 'lucide-react';
import type { ComponentDoc } from './types';

const bounds = {
  html: 'min / max / step',
  react: 'min / max / step',
  detail:
    'Constrain the native input and its validity. The step of a date counts in days from min, and the calendar only offers the days that fit: step 7 from a Monday gives all Mondays.',
};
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
/** The words that a component writes itself. React passes the same attributes on. */
const words = (names: string, detail: string) => ({
  html: names,
  react: names,
  detail: detail + ' Set them to translate the component.',
});
const rangeDays = {
  html: 'Days of a range',
  react: 'Days of a range',
  detail:
    'With both ends set, a day changes only the end when the end field was the last one in use. A day before the start then becomes the new start, keeps the end and waits for a new one. In all other cases the range starts over. A panel that closes before the new range is complete brings the old one back.',
};
const range = {
  html: 'Second labeled input',
  react: 'end={{ label, name, ... }}',
  detail: 'Submit both ends of a range. An end before the start fails native form validation.',
};

/** The three fields for known values, side by side. */
const which = {
  html: 'autocomplete / pillbox / tags-input',
  react: 'Autocomplete / Pillbox / TagsInput',
  detail:
    'For one value take an autocomplete, for several from a fixed list a pillbox, and for several that people can also make up themselves a tags input.',
};

/** The options of the fields for a date, a time and a color. */
const fieldLooks = {
  html: 'data-size / data-appearance / data-tone / data-full-width',
  react: 'size / appearance / tone / fullWidth',
  detail:
    'Size is sm, md (default) or lg. Appearance is outline (default), soft, underline or ghost. The field is as wide as its longest value, or as its container with the full width.',
};
const yearFirst = {
  html: 'data-format="iso"',
  react: 'format="iso"',
  detail:
    'Show dates as 2026-08-30 and times with 24 hours, whatever the system of the visitor does. It takes figures alone, slashes and a pasted 2026-08-30T17:15 as well. The native field keeps the value, the limits and the name, so the form sends the same. What is no date stays as it was typed, with a message.',
};
const everywhere = {
  html: 'data-format="iso" on html or any other parent',
  react: '<Words dateFormat="iso">',
  detail:
    'Set it once for all the date and time fields inside. The closest one counts, and system brings back the format of the visitor. It can change while the page is open. In React, Words also writes the dates on a server.',
};
const typed = {
  html: 'data-typed / data-typed="pt"',
  react: 'typed / typed="pt" / typedLabel',
  detail:
    'Show one text in place of the two fields. It understands 3 Jun – 10 Jul, 3 to 10 June, 2027-06-03 - 2027-07-10, yesterday, last 7 days and the names of the presets, in the language of the page and in English. If people write in another language than the page, name it, such as pt or pt es. The first one also says whether 3/12 is in March or in December. A text that could mean two things stays as it was typed, with a message: 3 and 10 June, or 3/12/2026 where dates start with the year and the page only says that it is in English. After someone leaves it, it says what it has understood. Without a year it takes this one, or the one that min and max allow. The label is that of both fields, or the one you give it. In a filter bar with the layout toolbar it stands in the empty field. Both fields stay in the form. In React, the text that a server writes follows the lang of Words.',
};
const formatWords = words(
  'data-date-letters / data-time-letters / data-second-letters / data-error-format / data-error-day',
  'With data-format="iso": the letters in an empty field, what it says about a text that is no date, with {example}, and about a day that its month does not have, with {month} and {count}. Your own data-error-bad goes first.',
);
const typedWords = words(
  'data-join-words / data-since-words / data-last-days-words / data-last-weeks-words / data-last-months-words / data-next-days-words / data-error-typed',
  'What a typed range understands beside the names of the months, with commas between words for the same, such as to, until. English, French, German, Portuguese and Spanish have their usual ones already. The browser knows the months, and yesterday or last month, in every language. The error gets {text}, the piece that is no date, and {example}.',
);
const valueChange = {
  html: 'change',
  react: 'onValueChange(value, end)',
  detail: 'Get the value as a string. For a range, React gets both ends in one call.',
};
const openState = {
  html: 'fui:before-open-change / fui:open-change',
  react: 'open / defaultOpen / onOpenChange(open, { reason })',
  detail:
    'Follow the panel or decide yourself when it is open. In HTML, preventDefault() on the first event refuses the change. The reason is trigger, pick, escape, outside, blur, or away when the field scrolls out of view.',
};
const dayNotes = {
  html: '[data-part="day-notes"] > li[data-date | data-until | data-short | data-tone | data-disabled]',
  react: 'days={[{ date, until, note, short, disabled, tone }]}',
  detail:
    'Say something about days: a price, a mark, or why they are taken. A note is read out with its day and shown under the month. Use weekday in place of date for every Sunday.',
};
const stay = {
  html: 'data-range="nights"',
  react: 'nights',
  detail:
    'A range never runs across a disabled day. For a stay, the last day may be one whose night is taken, and the panel counts the nights.',
};
const length = {
  html: 'data-min-days / data-max-days',
  react: 'minDays / maxDays',
  detail:
    'The shortest and the longest range, with both end days counted, or the nights of a stay. Once one end is chosen, the days out of reach are off and the line under the month says the rule. A typed range that breaks it is not valid, and a preset that does is off.',
};
const lengthWords = words(
  'data-range-limits-label / data-range-min-label / data-range-max-label / data-range-exact-label / data-days-label / data-nights-label',
  'The rule about the length of a range, with {min} and {max}, or {length} where both are the same, and what is counted, with {count}.',
);
const months = {
  html: 'data-months="2"',
  react: 'months={2}',
  detail:
    'Show two months side by side. Where there is no room for both, only the first one shows.',
};
const startView = {
  html: 'data-start-view="years"',
  react: 'startView="years"',
  detail:
    'Begin with the months and years, for a date of birth. The name of the month opens the same choice at any time.',
};
const week = {
  html: 'data-week-start / data-week-numbers',
  react: 'weekStartsOn / weekNumbers',
  detail:
    'Start the week on any day, by its English name. Monday is the default, and auto follows the language of the page. Week numbers count as ISO 8601 does.',
};
const monthChange = {
  html: 'fui:month-change',
  react: 'onMonthChange(month)',
  detail: 'Sent with YYYY-MM when another month is on show, to load its prices or bookings.',
};
const today = {
  html: 'data-today',
  react: 'today',
  detail:
    'Add a Today button to the panel. It chooses today, and is off when today cannot be chosen. In a range it only goes to today and leaves the choice to you.',
};
const todayWithTime = {
  ...today,
  detail:
    'Add a Today button to the panel. It chooses today and keeps the time, or takes the closest one that the field allows. It is off when today cannot be chosen.',
};
const presets = {
  html: '[data-part="presets"] > button[data-preset][data-end]',
  react: 'presets={[{ label, value, end }]} / presetsLabel',
  detail:
    'Set named shortcuts, with end for a range. The active one follows the field values. The label is the name of the group for screen readers.',
};
const relative = {
  html: 'button[data-preset="last-7"]',
  react: 'presets={[{ label, value: "last-7" }]}',
  detail:
    'A preset can count from today: today, yesterday, today+30, last-7 and next-7 (any number, with today as one of them), last-3-months, year-to-date, and this-, last- or next- before week, month, quarter or year. A week begins where the calendar begins it. Each end is read on its own, so 2026-01-01 can go to today.',
};
const dayPreset = {
  html: 'button[data-preset="today+1"]',
  react: 'presets={[{ label, value: "today+1" }]}',
  detail:
    'A preset can count from today, with the same words as in the date picker: today, next-7, this-week or today+1. With only a day it keeps the time of the field. An empty field gets the start of the day, and the end of a range its last minute.',
};
const hourCycle = {
  html: 'data-hour-cycle="12|24"',
  react: 'hourCycle={12}',
  detail:
    'Set the clock of the panel. By default it is the one of the field, which the system of the visitor decides, or 24 hours with format iso.',
};

export const advancedForms = [
  {
    id: 'autocomplete',
    name: 'Autocomplete',
    category: 'Forms',
    icon: TextSearch,
    description: 'Suggest known values while keeping free-text entry available.',
    api: [
      which,
      {
        html: 'data-min-query',
        react: 'minQueryLength',
        detail: 'Open suggestions after the requested number of typed characters.',
      },
      {
        html: 'data-loading / data-empty-label',
        react: 'loading / emptyLabel',
        detail:
          'Say that suggestions are on their way, or that nothing matches. Without an empty label the list closes, because any text is allowed.',
      },
      {
        html: 'option[value][label]',
        react: 'suggestions={[{ value, label }]}',
        detail:
          'Show descriptive labels with their stored codes. Picking a suggestion inserts its value.',
      },
      {
        html: 'input[list] + datalist',
        react: 'suggestions={strings}',
        detail:
          'Type to filter suggestions, use the arrows to highlight an option and press Enter to choose. Without JavaScript, the native datalist remains available. It stays quick with several thousand suggestions.',
      },
      {
        html: 'name / value',
        react: 'name / defaultValue / value / onValueChange(value)',
        detail: 'Submit or control the typed text, including values outside the list.',
      },
      words(
        'data-loading-label / data-suggestions-label',
        'The loading message and the name of the list.',
      ),
      {
        react: 'description, icon, group, keywords',
        html: 'option[data-description | data-icon | data-group | data-keywords]',
        detail:
          'A second line, a sign, the name above a run of options, and other words that find the option.',
      },
      {
        react: 'flag, image, disabled',
        html: 'option[data-flag | data-image | disabled]',
        detail:
          'The flag of a country by its two letters, or a small round picture by its address, in place of the sign. A disabled option stays in the list, faint, and cannot be chosen.',
      },
      {
        react: 'onSelectSuggestion({ value, label })',
        html: 'fui:autocomplete-select',
        detail:
          'Sent when a suggestion is chosen, with its value and label. In HTML, call preventDefault() to keep the typed text.',
      },
      {
        react: 'onCreate',
        html: 'data-create, fui:create',
        detail:
          'Offer to add what was typed when no suggestion has that name. Add it to the list in your own handler, which gets the text, in HTML as { value }. There, preventDefault() leaves the input as it is.',
      },
      {
        react: 'filter={false}',
        html: 'data-filter="none"',
        detail: 'Show every suggestion as it is, for results that a server has already found.',
      },
      ...looks,
    ],
  },
  {
    id: 'calendar',
    name: 'Calendar',
    category: 'Forms',
    icon: CalendarDays,
    description: 'Browse months and choose dates from an inline calendar.',
    api: [
      {
        html: 'data-size="sm|lg"',
        react: 'size',
        detail: 'The size of the days: 28, 32 (default) or 40 px, and 44 px on touch.',
      },
      {
        html: 'data-appearance="framed"',
        react: 'appearance="framed"',
        detail:
          'Put the month on a sheet of its own, for a page without one. By default it stands on the sheet that is there.',
      },
      {
        html: 'data-full-width',
        react: 'fullWidth',
        detail: 'Spread the seven days over the width of the place that the calendar is in.',
      },
      months,
      startView,
      week,
      dayNotes,
      stay,
      length,
      monthChange,
      valueChange,
      presets,
      {
        html: 'input[type="date"]',
        react: 'defaultValue / value',
        detail: 'Choose a single civil date. The date input also supports direct editing.',
      },
      yearFirst,
      everywhere,
      {
        html: '[data-part="month"]',
        react: '<Calendar />',
        detail:
          'Arrow keys move by day or week. Page Up and Page Down move by month. Shift moves by year.',
      },
      range,
      rangeDays,
      bounds,
      words(
        'data-previous-label / data-next-label / data-range-start-label / data-range-end-label / data-error-range / data-blocked-label',
        'The names of the month arrows, the two hints of a range, its error, and what a disabled day without a note says. Months and days follow the closest lang attribute.',
      ),
      formatWords,
      lengthWords,
    ],
  },
  {
    id: 'date-picker',
    name: 'Date picker',
    category: 'Forms',
    icon: CalendarRange,
    description: 'Choose dates in a themed calendar or enter a start and end directly.',
    api: [
      presets,
      {
        html: 'input[type="date"]',
        react: 'defaultValue / value',
        detail: 'Read and submit dates as YYYY-MM-DD strings.',
      },
      yearFirst,
      everywhere,
      typed,
      {
        html: 'data-layout="button"',
        react: 'layout="button" / buttonLabel / emptyLabel',
        detail:
          'Show one button with the days in words, for a toolbar. It says emptyLabel while nothing is chosen and has data-active once something is. The fields are out of sight and still send their values with the form. Without JavaScript they stand in the place of the button.',
      },
      {
        html: 'data-presets="panel"',
        react: 'presetsIn="panel"',
        detail: 'Show the presets at the side of the month in place of under the field.',
      },
      relative,
      fieldLooks,
      months,
      startView,
      week,
      dayNotes,
      stay,
      length,
      today,
      openState,
      valueChange,
      monthChange,
      range,
      rangeDays,
      bounds,
      words(
        'data-choose-label / data-clear-label / data-previous-label / data-next-label / data-range-start-label / data-range-end-label / data-error-range',
        'The name of the button and its panel, the Clear button, the month arrows, the two hints of a range and its error. Months and days follow the closest lang attribute.',
      ),
      formatWords,
      typedWords,
      lengthWords,
    ],
  },
  {
    id: 'datetime-picker',
    name: 'Datetime picker',
    category: 'Forms',
    icon: CalendarClock,
    description: 'Choose a date and a time in one panel, or type both into the field.',
    api: [
      presets,
      dayPreset,
      {
        html: 'input[type="datetime-local"]',
        react: 'defaultValue / value',
        detail: 'Values use YYYY-MM-DDTHH:mm, without a timezone offset.',
      },
      yearFirst,
      everywhere,
      {
        html: 'step="1800"',
        react: 'step={1800}',
        detail:
          'Count the step in seconds. From 15 minutes on, the panel lists whole times in place of hours and minutes.',
      },
      fieldLooks,
      hourCycle,
      dayNotes,
      week,
      startView,
      monthChange,
      todayWithTime,
      openState,
      valueChange,
      range,
      length,
      bounds,
      words(
        'data-choose-label / data-clear-label / data-done-label / data-time-label / data-previous-label / data-next-label / data-error-range',
        'The name of the button and its panel, the Clear and Done buttons, the heading of an empty time, the month arrows and the error of a range. Month, Hour, Minute and AM/PM follow the closest lang attribute.',
      ),
      formatWords,
      lengthWords,
    ],
  },
  {
    id: 'time-picker',
    name: 'Time picker',
    category: 'Forms',
    icon: Clock3,
    description: 'Choose a time from a panel or type it into the field.',
    api: [
      presets,
      {
        html: 'input[type="time"]',
        react: 'defaultValue / value',
        detail:
          'Submit 24-hour time. The field and the panel show it the way the browser does, with or without AM and PM.',
      },
      yearFirst,
      everywhere,
      {
        html: 'step="900"',
        react: 'step={900}',
        detail:
          'Count the step in seconds. From 15 minutes on, the panel lists whole times. With step="1" it adds seconds.',
      },
      {
        html: 'Space, F4 or Alt + Arrow down',
        react: '<TimePicker />',
        detail:
          'Open the panel from the field. Arrow keys move within a column and between columns, and Enter goes on to the next one.',
      },
      fieldLooks,
      hourCycle,
      openState,
      valueChange,
      range,
      {
        html: 'data-range="overnight"',
        react: 'overnight',
        detail:
          'Let the end of a range be on the next day, for a shift or for opening hours from 18:00 to 02:00. Without it, an end before the start is a mistake.',
      },
      bounds,
      words(
        'data-choose-label / data-clear-label / data-done-label / data-time-label / data-error-range',
        'The name of the button and its panel, the Clear and Done buttons, the name of a list of whole times and the error of a range. Hour, Minute and AM/PM follow the closest lang attribute.',
      ),
      formatWords,
    ],
  },
  {
    id: 'wheel',
    name: 'Wheel',
    category: 'Forms',
    icon: GalleryVertical,
    description: 'Turn drums by hand to a time, a duration or a few words.',
    api: [
      {
        html: 'fieldset, legend',
        react: '<Wheel legend>',
        detail:
          'The fieldset holds the drums, and its legend says what they are for. It stands over them in the middle.',
      },
      {
        html: 'label, select, option',
        react: '<WheelColumn label>, <option>',
        detail:
          'Each select becomes a drum with the name of its label. It keeps the value, so a form sends it and a reset takes it back. Without JavaScript the selects stay, and work.',
      },
      {
        html: '<legend data-part="sr-label">',
        react: 'hideLegend',
        detail: 'Only read the name out, where a heading already says it.',
      },
      {
        html: 'value',
        react: 'value or defaultValue, onValueChange, onChange',
        detail:
          'Listen to input for every value on the way and to change for the one at which it came to rest. In React these are onValueChange and onChange. Who presses something else in the meantime, or sends the form, gets the value at which it will rest. After changing .value from a script, dispatch change on the select or fui:refresh on the fieldset, and the drum turns there.',
      },
      {
        html: 'Arrow up',
        react: '<WheelColumn />',
        detail:
          'Up chooses the next value, as on every spin button, in the time field of the browser and for a screen reader that counts up. The next value stands below the chosen one, so the drum turns up, as under a finger that pushes it.',
      },
      {
        html: 'data-loop',
        react: 'loop',
        detail:
          'The first value follows the last one, as with the minutes of an hour. Without it the drum has two ends, where it gives way a little and comes back.',
      },
      {
        html: '<span data-part="sign">',
        react: 'sign',
        detail:
          'A sign between two drums, such as the colon of a time. Drums with a sign stand from left to right in every language. Hide it from screen readers with aria-hidden, as React does.',
      },
      {
        html: '<span data-part="unit">',
        react: 'unit',
        detail:
          'A short unit beside the chosen value, such as h or min. The label still says the whole word, because the unit is not read out.',
      },
      {
        html: 'option[disabled]',
        react: '<option disabled>',
        detail:
          'The value can be seen on the drum and not be chosen. The drum goes on to the next.',
      },
      {
        html: 'required',
        react: 'required',
        detail:
          'Begin with an empty option, such as a dash. The form then asks for a value, and the message stands under the drums.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md (default) or lg. Long words need sm or md on a phone. Where the drums have no room beside each other, they go to the next line.',
      },
      {
        html: 'data-band',
        react: 'band',
        detail: 'A quiet band behind the chosen row, as wide as its container.',
      },
      {
        html: 'disabled',
        react: 'disabled',
        detail:
          'On the fieldset for all of them or on one select. A drum that is off cannot be turned and is not sent.',
      },
    ],
  },
  {
    id: 'color-picker',
    name: 'Color picker',
    category: 'Forms',
    icon: Palette,
    description: 'Choose a swatch, type a color or mix one.',
    api: [
      {
        html: '[data-part="swatches"][data-labels]',
        react: 'showSwatchLabels',
        detail: 'Place a visible name beside each color sample.',
      },
      {
        html: 'data-mixer="popover|collapsed|expanded"',
        react: 'mixer',
        detail:
          'Where the mixer is. By default it opens in a panel over the page, so nothing moves. It can also fold out under the value, or be there from the start.',
      },
      {
        html: 'data-format="hex|rgb|oklch"',
        react: 'format',
        detail:
          'How the value is written. The field takes every color that CSS knows, such as teal or hsl(200 60% 40%), and writes it in this format.',
      },
      {
        html: 'input[type="range"][data-part="alpha"]',
        react: 'alpha={{ name }}',
        detail:
          'Add an opacity from 0 to 100. It is a field of its own in the form, because the color input of the browser has none, and it starts at its own value, in React alpha={{ defaultValue }}.',
      },
      {
        html: 'data-contrast="#ffffff"',
        react: 'contrastWith',
        detail: 'Say in words how well text in this color reads on another one, after WCAG 2.2.',
      },
      {
        html: 'data-swatch-add / fui:swatch-add',
        react: 'onSwatchAdd(value)',
        detail:
          'Add a button that saves the color as a swatch. Keep the list yourself: the page forgets it. In HTML, call preventDefault() to add the swatch yourself.',
      },
      {
        html: 'fui:color-change',
        react: 'value / onValueChange(value)',
        detail:
          'Get the color in its format, with its opacity. In React it can go back into value as it is, and value also takes #rrggbb.',
      },
      fieldLooks,
      {
        html: 'input[type="color"]',
        react: 'name / defaultValue / onChange',
        detail:
          'The named color input stores the six-digit hexadecimal color. With JavaScript, its swatch opens the mixer in place of the color window of the browser.',
      },
      {
        html: '[data-part="hex"]',
        react: 'hexLabel',
        detail:
          'Edit the value, or drag in Mix color. Arrow keys change saturation and lightness by 1%, and by 10% with Shift.',
      },
      {
        html: 'button[data-color]',
        react: 'swatches={[{ value, label }]}',
        detail: 'Offer named preset colors.',
      },
      words(
        'data-mix-label / data-hue-label / data-saturation-label / data-lightness-label',
        'The heading of the mixer and the names of its three sliders.',
      ),
    ],
  },
  {
    id: 'otp-input',
    name: 'OTP input',
    category: 'Forms',
    icon: RectangleEllipsis,
    description: 'Enter or paste a verification code, including leading zeros.',
    api: [
      {
        html: 'inputmode / pattern',
        react: 'format="alphanumeric"',
        detail:
          'Accept letters and digits while retaining a single input for selection and paste. With inputmode="numeric" only digits can be typed or pasted, and those of other scripts turn into 0 to 9.',
      },
      {
        html: 'type="password"',
        react: 'masked',
        detail: 'Mask entered characters in both the input and the visual slots.',
      },
      {
        html: 'data-appearance',
        react: 'appearance',
        detail:
          'Choose boxed (default), soft for filled places, or underline for a line under each character.',
      },
      {
        html: 'maxlength / pattern',
        react: 'length={6}',
        detail: 'Set the expected number of digits for native validation.',
      },
      {
        html: 'autocomplete="one-time-code"',
        react: '<OtpInput />',
        detail:
          'A single editable field powers the visual segments, native code autofill, range selection and paste.',
      },
      {
        react: 'groups={[3, 3]}',
        html: 'data-groups="3 3"',
        detail:
          'Show the characters in groups, as they are printed in the message. A pasted code can have spaces or dashes.',
      },
      {
        react: 'value, onValueChange(value)',
        html: 'value, input event',
        detail: 'Get the characters that are there so far.',
      },
      {
        react: 'onComplete(code)',
        html: 'fui:complete',
        detail:
          'Sent once every place is filled, with the code. Use it to submit without a button.',
      },
      {
        react: 'size, tone, fullWidth',
        html: 'data-size, data-tone, data-full-width',
        detail:
          'The places are as high as a button of that size, and as wide as the code unless you ask for the full width.',
      },
    ],
  },
  {
    id: 'phone-input',
    name: 'Phone input',
    category: 'Forms',
    icon: Phone,
    description: 'Choose a country and type a number the way people write it there.',
    api: [
      {
        html: 'data-country="PT"',
        react: 'defaultCountry / country, onCountryChange(country)',
        detail:
          'The country to start with, as an ISO code. The attribute follows the choice. Without it the field takes the country from the calling code that someone types or pastes. A whole number always keeps the country of its code.',
      },
      {
        html: 'data-countries="PT ES GB"',
        react: "countries={['PT', 'ES', 'GB']}",
        detail:
          'Offer only these countries. Without it, all of them are there, with their names in the language of the page.',
      },
      {
        html: 'data-country-order="PT ES"',
        react: "countryOrder={['PT', 'ES']}",
        detail: 'Put these first in the list. A line divides them from the others.',
      },
      {
        html: 'input[type="tel"]',
        react: 'name / value / defaultValue / onValueChange(value)',
        detail:
          'The field groups the figures while someone types, and its form gets the number in E.164, such as +351912345678. Give it a value in E.164 too. Its script also shows the number of an example, unless you set a placeholder.',
      },
      {
        html: 'fui:phone-change',
        react: 'onValueChange(value)',
        detail:
          'Sent when the number changes, with { value }: in E.164 once it is a whole number, and as it was typed until then.',
      },
      {
        html: 'fui:country-change',
        react: 'onCountryChange(country)',
        detail:
          'Sent when another country is chosen, and when a number is typed that starts with the code of another one, with { country }. It is empty when the code is not in the list.',
      },
      {
        html: 'data-error-pattern on the input',
        react: 'data-error-pattern',
        detail:
          'Your own words for a number that is not whole or has no country. For a whole site, set errorLabel and errorCountryLabel with setWords. Whether a number can exist is all that a browser can tell, so check on the server whether it is in use.',
      },
      {
        html: 'data-country-label',
        react: 'countryLabel',
        detail: 'Names the list of countries for a screen reader.',
      },
      {
        html: 'data-layout="separate"',
        react: 'layout="separate"',
        detail: 'Put the country and the number in a field each.',
      },
      {
        html: 'option[data-prefix]',
        react: 'countries={[{ code, label, prefix }]}',
        detail:
          'Write the list yourself, as a select before the input. The button shows the flag and the code of the choice, and data-flag and data-short-label on an option put others there. Without a script it is a plain select. The number stands in the field in E.164.',
      },
      {
        html: 'option[data-national-prefix]',
        react: 'countries={[{ nationalPrefix }]}',
        detail:
          'In a list of your own: the digit that people dial first inside the country, which the international number leaves out. It is 0 in the UK and Germany, and 1 in the US.',
      },
      ...looks,
    ],
  },
  {
    id: 'pillbox',
    name: 'Pillbox',
    category: 'Forms',
    icon: Tags,
    description: 'Select several options and remove them from a row of pills.',
    api: [
      which,
      {
        html: 'data-limit',
        react: 'maxSelections',
        detail:
          'Show a selection count. At the limit, remaining choices are disabled until a selection is removed.',
      },
      {
        html: 'data-appearance="outline"',
        react: 'appearance="outline"',
        detail: 'Draw selected pills with the surface color and a contrasting outline.',
      },
      {
        html: 'data-search-label / data-empty-label',
        react: 'searchLabel / emptyLabel',
        detail: 'Customize search and empty-result messages.',
      },
      {
        html: 'input[type="checkbox"][name]',
        react: 'options / name',
        detail:
          'Checked options submit repeated values under one name. It stays quick with several thousand options.',
      },
      {
        html: 'checked',
        react: 'defaultValue / value / onValueChange',
        detail: 'Set initial choices or control the selected values.',
      },
      {
        html: 'details > summary',
        react: 'summary',
        detail:
          'Search the options, use arrow keys to move, and press Space or Enter to check. Enter in the search checks the first match. Backspace in an empty search removes the last pill.',
      },
      {
        html: 'data-required',
        react: 'required',
        detail:
          'Ask for at least one choice. The words for it are data-error-required on the pillbox.',
      },
      words(
        'data-remove-label / data-count-label',
        'The word before the name of a pill that can be removed, and the word after the count, as in 2/3 selected.',
      ),
      {
        react: 'size, tone',
        html: 'data-size, data-tone',
        detail: 'The height of the field and its pills, and what the chosen options mean.',
      },
    ],
  },
  {
    id: 'signature',
    name: 'Signature',
    category: 'Forms',
    icon: Signature,
    description: 'Sign with a finger, a pen or the mouse, or by typing a name.',
    api: [
      {
        html: '[data-fui="signature"] > input',
        react: '<Signature>',
        detail:
          'Two elements in HTML, and a label. The input keeps the name, the value and the rules, and a form sends it like any text. Without JavaScript people type their name into it. Drawing and typing are two equal ways: a letter starts to type, and a button changes from one to the other.',
      },
      {
        html: 'name / value',
        react: 'name / defaultValue / value / onValueChange(value)',
        detail:
          'The value is the name that was typed, or the drawing as the text of an SVG, and empty until there is one. After a script has set the value, dispatch fui:refresh on the root. Ink that is shorter than 40 pixels is a mark by chance, and the value stays empty.',
      },
      {
        html: 'What a server gets',
        react: 'What a server gets',
        detail:
          'A name, or a text that starts with <svg. It has one path in black on a clear ground, whatever the theme is, so it prints on white paper. Most are 2 to 8 KB, which is too long for an address, so send the form with method="post".',
      },
      {
        html: 'Check what arrives',
        react: 'Check what arrives',
        detail:
          'The value is text from a stranger, and a form can be sent without this field. Keep a drawing only if all of it fits ^<svg xmlns="http://www.w3.org/2000/svg" width="\\d+" height="\\d+" viewBox="-?\\d+ -?\\d+ \\d+ \\d+"><path d="[-\\dMqtZ ]+"/></svg>$ and is not too long. Everything else is a name, so escape it. Show a drawing with <img>, where no script can run, and do not write it into the page as markup.',
      },
      {
        html: 'A saved value',
        react: 'A saved value',
        detail:
          'Set the value again, and the drawing is back. Only the numbers of its lines are read. A text that is not exactly what this field writes, or that has more than 500 strokes, is shown as plain letters.',
      },
      {
        html: 'data-mode="type"',
        react: 'defaultMode="type"',
        detail: 'Start with typing. Without it the field asks for a drawing first.',
      },
      {
        html: '<div data-part="details">',
        react: 'details',
        detail: 'What stands under the line, such as the name and the date.',
      },
      {
        html: '<div data-part="actions">',
        react: 'actions',
        detail:
          'The row of the buttons. Your own, such as the one that sends the form, stand at its end.',
      },
      {
        html: 'data-signed',
        react: 'signed',
        detail:
          'It is done. The ink goes to the start of the line, and nothing can be changed any more. In HTML a reset of the form opens it again, unless it came signed with the page. It is only a look: what counts is what your server has saved.',
      },
      {
        html: 'data-signed="undoable", fui:signature-reopen',
        react: 'onReopen',
        detail:
          'Show Undo in a signed field. In HTML the event comes first, and the field stays signed if you call preventDefault(). In React, set signed to false in the handler.',
      },
      {
        html: 'fui:signature-change',
        react: 'onValueChange(value)',
        detail:
          'In HTML, event.detail has the value and the state: empty, drawn or typed. The input also sends its own input and change.',
      },
      {
        html: 'required / readonly / disabled / autocomplete',
        react: 'required / readOnly / disabled / autoComplete',
        detail:
          'The attributes of the input. With autocomplete="name" the browser can offer the name to those who type. Leave pattern out, because it would also judge the text of a drawing.',
      },
      {
        html: '--fui-signature-thin / --fui-signature-thick',
        react: '--fui-signature-thin / --fui-signature-thick',
        detail:
          'How thick a fast and a slow line is, in pixels without a unit: 0.9 and 3.2 by themselves. A pen that feels pressure goes between the two by how hard it is pressed. They count for the strokes that come next.',
      },
      {
        html: '--fui-signature-font',
        react: '--fui-signature-font',
        detail:
          'The face of a typed name. No font is loaded for it: by itself it is a script face that the system has, and a plain one where there is none. Set it to a font that your page loads to get the same name everywhere. The form sends the letters, not the face.',
      },
      {
        html: 'A narrower page',
        react: 'A narrower page',
        detail:
          'A drawing never changes its shape. When a phone is turned or the page gets narrow, it moves over or gets smaller as a whole, and the value stays the same.',
      },
      words(
        'data-sign-label / data-name-label / data-undo-label / data-clear-label / data-type-label / data-draw-label',
        'The hints on the line and the names of the buttons.',
      ),
      words(
        'data-how-label / data-drawn-label',
        'What a screen reader says about an empty field and about a drawing.',
      ),
    ],
  },
  {
    id: 'tags-input',
    name: 'Tags input',
    category: 'Forms',
    icon: Tag,
    description: 'Collect several short values as pills, from suggestions or typed freely.',
    api: [
      which,
      {
        html: '[data-fui="tags-input"] > input',
        react: '<TagsInput>',
        detail:
          'Two elements in HTML. Every option that starts with data- belongs on the outer one, such as data-limit or data-known-only, and does nothing on the input. On the input stand name, value, list, type and what else a text field has. In React all of them are props of TagsInput.',
      },
      {
        html: 'input[name][value="one, two"]',
        react: 'name / defaultValue / value / onValueChange(values)',
        detail:
          'The values, with commas between them. Without JavaScript this is a plain text field. A value that has a comma itself stands in double quotes, as in a CSV file. After a script has set the value, dispatch fui:refresh on the root. React takes and gives a list.',
      },
      {
        html: 'name="tags" / name="tags[]"',
        react: 'name',
        detail:
          "With the script a form sends one entry for each value under this name, and one empty entry when there is none. Without it, all values come in one entry with commas. To read both, take all entries of the name and split each at its commas: $_POST['tags'] in PHP and params[:tags] in Rails, with [] at the end of the name, or formData.getAll('tags') in Node.",
      },
      {
        html: 'data-joined',
        react: 'joined',
        detail:
          'Send one entry with commas in every case, for a server that splits the text itself. A CSV reader also understands the quotes around a value with a comma.',
      },
      {
        html: 'input[list] + datalist',
        react: 'suggestions={strings}',
        detail:
          'Offer known values while someone types. The ones that are chosen are left out. The last row adds the text when no suggestion has that name. An option can have a label, a description, an icon, a flag, a picture and a group, as in an autocomplete.',
      },
      {
        html: 'Keys that add a value',
        react: 'Keys that add a value',
        detail:
          'Enter, a comma and a semicolon add what is typed. Leaving the field, sending the form and Tab add it too, so no word is lost, and Tab goes on to the next field as everywhere. A pasted list is split at commas, semicolons, tabs and lines. Enter in this field never sends the form.',
      },
      {
        html: 'data-known-only',
        react: 'knownOnly',
        detail:
          'Take nothing but the suggestions. The first one that fits is marked while someone types, and Enter takes it.',
      },
      {
        html: 'data-limit',
        react: 'limit',
        detail: 'How many values there can be. A count shows under the field.',
      },
      {
        html: 'data-min-length / data-max-length / data-pattern',
        react: 'minLength / maxLength / pattern',
        detail:
          'The rules for each value. A text that breaks one stays in the field, with a message below it.',
      },
      {
        html: 'input[type="email"][multiple] / data-type="url"',
        react: 'type="email" / type="url"',
        detail:
          'Check each value as an email address or a web address, and show the keyboard for it on a phone.',
      },
      {
        html: 'data-ignore-case',
        react: 'ignoreCase',
        detail:
          'Every value is in the field only once. With this, Harbor and harbor are the same value, and so are Açores and Acores.',
      },
      {
        html: 'data-clearable',
        react: 'clearable',
        detail: 'Add a button that removes all values.',
      },
      {
        html: 'required / readonly / disabled',
        react: 'required / readOnly / disabled',
        detail:
          'Set them on the input. A required field needs at least one value. A read-only one shows its pills without a cross and is sent.',
      },
      {
        html: 'data-min-query / data-filter="none" / data-loading / data-empty-label',
        react: 'minQueryLength / filter={false} / loading / emptyLabel',
        detail:
          'For suggestions from a server: wait for some letters, show all of them as they come, and say that they are on their way or that nothing matches.',
      },
      {
        html: 'fui:search',
        react: 'onSearchChange(query)',
        detail:
          'Sent when the text for the next value changes, with { query }. Put what the server finds into the datalist.',
      },
      {
        html: 'fui:before-tags-change / fui:tags-change',
        react: 'onValueChange(values)',
        detail:
          'Sent before and after values come or go, with { value, added, removed }. Call preventDefault() on the first one to leave the field as it is.',
      },
      {
        html: 'fui:create',
        react: 'onCreate(value)',
        detail:
          'Sent for a value that is not a suggestion, with { value }. Call preventDefault(), or return false in React, and it stays in the field as text.',
      },
      {
        html: '[data-part="pills"] > [data-part="pill"][data-value]',
        react: 'Drawn by the server',
        detail:
          'Write the pills after the input, and the field has its final height before the script is there. For a value with a name of its own, the text in the pill is that name. React does this for you.',
      },
      {
        html: 'data-error-required, -short, -long, -pattern, -type',
        react: 'messages of a FormField',
        detail:
          'Your own words for a problem, on the input or its field. The ones for a full field and for an unknown value are data-limit-label, with {limit} in it, and data-unknown-label.',
      },
      words(
        'data-create-label / data-count-label',
        'The row that adds the text, and the count, with {value}, {count} and {limit} in them.',
      ),
      words(
        'data-added-label / data-removed-label / data-double-label',
        'What a screen reader says when a value comes, goes or is there already, with {name} in it.',
      ),
      ...looks,
    ],
  },
  {
    id: 'file-upload',
    name: 'File upload',
    category: 'Forms',
    icon: FileUp,
    description:
      'Browse or drop files, change them, and send them with the form or in parts that go on after a lost connection.',
    api: [
      {
        html: 'data-layout="inline|grid"',
        react: 'layout',
        detail:
          'Use a compact row for one file, or square tiles for pictures, with the zone as the last one. By default the files are a list under the zone.',
      },
      {
        html: 'data-fit="contain|cover"',
        react: 'fit',
        detail: 'In a grid: show the whole picture (default), or fill the tile with it.',
      },
      {
        html: 'data-size="sm|lg"',
        react: 'size',
        detail: 'A lower zone without its icon, or a taller one.',
      },
      {
        html: 'data-max-size / data-max-files',
        react: 'maxSize / maxFiles',
        detail:
          'The most bytes of one file, and the most files. What does not fit is left out with its name and the reason.',
      },
      {
        html: 'fui:upload',
        react: 'onUpload(file, { progress, signal })',
        detail:
          'Send each file as it is added. In HTML, call preventDefault() and then progress(0.4), done(id) or fail(message) from event.detail. In React, return a promise. A failed file has a Retry button, and removing one aborts its signal.',
      },
      {
        html: 'data-upload-url',
        react: 'uploadUrl',
        detail:
          'Or let the component send each file there with POST, under the name of the input. The text of the answer is the value of the file from then on. When nothing has moved for two minutes while it is sent, the file says that the server does not answer, with a button to try again. Once the server has all of it, the row says that it waits for the answer, which can take ten minutes.',
      },
      {
        html: 'data-resumable',
        react: 'resumable',
        detail:
          'Send the files to that address in parts, with tus 1.0.0. They go on after a lost connection, a pause or a reload, each has a button to pause it and one to try again, and one line sums up several. A form that is sent too early waits for its files and then goes by itself. The guide on uploads has the protocol, and a small server in PHP and in Node.',
      },
      {
        html: 'data-part-size / data-parallel',
        react: 'partSize / parallel',
        detail:
          'The most bytes in one request, 5 MB unless you say so, and how many files go at the same time, three unless you say so.',
      },
      {
        html: 'data-upload-headers / fui:upload-request / data-with-credentials',
        react: 'uploadHeaders / withCredentials',
        detail:
          'Headers for the requests to data-upload-url, as JSON in the attribute, or set on event.detail.headers before each request. In React, pass an object or a function. With credentials, cookies also go to another origin.',
      },
      {
        html: 'fui:uploaded',
        react: 'onUploaded(value, file)',
        detail: 'The server has a file, and this is what it calls it.',
      },
      {
        html: 'fui:transform',
        react: 'transform(file, { signal })',
        detail:
          'Change a new file before it is sent or added to the form. In HTML, call event.detail.respondWith() with a function that returns another File, a promise of one, or nothing. An Error refuses the file, and its message says why. data-max-size counts for what comes out, and the form waits for it. After half a minute the row says that it takes longer than usual, and the next files go on.',
      },
      {
        html: 'name="uploaded-images"',
        react: 'FormData.getAll("uploaded-" + name)',
        detail:
          'The form sends the values of all files that the server has, one field each, under uploaded- and the name of the input. It is a name of its own, so a page that already sends the values itself does not get them twice. Set data-order-name to choose the name. These files count for required, and a reset takes the ones uploaded since then off the list.',
      },
      {
        html: 'li[data-part="file"][data-value]',
        react: 'items={[{ value, name, src, detail, actions }]} / onItemRemove',
        detail:
          'List the files that the server has already. With a button[data-part="remove"] in the row, or onItemRemove in React, people can take one off the list. That sends fui:file-remove, which HTML can refuse with preventDefault(). Delete the file on your server when the form comes without its value.',
      },
      {
        html: 'data-sortable / fui:sort',
        react: 'sortable / onSort(order)',
        detail:
          'Drag files into another order. A finger rests on one for a moment first. The handle takes the arrow keys, and a click on it opens a menu that moves the file.',
      },
      {
        html: 'data-order-name / data-first-label',
        react: 'orderName / firstLabel',
        detail:
          'Send the order with the form as one value for each file, where one that goes with the form is called file, and mark the first one, for example as the cover.',
      },
      {
        html: 'data-make-first-label',
        react: 'makeFirstLabel',
        detail:
          'With multiple and firstLabel, add a button such as Make cover. It moves a new or stored file to the front, announces its position and sends the same order as dragging. It also works without sortable. Keep both labels short. About 24 characters fit on three lines in a 120px tile.',
      },
      {
        html: 'data-preview-images / data-preview-videos',
        react: 'previewImages / previewVideos',
        detail:
          'Show thumbnails for local images and videos. Both are on in a grid. A clip the browser cannot preview keeps its video icon and can still be sent.',
      },
      {
        html: 'li[data-kind="video"]',
        react: 'items={[{ value, name, kind: "video", src, duration }]}',
        detail:
          'For a stored video, use a poster image as src and give its duration in seconds. In HTML, put the time in a span with data-part="duration".',
      },
      {
        html: 'input[type="file"]',
        react: 'name / accept / multiple',
        detail:
          'The selected files remain on the native input for FormData or multipart submission.',
      },
      {
        html: '[data-part="dropzone"]',
        react: 'dropLabel / hint',
        detail:
          'Dropped and chosen files are added to the ones that are there. Without multiple, the new file takes the place of the old one. One from the server comes back when the new file is removed or the form is reset.',
      },
      {
        html: '[data-part="files"]',
        react: 'onChange',
        detail: 'Removing a file updates the native FileList and dispatches a change event.',
      },
      words(
        'data-remove-label / data-refused-label / data-too-big-label / data-too-many-label / data-failed-label / data-retry-label / data-answer-label / data-slow-label / data-to-start-label / data-earlier-label / data-later-label / data-to-end-label / data-done-label',
        'The name of the remove button, the messages for files that are refused, too large or too many, the words of a finished and of a failed upload, of a file that waits for the server and of one that takes long to prepare, and the rows of the menu that moves a file.',
      ),
    ],
  },
] as const satisfies readonly ComponentDoc[];
