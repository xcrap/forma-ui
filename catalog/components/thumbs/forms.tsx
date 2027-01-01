import type { ReactNode } from 'react';
import {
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
  Knob,
  NumberInput,
  OtpInput,
  PasswordInput,
  PhoneInput,
  Pillbox,
  Radio,
  Rating,
  Ruler,
  Segmented,
  Select,
  Signature,
  Slider,
  Switch,
  TagsInput,
  Textarea,
  TimePicker,
  Wheel,
  WheelColumn,
} from 'formafui/react';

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
    <div data-fui="autocomplete" className="specimen-open">
      <input type="text" data-fui="input" defaultValue="São" aria-label="Island" />
      <div data-part="suggestions" data-placement="inline">
        <div data-part="list" role="listbox" aria-label="Islands">
          {['Miguel', 'Jorge'].map((name, index) => (
            <div role="option" aria-selected={index === 0} key={name}>
              <span data-part="option-text">
                <mark>São</mark> {name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  ),
  'phone-input': (
    <PhoneInput label="Contact number" defaultCountry="PT" defaultValue="+351912345678" />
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
  calendar: <Calendar label="Edition date" defaultValue="2027-02-17" />,
  'date-picker': <DatePicker label="Activity date" defaultValue="2027-04-01" />,
  'datetime-picker': <DatetimePicker label="Release at" defaultValue="2027-05-12T09:00" />,
  'time-picker': <TimePicker label="Opening time" defaultValue="09:00" />,
  wheel: (
    <Wheel legend="Wake me at" hideLegend>
      <WheelColumn label="Hour" loop sign=":" defaultValue="06">
        {['04', '05', '06', '07', '08'].map((hour) => (
          <option key={hour}>{hour}</option>
        ))}
      </WheelColumn>
      <WheelColumn label="Minute" loop defaultValue="40">
        {['30', '35', '40', '45', '50'].map((minute) => (
          <option key={minute}>{minute}</option>
        ))}
      </WheelColumn>
    </Wheel>
  ),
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
  'tags-input': <TagsInput label="Keywords" defaultValue={['harbor', 'lighthouse', 'whales']} />,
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
  knob: <Knob label="Brightness" unit="%" defaultValue={64} />,
  ruler: <Ruler label="Weight" unit=" kg" min={40} max={160} step={0.1} defaultValue={72.4} />,
  signature: (
    <Signature
      label="Signature"
      defaultValue="Ana Reis"
      readOnly
      style={{ '--fui-signature-height': '6rem' }}
    />
  ),
  slider: <Slider label="Image quality" unit="%" defaultValue={70} />,
  'number-input': (
    <FormField label="Copies">
      <NumberInput min={0} defaultValue={24} layout="split" />
    </FormField>
  ),
  // Plain markup, because the component loads its document engine.
  editor: (
    <div data-fui="editor" data-ready="">
      <div data-part="toolbar">
        {[
          ['bold', 'B'],
          ['italic', 'I'],
          ['heading', 'H2'],
          ['undo', '↶'],
          ['redo', '↷'],
        ].map(([format, label]) => (
          <button type="button" data-format={format} key={format}>
            {label}
          </button>
        ))}
      </div>
      <div data-part="document">
        <h2>Above the caldera</h2>
        <p>
          Morning light reaches the caldera <strong>before the first hikers</strong> arrive.
        </p>
      </div>
    </div>
  ),
  composer: (
    <Composer
      label="Note"
      hideLabel
      placeholder="Write a note to the editor…"
      rows={3}
      attachments={{ name: 'files', label: 'Attach files', icon: <Icon name="paperclip" /> }}
      clearLabel={false}
      sendIcon={<Icon name="send" />}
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
