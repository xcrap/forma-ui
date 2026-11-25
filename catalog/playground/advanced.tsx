import {
  Autocomplete,
  Calendar,
  ColorPicker,
  DatePicker,
  DatetimePicker,
  FileUpload,
  OtpInput,
  PhoneInput,
  Pillbox,
  TimePicker,
} from '@forma-ui/react';
import { choice, defineLab } from './model';

const airports = [
  { label: 'Ponta Delgada', value: 'PDL' },
  { label: 'Horta', value: 'HOR' },
  { label: 'Santa Maria', value: 'SMA' },
];
const countries = [
  { code: 'PT', label: 'Portugal', prefix: '+351' },
  { code: 'GB', label: 'UK', prefix: '+44', nationalPrefix: '0' },
  { code: 'ES', label: 'Spain', prefix: '+34' },
];
const ink = [
  { label: 'Pine', value: '#294943' },
  { label: 'Sienna', value: '#944e38' },
  { label: 'Ochre', value: '#977422' },
];
const topics = [
  { label: 'Arts', value: 'arts' },
  { label: 'Places', value: 'places' },
  { label: 'People', value: 'people' },
  { label: 'Opinion', value: 'opinion' },
];

export const advancedLabs = {
  autocomplete: defineLab(
    [
      choice('Suggestions', ['Names', 'Airport codes']),
      choice('Show matches', ['On focus', 'After 2 letters']),
    ],
    ([style, threshold]) => (
      <Autocomplete
        id="lab-airport"
        label="Arrival airport"
        name="airport"
        minQueryLength={threshold === 'On focus' ? 0 : 2}
        placeholder={threshold === 'On focus' ? 'Find an airport' : 'Type at least two letters'}
        suggestions={style === 'Names' ? airports.map((item) => item.label) : airports}
      />
    ),
  ),
  calendar: defineLab(
    [
      choice('Selection', ['Day', 'Range']),
      choice('Week starts', ['Monday', 'Sunday']),
      choice('Dates', ['Any date', 'Edition week']),
    ],
    ([mode, week, dates]) => (
      <Calendar
        id="lab-calendar"
        label={mode === 'Range' ? 'First day' : 'Edition date'}
        name="edition"
        defaultValue="2027-05-12"
        weekStartsOn={week === 'Sunday' ? 'sunday' : 'monday'}
        min={dates === 'Edition week' ? '2027-05-10' : undefined}
        max={dates === 'Edition week' ? '2027-05-16' : undefined}
        end={
          mode === 'Range'
            ? { label: 'Last day', name: 'until', defaultValue: '2027-05-14' }
            : undefined
        }
      />
    ),
  ),
  'date-picker': defineLab(
    [choice('Selection', ['Day', 'Range']), choice('Presets', ['Hidden', 'Visible'])],
    ([mode, presets]) => (
      <DatePicker
        id="lab-date"
        label={mode === 'Range' ? 'Activity from' : 'Activity date'}
        name="from"
        defaultValue="2027-04-01"
        end={
          mode === 'Range'
            ? { label: 'Through', name: 'until', defaultValue: '2027-04-30' }
            : undefined
        }
        presets={
          presets === 'Visible'
            ? [
                { label: 'April', value: '2027-04-01', end: '2027-04-30' },
                { label: 'May', value: '2027-05-01', end: '2027-05-31' },
              ]
            : undefined
        }
      />
    ),
  ),
  'datetime-picker': defineLab(
    [
      choice('Selection', ['Date and time', 'Window']),
      choice('Interval', ['1 minute', '15 minutes', '30 minutes']),
      choice('Presets', ['Hidden', 'Visible']),
    ],
    ([mode, interval, presets]) => (
      <DatetimePicker
        id="lab-datetime"
        label="Release at"
        name="release"
        defaultValue="2027-05-12T09:00"
        step={Number.parseInt(interval, 10) * 60}
        end={
          mode === 'Window'
            ? { label: 'Until', name: 'until', defaultValue: '2027-05-12T12:00' }
            : undefined
        }
        presets={
          presets === 'Visible'
            ? [
                { label: 'Morning', value: '2027-05-12T09:00', end: '2027-05-12T12:00' },
                { label: 'Afternoon', value: '2027-05-12T14:00', end: '2027-05-12T18:00' },
              ]
            : undefined
        }
      />
    ),
  ),
  'time-picker': defineLab(
    [
      choice('Precision', ['Minutes', 'Seconds']),
      choice('Selection', ['Time', 'Range']),
      choice('Presets', ['Hidden', 'Visible']),
    ],
    ([precision, mode, presets]) => (
      <TimePicker
        id="lab-time"
        label="Start time"
        name="start"
        step={precision === 'Seconds' ? 1 : 60}
        defaultValue={precision === 'Seconds' ? '09:00:15' : '09:00'}
        end={
          mode === 'Range' ? { label: 'End time', name: 'end', defaultValue: '12:00' } : undefined
        }
        presets={
          presets === 'Visible'
            ? [
                { label: '09:00', value: '09:00', end: '12:00' },
                { label: '14:00', value: '14:00', end: '18:00' },
              ]
            : undefined
        }
      />
    ),
  ),
  'color-picker': defineLab(
    [
      choice('Swatches', ['Color only', 'Named', 'None']),
      choice('Mixer', ['Collapsed', 'Expanded']),
    ],
    ([swatches, mixer]) => (
      <ColorPicker
        id="lab-ink"
        label="Print ink"
        name="ink"
        defaultValue="#294943"
        swatches={swatches === 'None' ? undefined : ink}
        showSwatchLabels={swatches === 'Named'}
        mixer={mixer === 'Expanded' ? 'expanded' : 'collapsed'}
      />
    ),
  ),
  'otp-input': defineLab(
    [
      choice('Length', ['4', '6', '8'], '6'),
      choice('Appearance', ['Boxes', 'Underline']),
      choice('Characters', ['Digits', 'Letters and digits']),
      choice('Display', ['Visible', 'Private']),
    ],
    ([length, appearance, chars, display]) => (
      <OtpInput
        id="lab-code"
        label="Verification code"
        name="code"
        length={Number(length)}
        appearance={appearance === 'Underline' ? 'underline' : 'boxed'}
        format={chars === 'Digits' ? 'numeric' : 'alphanumeric'}
        masked={display === 'Private'}
      />
    ),
  ),
  'phone-input': defineLab(
    [
      choice('Layout', ['Joined', 'Separate']),
      choice('Default country', ['Portugal', 'UK', 'Spain']),
      choice('State', ['Editable', 'Read only']),
    ],
    ([layout, country, state]) => (
      <PhoneInput
        id="lab-phone"
        label="Contact number"
        name="phone"
        countries={countries}
        defaultCountry={countries.find((item) => item.label === country)?.code}
        layout={layout === 'Joined' ? 'joined' : 'separate'}
        readOnly={state === 'Read only'}
        defaultValue={
          country === 'Portugal'
            ? '+351912345678'
            : country === 'UK'
              ? '+442079460321'
              : '+34912345678'
        }
      />
    ),
  ),
  pillbox: defineLab(
    [
      choice('Pill style', ['Solid', 'Outline']),
      choice('Selection limit', ['Unlimited', 'Two']),
      choice('Initial selection', ['One', 'Empty']),
    ],
    ([style, limit, initial]) => (
      <Pillbox
        id="lab-topics"
        label="Edition sections"
        name="sections"
        summary="Select sections"
        options={topics}
        appearance={style === 'Solid' ? 'solid' : 'outline'}
        maxSelections={limit === 'Two' ? 2 : undefined}
        defaultValue={initial === 'One' ? ['arts'] : []}
      />
    ),
  ),
  'file-upload': defineLab(
    [
      choice('Layout', ['Dropzone', 'Inline']),
      choice('Files', ['Multiple', 'Single']),
      choice('Image previews', ['Hidden', 'Visible']),
    ],
    ([layout, files, previews]) => (
      <FileUpload
        id="lab-files"
        label="Story photographs"
        name="photos"
        multiple={files === 'Multiple'}
        layout={layout === 'Inline' ? 'inline' : 'dropzone'}
        previewImages={previews === 'Visible'}
        dropLabel={files === 'Multiple' ? 'Add photographs' : 'Add a photograph'}
        hint="JPEG, PNG or WebP"
        accept="image/jpeg,image/png,image/webp"
      />
    ),
  ),
};
