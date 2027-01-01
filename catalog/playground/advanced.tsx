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
  Signature,
  TagsInput,
  TimePicker,
  Wheel,
  WheelColumn,
} from 'formafui/react';
import { choice, defineLab, unless } from './model';

const airports = [
  { label: 'Ponta Delgada', value: 'PDL' },
  { label: 'Horta', value: 'HOR' },
  { label: 'Santa Maria', value: 'SMA' },
];
const homes = { Portugal: 'PT', UK: 'GB', 'United States': 'US', None: undefined };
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

const prices = [
  { date: '2027-05-10', until: '2027-05-13', short: '€64', note: 'Midweek' },
  { date: '2027-05-14', until: '2027-05-16', short: '€92', note: 'Weekend' },
];
const closed = [
  { weekday: 0, note: 'Closed on Sundays', disabled: true },
  { date: '2027-05-17', until: '2027-05-18', note: 'Press maintenance', disabled: true },
];

const keywords = ['ferry', 'fishing', 'harbor', 'lighthouse', 'volcano', 'whales'];

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);
const width = choice('Width', ['As its value', 'Full']);
const fieldLook = choice('Appearance', ['Outline', 'Soft', 'Underline', 'Ghost']);
type FieldLook = 'soft' | 'underline' | 'ghost';
const dateFormat = choice('Format', ['Of the system', 'Year first']);
const yearFirst = (value: string) => (value === 'Year first' ? 'iso' : undefined);

