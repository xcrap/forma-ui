import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Clock3,
  FileUp,
  Palette,
  Phone,
  RectangleEllipsis,
  Tags,
  TextSearch,
} from 'lucide-react';
import type { ComponentDoc } from './types';

const bounds = {
  html: 'min / max / step',
  react: 'min / max / step',
  detail: 'Constrain the native input and its validity.',
};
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
    'With both ends set, a day chosen from the end field changes only the end. A day before the start becomes the new start, keeps the end and waits for a new one. From the start field or the button, the range starts over.',
};
const range = {
  html: 'Second labeled input',
  react: 'end={{ label, name, ... }}',
  detail: 'Submit both ends of a range. An end before the start fails native form validation.',
};

export const advancedForms = [
  {
    id: 'autocomplete',
    name: 'Autocomplete',
    category: 'Forms',
    icon: TextSearch,
    description: 'Suggest known values while keeping free-text entry available.',
    api: [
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
          'Type to filter suggestions, use the arrows to highlight an option and press Enter to choose. Without JavaScript, the native datalist remains available.',
      },
      {
        html: 'name / value',
        react: 'name / defaultValue / value',
        detail: 'Submit or control the typed text, including values outside the list.',
      },
      words(
        'data-loading-label / data-suggestions-label',
        'The loading message and the name of the list.',
      ),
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
        html: 'data-week-start="sunday"',
        react: 'weekStartsOn',
        detail: 'Start the grid on Monday or Sunday. Home and End follow the same week boundary.',
      },
      {
        html: 'button[data-preset][data-end]',
        react: 'presets={[{ label, value, end }]}',
        detail:
          'Set a named date or time shortcut. Include end for a range. The active shortcut follows the field values.',
      },
      {
        html: 'input[type="date"]',
        react: 'defaultValue / value',
        detail: 'Choose a single civil date. The date input also supports direct editing.',
      },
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
        'data-previous-label / data-next-label / data-range-start-label / data-range-end-label / data-error-range',
        'The names of the month arrows, the two hints of a range and its error. Months and days follow the closest lang attribute.',
      ),
    ],
  },
  {
    id: 'date-picker',
    name: 'Date picker',
    category: 'Forms',
    icon: CalendarRange,
    description: 'Choose dates in a themed calendar or enter a start and end directly.',
    api: [
      {
        html: 'button[data-preset][data-end]',
        react: 'presets={[{ label, value, end }]}',
        detail:
          'Set a named date or time shortcut. Include end for a range. The active shortcut follows the field values.',
      },
      {
        html: 'input[type="date"]',
        react: 'defaultValue / value',
        detail: 'Read and submit dates as YYYY-MM-DD strings.',
      },
      range,
      rangeDays,
      bounds,
      words(
        'data-choose-label / data-clear-label / data-previous-label / data-next-label / data-range-start-label / data-range-end-label / data-error-range',
        'The name of the button and its panel, the Clear button, the month arrows, the two hints of a range and its error. Months and days follow the closest lang attribute.',
      ),
    ],
  },
  {
    id: 'datetime-picker',
    name: 'Datetime picker',
    category: 'Forms',
    icon: CalendarClock,
    description: 'Choose a date and a time in one panel, or type both into the field.',
    api: [
      {
        html: 'button[data-preset][data-end]',
        react: 'presets={[{ label, value, end }]}',
        detail:
          'Set a named date or time shortcut. Include end for a range. The active shortcut follows the field values.',
      },
      {
        html: 'input[type="datetime-local"]',
        react: 'defaultValue / value',
        detail: 'Values use YYYY-MM-DDTHH:mm, without a timezone offset.',
      },
      {
        html: 'step="1800"',
        react: 'step={1800}',
        detail:
          'Count the step in seconds. From 15 minutes on, the panel lists whole times in place of hours and minutes.',
      },
      range,
      bounds,
      words(
        'data-choose-label / data-clear-label / data-done-label / data-time-label / data-previous-label / data-next-label / data-error-range',
        'The name of the button and its panel, the Clear and Done buttons, the heading of an empty time, the month arrows and the error of a range. Month, Hour, Minute and AM/PM follow the closest lang attribute.',
      ),
    ],
  },
  {
    id: 'time-picker',
    name: 'Time picker',
    category: 'Forms',
    icon: Clock3,
    description: 'Choose a time from a panel or type it into the field.',
    api: [
      {
        html: 'button[data-preset][data-end]',
        react: 'presets={[{ label, value, end }]}',
        detail:
          'Set a named date or time shortcut. Include end for a range. The active shortcut follows the field values.',
      },
      {
        html: 'input[type="time"]',
        react: 'defaultValue / value',
        detail:
          'Submit 24-hour time. The field and the panel show it the way the browser does, with or without AM and PM.',
      },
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
      range,
      bounds,
      words(
        'data-choose-label / data-clear-label / data-done-label / data-time-label / data-error-range',
        'The name of the button and its panel, the Clear and Done buttons, the name of a list of whole times and the error of a range. Hour, Minute and AM/PM follow the closest lang attribute.',
      ),
    ],
  },
  {
    id: 'color-picker',
    name: 'Color picker',
    category: 'Forms',
    icon: Palette,
    description: 'Choose a swatch, edit a hex value or mix a color.',
    api: [
      {
        html: '[data-part="swatches"][data-labels]',
        react: 'showSwatchLabels',
        detail: 'Place a visible name beside each color sample.',
      },
      {
        html: 'data-mixer="expanded"',
        react: 'mixer="expanded"',
        detail: 'Show the mixer from the start.',
      },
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
          'Edit a six-digit hex code, or drag in Mix color. Arrow keys change saturation and lightness by 1%, and by 10% with Shift.',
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
        detail: 'Accept letters and digits while retaining a single input for selection and paste.',
      },
      {
        html: 'type="password"',
        react: 'masked',
        detail: 'Mask entered characters in both the input and the visual slots.',
      },
      {
        html: 'data-appearance="underline"',
        react: 'appearance="underline"',
        detail: 'Show a baseline beneath each editable character.',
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
    ],
  },
  {
    id: 'phone-input',
    name: 'Phone input',
    category: 'Forms',
    icon: Phone,
    description: 'Choose a calling code and enter an international contact number.',
    api: [
      {
        html: 'data-layout="joined"',
        react: 'layout="joined"',
        detail: 'Join the calling-code selector and number in a single field outline.',
      },
      {
        html: 'option[data-prefix]',
        react: 'countries / defaultCountry',
        detail: 'Supply the supported countries and calling codes.',
      },
      {
        html: 'input[type="tel"]',
        react: 'name / defaultValue / onChange',
        detail:
          'On blur, remove formatting and prefix national significant digits with the selected code. Check country-specific validity on the server.',
      },
    ],
  },
  {
    id: 'pillbox',
    name: 'Pillbox',
    category: 'Forms',
    icon: Tags,
    description: 'Select several options and remove them from a row of pills.',
    api: [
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
        detail: 'Checked options submit repeated values under one name.',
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
          'Search the options, use arrow keys to move, and press Space to check. Backspace in an empty search removes the last pill.',
      },
      words(
        'data-remove-label / data-count-label',
        'The word before the name of a pill that can be removed, and the word after the count, as in 2/3 selected.',
      ),
    ],
  },
  {
    id: 'file-upload',
    name: 'File upload',
    category: 'Forms',
    icon: FileUp,
    description: 'Browse or drop files, inspect the selection and remove individual items.',
    api: [
      {
        html: 'data-layout="inline"',
        react: 'layout="inline"',
        detail: 'Align the label, drop instructions and icon in a compact row.',
      },
      {
        html: 'data-preview-images',
        react: 'previewImages',
        detail:
          'Display a locally generated thumbnail for selected raster images. Removing a file releases its object URL.',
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
          'Dropping appends accepted files in multiple mode; the native chooser replaces the selection.',
      },
      {
        html: '[data-part="files"]',
        react: 'onChange',
        detail: 'Removing a file updates the native FileList and dispatches a change event.',
      },
      words(
        'data-remove-label / data-refused-label',
        'The word before the name of a file that can be removed, and the message before the names of refused files.',
      ),
    ],
  },
] as const satisfies readonly ComponentDoc[];
