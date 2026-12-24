import type { ReactNode } from 'react';
import {
  Autocomplete,
  Calendar,
  Checkbox,
  ColorPicker,
  Composer,
  DatePicker,
  DatetimePicker,
  FileUpload,
  FormField,
  Icon,
  Input,
  NumberInput,
  OtpInput,
  PasswordInput,
  PhoneInput,
  Pillbox,
  Radio,
  Rating,
  Segmented,
  Select,
  Slider,
  Switch,
  Textarea,
  TimePicker,
} from '@forma-ui/react';
import { EditorOnDemand } from './live';

/* A form of its own keeps the choices apart when the same specimen is on the page twice. */
export const forms = {
  field: (
    <FormField label="Photo credit" hint="Shown below the photograph.">
      <Input placeholder="Photographer’s name" autoComplete="off" />
    </FormField>
  ),
  // Each has its label, so the controls of a row stand on one line.
  input: (
    <FormField label="Title">
      <Input defaultValue="Tide tables" autoComplete="off" />
    </FormField>
  ),
  'password-input': (
    <FormField label="Password">
      <PasswordInput autoComplete="off" defaultValue="paper-boat" />
    </FormField>
  ),
  select: (
    <FormField label="Section">
      <Select defaultValue="Field notes">
        <option>Field notes</option>
        <option>Dispatches</option>
        <option>Culture</option>
        <option>Long reads</option>
      </Select>
    </FormField>
  ),
  autocomplete: (
    <Autocomplete
      label="Island"
      defaultValue="São Miguel"
      suggestions={['São Miguel', 'Santa Maria', 'São Jorge', 'Pico', 'Faial', 'Flores', 'Corvo']}
    />
  ),
  'phone-input': (
    <PhoneInput
      label="Contact number"
      countries={[
        { code: 'PT', label: 'Portugal', prefix: '+351' },
        { code: 'ES', label: 'Spain', prefix: '+34' },
        { code: 'CA', label: 'Canada', prefix: '+1' },
      ]}
      defaultValue="912 345 678"
    />
  ),
  checkbox: (
    <div className="specimen-choices">
      <label>
        <Checkbox defaultChecked /> Byline checked
      </label>
      <label>
        <Checkbox /> Proof approved
      </label>
    </div>
  ),
  radio: (
    <form className="specimen-choices">
      <label>
        <Radio name="specimen-radio" defaultChecked /> Staff photo
      </label>
      <label>
        <Radio name="specimen-radio" /> Licensed image
      </label>
    </form>
  ),
  switch: (
    <div className="specimen-choices">
      <label>
        <Switch defaultChecked /> Captions
      </label>
      <label>
        <Switch /> Comments
      </label>
    </div>
  ),
  rating: (
    <form>
      <Rating
        legend="Rating"
        hideLegend
        name="specimen-rating"
        size="lg"
        defaultValue={4}
        clearLabel={false}
      />
    </form>
  ),
  calendar: <Calendar label="Edition date" defaultValue="2026-11-25" />,
  'date-picker': <DatePicker label="Activity date" defaultValue="2027-04-01" />,
  'datetime-picker': <DatetimePicker label="Release at" defaultValue="2027-05-12T09:00" />,
  'time-picker': <TimePicker label="Opening time" defaultValue="09:00" />,
  'otp-input': <OtpInput label="Verification code" defaultValue="482" />,
  'color-picker': (
    <ColorPicker
      label="Print ink"
      defaultValue="#294943"
      swatches={[
        { label: 'Pine', value: '#294943' },
        { label: 'Sienna', value: '#944e38' },
        { label: 'Ochre', value: '#977422' },
        { label: 'Slate', value: '#4a5a78' },
      ]}
    />
  ),
  pillbox: (
    <Pillbox
      label="Sections"
      options={['Arts', 'Places', 'People', 'Food'].map((label) => ({ label, value: label }))}
      defaultValue={['Arts', 'Places']}
      summary="Add a section"
    />
  ),
  segmented: (
    <form>
      <Segmented
        legend="Show"
        name="specimen-segmented"
        defaultValue="drafts"
        options={['All', 'Drafts', 'Live'].map((label) => ({ value: label.toLowerCase(), label }))}
      />
    </form>
  ),
  slider: <Slider label="Image quality" unit="%" defaultValue={70} />,
  'number-input': (
    <FormField label="Copies">
      <NumberInput min={0} defaultValue={24} layout="split" />
    </FormField>
  ),
  editor: <EditorOnDemand />,
  composer: (
    <Composer
      label="Note"
      hideLabel
      placeholder="Write a note to the editor…"
      rows={3}
      attachments={{ name: 'files', label: 'Attach files', icon: <Icon name="paperclip" /> }}
      clearLabel={false}
      sendIcon={<Icon name="send" />}
      onSend={(_text, _fields, form) => form.reset()}
    />
  ),
  textarea: (
    <FormField label="Introduction">
      <Textarea
        rows={3}
        defaultValue="The afternoon ferry brought the first visitors to the harbor."
      />
    </FormField>
  ),
  'file-upload': <FileUpload label="Cover" dropLabel="Drop a photograph" />,
} satisfies Record<string, ReactNode>;