export const advancedLabs = {
  autocomplete: defineLab(
    [
      choice('Suggestions', ['Names', 'Airport codes']),
      choice('Show matches', ['On focus', 'After 2 letters']),
      fieldLook,
      scale,
    ],
    ([style, threshold, look, size]) => (
      <Autocomplete
        id="lab-airport"
        label="Arrival airport"
        name="airport"
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        minQueryLength={threshold === 'On focus' ? 0 : 2}
        placeholder={threshold === 'On focus' ? 'Find an airport' : 'Type at least two letters'}
        suggestions={style === 'Names' ? airports.map((item) => item.label) : airports}
      />
    ),
  ),
  calendar: defineLab(
    [
      choice('Selection', ['Day', 'Range', 'Stay']),
      choice('Months', ['One', 'Two']),
      choice('Notes', ['None', 'Prices', 'Closed days']),
      choice('Week starts', ['Monday', 'Sunday']),
      choice('Week numbers', ['Hidden', 'Visible']),
      choice('Dates', ['Any date', 'Edition week']),
      scale,
    ],
    ([mode, months, notes, week, numbers, dates, size]) => (
      <Calendar
        id="lab-calendar"
        label={mode === 'Range' ? 'First day' : mode === 'Stay' ? 'Arrive' : 'Edition date'}
        name="edition"
        defaultValue="2027-05-12"
        weekStartsOn={week === 'Sunday' ? 'sunday' : 'monday'}
        weekNumbers={numbers === 'Visible'}
        months={months === 'Two' ? 2 : undefined}
        days={notes === 'Prices' ? prices : notes === 'Closed days' ? closed : undefined}
        size={sizes(size)}
        min={dates === 'Edition week' ? '2027-05-10' : undefined}
        max={dates === 'Edition week' ? '2027-05-16' : undefined}
        nights={mode === 'Stay'}
        minDays={mode === 'Stay' ? 2 : undefined}
        maxDays={mode === 'Stay' ? 7 : undefined}
        end={
          mode === 'Day'
            ? undefined
            : {
                label: mode === 'Stay' ? 'Leave' : 'Last day',
                name: 'until',
                defaultValue: '2027-05-14',
              }
        }
      />
    ),
  ),
  'date-picker': defineLab(
    [
      choice('Selection', ['Day', 'Range', 'Range in one text']),
      choice('Layout', ['Field', 'Button']),
      dateFormat,
      choice('Presets', ['Hidden', 'Visible', 'In the panel']),
      fieldLook,
      scale,
      width,
    ],
    ([mode, layout, format, presets, look, size, wide]) => (
      <DatePicker
        id="lab-date"
        label={mode === 'Day' ? 'Activity date' : 'Activity from'}
        name="from"
        defaultValue="2027-04-01"
        end={
          mode === 'Day'
            ? undefined
            : { label: 'Through', name: 'until', defaultValue: '2027-04-30' }
        }
        layout={layout === 'Button' ? 'button' : undefined}
        format={yearFirst(format)}
        typed={mode === 'Range in one text'}
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        fullWidth={wide === 'Full'}
        presetsIn={presets === 'In the panel' ? 'panel' : undefined}
        presets={
          presets !== 'Hidden'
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
      dateFormat,
      choice('Presets', ['Hidden', 'Visible']),
      fieldLook,
      scale,
      width,
    ],
    ([mode, interval, format, presets, look, size, wide]) => (
      <DatetimePicker
        id="lab-datetime"
        label="Release at"
        name="release"
        defaultValue="2027-05-12T09:00"
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        fullWidth={wide === 'Full'}
        step={Number.parseInt(interval, 10) * 60}
        format={yearFirst(format)}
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
  wheel: defineLab(
    [
      choice('Values', ['Time', 'Duration', 'Words']),
      choice('Band', ['Hidden', 'Visible']),
      scale,
      choice('State', ['Enabled', 'Disabled']),
    ],
    ([values, band, size, state]) => (
      <Wheel
        key={values}
        legend={{ Time: 'Wake me at', Duration: 'Bake for', Words: 'Remind me on' }[values]}
        band={band === 'Visible'}
        size={sizes(size)}
        disabled={state === 'Disabled'}
      >
        <WheelColumn
          label={{ Time: 'Hour', Duration: 'Hours', Words: 'Day' }[values]}
          name="first"
          defaultValue={{ Time: '08', Duration: '1', Words: 'Thursday' }[values]}
          loop={values === 'Words'}
          sign={values === 'Time' ? ':' : undefined}
          unit={values === 'Duration' ? 'h' : undefined}
        >
          {(values === 'Words'
            ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
            : values === 'Time'
              ? ['06', '07', '08', '09', '10', '11', '12']
              : ['0', '1', '2', '3', '4', '5']
          ).map((text) => (
            <option key={text}>{text}</option>
          ))}
        </WheelColumn>
        <WheelColumn
          label={{ Time: 'Minute', Duration: 'Minutes', Words: 'Part of the day' }[values]}
          name="second"
          defaultValue={{ Time: '30', Duration: '20', Words: 'noon' }[values]}
          loop={values !== 'Words'}
          unit={values === 'Duration' ? 'min' : undefined}
        >
          {(values === 'Words'
            ? ['morning', 'noon', 'afternoon', 'evening']
            : ['00', '10', '20', '30', '40', '50']
          ).map((text) => (
            <option key={text}>{text}</option>
          ))}
        </WheelColumn>
      </Wheel>
    ),
  ),
  'time-picker': defineLab(
    [
      choice('Precision', ['Minutes', 'Seconds']),
      choice('Selection', ['Time', 'Range']),
      choice('Clock', ['Of the system', '24 hours']),
      choice('Presets', ['Hidden', 'Visible']),
      fieldLook,
      scale,
      width,
    ],
    ([precision, mode, clock, presets, look, size, wide]) => (
      <TimePicker
        id="lab-time"
        label="Start time"
        name="start"
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        fullWidth={wide === 'Full'}
        step={precision === 'Seconds' ? 1 : 60}
        format={clock === '24 hours' ? 'iso' : undefined}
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
      choice('Mixer', ['Popover', 'Collapsed', 'Expanded']),
      choice('Format', ['Hex', 'RGB', 'OKLCH']),
      choice('Opacity', ['Hidden', 'Visible']),
      choice('Contrast', ['Hidden', 'On white']),
      scale,
    ],
    ([swatches, mixer, format, opacity, contrast, size]) => (
      <ColorPicker
        id="lab-ink"
        label="Print ink"
        name="ink"
        defaultValue="#294943"
        swatches={swatches === 'None' ? undefined : ink}
        showSwatchLabels={swatches === 'Named'}
        mixer={unless<'collapsed' | 'expanded'>('Popover', mixer)}
        format={unless<'rgb' | 'oklch'>('Hex', format)}
        alpha={opacity === 'Visible' ? { name: 'opacity', defaultValue: 80 } : undefined}
        contrastWith={contrast === 'On white' ? '#ffffff' : undefined}
        size={sizes(size)}
      />
    ),
  ),
  'otp-input': defineLab(
    [
      choice('Length', ['4', '6', '8'], '6'),
      choice('Appearance', ['Boxes', 'Soft', 'Underline']),
      choice('Groups', ['None', 'Two halves']),
      scale,
      choice('Characters', ['Digits', 'Letters and digits']),
      choice('Display', ['Visible', 'Private']),
    ],
    ([length, appearance, groups, size, chars, display]) => (
      <OtpInput
        id="lab-code"
        label="Verification code"
        name="code"
        length={Number(length)}
        appearance={unless<'soft' | 'underline'>('Boxes', appearance)}
        groups={groups === 'None' ? undefined : [Number(length) / 2, Number(length) / 2]}
        size={sizes(size)}
        format={chars === 'Digits' ? 'numeric' : 'alphanumeric'}
        masked={display === 'Private'}
      />
    ),
  ),
  'phone-input': defineLab(
    [
      choice('Default country', ['Portugal', 'UK', 'United States', 'None']),
      choice('Countries', ['All', 'A few first', 'Only a few']),
      choice('Layout', ['Joined', 'Separate']),
      choice('State', ['Editable', 'Read only']),
      fieldLook,
      scale,
    ],
    ([country, list, layout, state, look, size]) => (
      <PhoneInput
        id="lab-phone"
        label="Contact number"
        name="phone"
        countries={list === 'Only a few' ? ['PT', 'ES', 'GB', 'US'] : undefined}
        countryOrder={list === 'A few first' ? ['PT', 'ES', 'GB'] : undefined}
        defaultCountry={homes[country as keyof typeof homes]}
        layout={layout === 'Separate' ? 'separate' : undefined}
        readOnly={state === 'Read only'}
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        defaultValue={state === 'Read only' ? '+351912345678' : undefined}
      />
    ),
  ),
  pillbox: defineLab(
    [
      choice('Pill style', ['Solid', 'Outline']),
      choice('Selection limit', ['Unlimited', 'Two']),
      choice('Initial selection', ['One', 'Empty']),
      scale,
    ],
    ([style, limit, initial, size]) => (
      <Pillbox
        id="lab-topics"
        label="Edition sections"
        name="sections"
        summary="Select sections"
        options={topics}
        appearance={style === 'Solid' ? 'solid' : 'outline'}
        maxSelections={limit === 'Two' ? 2 : undefined}
        size={sizes(size)}
        defaultValue={initial === 'One' ? ['arts'] : []}
      />
    ),
  ),
  signature: defineLab(
    [
      choice('Starts with', ['Drawing', 'Typing']),
      choice('Ink', ['Text', 'Blue']),
      choice('Height', ['Small', 'Medium', 'Large'], 'Medium'),
      choice('Under the line', ['Nothing', 'Name and date'], 'Name and date'),
      choice('State', ['Empty', 'Filled', 'Signed', 'Disabled']),
    ],
    ([way, ink, height, under, state]) => (
      <Signature
        id="lab-signature"
        label="Signature"
        name="signature"
        defaultMode={way === 'Typing' ? 'type' : undefined}
        defaultValue={state === 'Filled' || state === 'Signed' ? 'Ana Reis' : undefined}
        signed={state === 'Signed' || undefined}
        disabled={state === 'Disabled'}
        details={
          under === 'Name and date' ? (
            <>
              <span>Ana Reis</span>
              <time dateTime="2027-03-14">14 March 2027</time>
            </>
          ) : undefined
        }
        style={
          ink === 'Text' && height === 'Medium'
            ? undefined
            : {
                '--fui-signature-ink': ink === 'Blue' ? 'var(--fui-info)' : undefined,
                '--fui-signature-height': { Small: '8rem', Large: '16rem' }[height],
              }
        }
      />
    ),
  ),
  'tags-input': defineLab(
    [
      choice('Values', ['Any word', 'Known only']),
      choice('Limit', ['None', 'Three']),
      choice('Clear button', ['Hidden', 'Visible']),
      fieldLook,
      scale,
    ],
    ([known, limit, clear, look, size]) => (
      <TagsInput
        id="lab-keywords"
        label="Keywords"
        name="keywords"
        placeholder="Add a keyword"
        appearance={unless<FieldLook>('Outline', look)}
        size={sizes(size)}
        knownOnly={known === 'Known only'}
        limit={limit === 'Three' ? 3 : undefined}
        clearable={clear === 'Visible'}
        defaultValue={['harbor', 'lighthouse']}
        suggestions={keywords}
      />
    ),
  ),
  'file-upload': defineLab(
    [
      choice('Layout', ['Dropzone', 'Inline', 'Grid']),
      choice('Files', ['Multiple', 'Single']),
      choice('Image previews', ['Hidden', 'Visible']),
      choice('Sending', ['With the form', 'In parts']),
      scale,
    ],
    ([layout, files, previews, sending, size]) => (
      <FileUpload
        id="lab-files"
        label="Story photographs"
        name="photos"
        multiple={files === 'Multiple'}
        layout={unless<'inline' | 'grid'>('Dropzone', layout)}
        size={sizes(size)}
        previewImages={previews === 'Visible'}
        uploadUrl={sending === 'In parts' ? '/uploads' : undefined}
        resumable={sending === 'In parts'}
        dropLabel={files === 'Multiple' ? 'Add photographs' : 'Add a photograph'}
        hint="JPEG, PNG or WebP"
        accept="image/jpeg,image/png,image/webp"
      />
    ),
  ),
};
