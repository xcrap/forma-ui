import {
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Clock3,
  FileUp,
  ListFilter,
  Palette,
  Phone,
  RectangleEllipsis,
  Tags,
} from 'lucide-react';
import type { ComponentDoc } from './types';

const bounds = {
  html: 'min / max / step',
  react: 'min / max / step',
  detail: 'Constrain the native input and its validity.',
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
    icon: ListFilter,
    description: 'Suggest known values while keeping free-text entry available.',
    api: [
      {
        html: 'data-min-query',
        react: 'minQueryLength',
        detail: 'Open suggestions after the requested number of typed characters.',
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
      bounds,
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
      bounds,
    ],
  },
  {
    id: 'datetime-picker',
    name: 'Datetime picker',
    category: 'Forms',
    icon: CalendarClock,
    description: 'Schedule an event with a local date and wall-clock time.',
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
      range,
      bounds,
    ],
  },
  {
    id: 'time-picker',
    name: 'Time picker',
    category: 'Forms',
    icon: Clock3,
    description: 'Choose a wall-clock time with native keyboard and touch entry.',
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
        detail: 'Submit 24-hour time independently of its localized display.',
      },
      range,
      bounds,
    ],
  },
  {
    id: 'color-picker',
    name: 'Color picker',
    category: 'Forms',
    icon: Palette,
    description: 'Choose a swatch, edit a hex value or open the system color picker.',
    api: [
      {
        html: '[data-part="swatches"][data-labels]',
        react: 'showSwatchLabels',
        detail: 'Place a visible name beside each color sample.',
      },
      {
        html: 'data-mixer="expanded"',
        react: 'mixer="expanded"',
        detail: 'Open the hue, saturation and lightness controls initially.',
      },
      {
        html: 'input[type="color"]',
        react: 'name / defaultValue / onChange',
        detail: 'The named color input stores the six-digit hexadecimal color.',
      },
      {
        html: '[data-part="hex"]',
        react: 'hexLabel',
        detail:
          'Edit a six-digit hex code, or open Mix color to adjust hue, saturation and lightness.',
      },
      {
        html: 'button[data-color]',
        react: 'swatches={[{ value, label }]}',
        detail: 'Offer named preset colors.',
      },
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
    ],
  },
] as const satisfies readonly ComponentDoc[];
