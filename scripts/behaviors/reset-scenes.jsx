// Every way in which a component holds a value that a form can reset, for reset.mjs. `draw` gets the
// value and its handler, `first` is what it starts with, and `change` does what a person would. One
// that `tells` has a list or a text that its own script puts back, and says so when it is not
// controlled.
import { startTransition, StrictMode, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as F from 'formafui/react';

/** Write into a field as typing does, so that React and the behaviors hear of it. */
const type =
  (text, field = 'input') =>
  (form) => {
    const control = form.querySelector(field);
    // The setter of the browser. React has put one of its own on the element.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value').set.call(
      control,
      text,
    );
    for (const name of ['input', 'change'])
      control.dispatchEvent(new Event(name, { bubbles: true }));
  };
const press = (target) => (form) => form.querySelector(target).click();
const pick =
  (...values) =>
  (form) => {
    const list = form.querySelector('select');
    for (const option of list.options) option.selected = values.includes(option.value);
    for (const name of ['input', 'change']) list.dispatchEvent(new Event(name, { bubbles: true }));
  };

/** For a component that hands on the event of its control. */
const byEvent = ({ tell, ...own }) => ({ ...own, onChange: ({ target }) => tell(target.value) });
const byCheck = ({ tell, value, defaultValue }) => ({
  ...(value === undefined ? { defaultChecked: defaultValue } : { checked: value }),
  onChange: ({ target }) => tell(target.checked),
});
const byValue = ({ tell, ...own }) => ({ ...own, onValueChange: tell });

const options = ['one', 'two', 'three'].map((value) => ({ value, label: 'Label ' + value }));
const list = options.map(({ value, label }) => (
  <option key={value} value={value}>
    {label}
  </option>
));
const text = { first: 'one', change: type('two') };
const boxes = { first: ['one'], change: press('[value="two"]') };
const radios = { first: 'one', change: press('[value="two"]') };

const scenes = {
  input: {
    text: { ...text, draw: (own) => <F.Input name="f" {...byEvent(own)} /> },
    number: {
      first: '1',
      change: type('2'),
      draw: (own) => <F.Input type="number" name="f" {...byEvent(own)} />,
    },
    clearable: { ...text, draw: (own) => <F.Input clearable name="f" {...byEvent(own)} /> },
  },
  textarea: {
    text: {
      ...text,
      change: type('two', 'textarea'),
      draw: (own) => <F.Textarea resize="auto" name="f" {...byEvent(own)} />,
    },
  },
  checkbox: {
    off: {
      first: false,
      change: press('input'),
      draw: (own) => <F.Checkbox name="f" {...byCheck(own)} />,
    },
    on: {
      first: true,
      change: press('input'),
      draw: (own) => <F.Checkbox name="f" {...byCheck(own)} />,
    },
    group: {
      ...boxes,
      draw: (own) => (
        <F.CheckboxGroup
          legend="Desks"
          name="f"
          selectAll="All"
          options={options}
          {...byValue(own)}
        />
      ),
    },
  },
  radio: {
    alone: {
      ...radios,
      draw: ({ tell, value, defaultValue }) =>
        options.map((one) => (
          <F.Radio
            key={one.value}
            name="f"
            value={one.value}
            {...(value === undefined
              ? { defaultChecked: one.value === defaultValue }
              : { checked: one.value === value })}
            onChange={() => tell(one.value)}
          />
        )),
    },
    group: {
      ...radios,
      draw: (own) => <F.RadioGroup legend="Desk" name="f" options={options} {...byValue(own)} />,
    },
  },
  switch: {
    off: {
      first: false,
      change: press('input'),
      draw: (own) => <F.Switch name="f" {...byCheck(own)} />,
    },
  },
  segmented: {
    text: {
      ...radios,
      draw: (own) => <F.Segmented legend="View" name="f" options={options} {...byValue(own)} />,
    },
  },
  toggle: {
    button: {
      first: false,
      // A button is no field, so a reset does not know it.
      keeps: true,
      change: press('button'),
      draw: ({ tell, value, defaultValue }) => (
        <F.Toggle pressed={value} defaultPressed={defaultValue} onPressedChange={tell}>
          Bold
        </F.Toggle>
      ),
    },
  },
  rating: {
    stars: {
      first: 2,
      change: press('[value="4"]'),
      draw: (own) => <F.Rating legend="Stars" name="f" {...byValue(own)} />,
    },
    empty: {
      first: 0,
      change: press('[value="4"]'),
      draw: (own) => <F.Rating legend="Stars" name="f" {...byValue(own)} />,
    },
  },
  slider: {
    one: {
      first: 20,
      change: type('60'),
      draw: (own) => <F.Slider label="Volume" name="f" {...byValue(own)} />,
    },
    range: {
      first: [20, 80],
      change: type('60'),
      draw: (own) => <F.Slider label="Price" name="f" endName="g" {...byValue(own)} />,
    },
  },
  knob: {
    one: {
      first: 20,
      change: type('60'),
      draw: (own) => <F.Knob label="Volume" name="f" {...byValue(own)} />,
    },
  },
  ruler: {
    one: {
      first: 20,
      change: type('60'),
      draw: (own) => <F.Ruler label="Length" name="f" {...byValue(own)} />,
    },
  },
  select: {
    native: {
      first: 'two',
      change: pick('three'),
      draw: (own) => (
        <F.Select name="f" {...byEvent(own)}>
          {list}
        </F.Select>
      ),
    },
    several: {
      first: ['one'],
      change: pick('two', 'three'),
      draw: ({ tell, ...own }) => (
        <F.Select
          multiple
          name="f"
          {...own}
          onChange={({ target }) => tell(Array.from(target.selectedOptions, (one) => one.value))}
        >
          {list}
        </F.Select>
      ),
    },
    menu: {
      first: 'two',
      change: pick('three'),
      draw: (own) => <F.SelectMenu label="Desk" name="f" options={options} {...byValue(own)} />,
    },
    'menu of several': {
      first: ['one'],
      change: pick('two', 'three'),
      draw: (own) => (
        <F.SelectMenu multiple label="Desk" name="f" options={options} {...byValue(own)} />
      ),
    },
  },
  autocomplete: {
    text: {
      ...text,
      draw: (own) => (
        <F.Autocomplete label="City" name="f" suggestions={['Porto']} {...byValue(own)} />
      ),
    },
  },
  pillbox: {
    text: {
      ...boxes,
      draw: (own) => <F.Pillbox label="Topics" name="f" options={options} {...byValue(own)} />,
    },
    limit: {
      ...boxes,
      draw: (own) => (
        <F.Pillbox label="Topics" name="f" maxSelections={2} options={options} {...byValue(own)} />
      ),
    },
  },
  signature: {
    typed: {
      first: 'Ana',
      change: type('Tom', '[data-part="draft"]'),
      draw: (own) => <F.Signature label="Signature" name="f" {...byValue(own)} />,
    },
  },
  'tags-input': {
    text: {
      first: ['one'],
      change: type('one, two'),
      draw: (own) => (
        <F.TagsInput label="Keywords" name="f" suggestions={['one', 'two']} {...byValue(own)} />
      ),
    },
    typed: {
      first: ['one'],
      change: type('two,', '[data-part="draft"]'),
      draw: (own) => <F.TagsInput label="Keywords" name="f" limit={3} {...byValue(own)} />,
    },
  },
  calendar: {
    day: {
      first: '2026-06-10',
      change: type('2026-07-20'),
      draw: (own) => <F.Calendar label="Day" name="f" {...byValue(own)} />,
    },
  },
  'date-picker': {
    day: {
      first: '2026-06-10',
      change: type('2026-07-20'),
      draw: (own) => <F.DatePicker label="Day" name="f" {...byValue(own)} />,
    },
    range: {
      first: ['2026-06-10', '2026-06-12'],
      change: press('[data-preset]'),
      draw: ({ tell, value, defaultValue }) => (
        <F.DatePicker
          label="From"
          name="f"
          layout="button"
          value={value?.[0]}
          defaultValue={defaultValue?.[0]}
          end={{ label: 'To', name: 'g', value: value?.[1], defaultValue: defaultValue?.[1] }}
          presets={[{ label: 'July', value: '2026-07-01', end: '2026-07-31' }]}
          onValueChange={(from, to) => tell([from, to])}
        />
      ),
    },
  },
  'datetime-picker': {
    moment: {
      first: '2026-06-10T09:00',
      change: type('2026-07-20T10:30'),
      draw: (own) => <F.DatetimePicker label="Start" name="f" {...byValue(own)} />,
    },
  },
  'time-picker': {
    time: {
      first: '09:00',
      change: type('10:30'),
      draw: (own) => <F.TimePicker label="Start" name="f" {...byValue(own)} />,
    },
  },
  wheel: {
    words: {
      first: 'two',
      change: pick('three'),
      draw: (own) => (
        <F.Wheel legend="Number">
          <F.WheelColumn label="Number" name="f" {...byValue(own)}>
            {list}
          </F.WheelColumn>
        </F.Wheel>
      ),
    },
  },
  'color-picker': {
    hex: {
      first: '#112233',
      change: type('#445566'),
      draw: (own) => <F.ColorPicker label="Accent" name="f" {...byValue(own)} />,
    },
    opacity: {
      first: '#112233',
      change: (form) => {
        type('#445566')(form);
        type('40', '[data-part="alpha"]')(form);
      },
      draw: (own) => (
        <F.ColorPicker label="Accent" name="f" alpha={{ name: 'g' }} {...byValue(own)} />
      ),
    },
  },
  'phone-input': {
    number: {
      first: '+351912345678',
      change: type('+34 612 345 678', '[type="tel"]'),
      draw: (own) => <F.PhoneInput label="Phone" name="f" defaultCountry="PT" {...byValue(own)} />,
    },
    list: {
      first: '+351912345678',
      change: type('+34612345678', '[type="tel"]'),
      draw: (own) => (
        <F.PhoneInput
          label="Phone"
          name="f"
          defaultCountry="pt"
          countries={[
            { code: 'pt', label: 'Portugal', prefix: '+351' },
            { code: 'es', label: 'Spain', prefix: '+34' },
          ]}
          {...byValue(own)}
        />
      ),
    },
    country: {
      first: 'PT',
      tells: true,
      change: pick('ES'),
      draw: ({ tell, value, defaultValue }) => (
        <F.PhoneInput
          label="Phone"
          country={value}
          defaultCountry={defaultValue}
          onCountryChange={tell}
        />
      ),
    },
    'country of a list': {
      first: 'pt',
      tells: true,
      change: pick('es'),
      draw: ({ tell, value, defaultValue }) => (
        <F.PhoneInput
          label="Phone"
          country={value}
          defaultCountry={defaultValue}
          onCountryChange={tell}
          countries={[
            { code: 'gb', label: 'United Kingdom', prefix: '+44' },
            { code: 'pt', label: 'Portugal', prefix: '+351' },
            { code: 'es', label: 'Spain', prefix: '+34' },
          ]}
        />
      ),
    },
  },
  'otp-input': {
    code: {
      first: '123456',
      change: type('654321'),
      draw: (own) => <F.OtpInput label="Code" name="f" {...byValue(own)} />,
    },
  },
  'password-input': {
    text: { ...text, draw: (own) => <F.PasswordInput name="f" {...byValue(own)} /> },
  },
  'number-input': {
    number: {
      first: 3,
      change: type('12'),
      draw: (own) => <F.NumberInput name="f" {...byValue(own)} />,
    },
  },
  composer: {
    message: {
      ...text,
      form: true,
      change: type('two', 'textarea'),
      draw: ({ tell, value, defaultValue, ...form }) => (
        <F.Composer
          label="Message"
          name="f"
          message={value}
          defaultMessage={defaultValue}
          onMessageChange={tell}
          {...form}
        />
      ),
    },
  },
  'filter-bar': {
    choice: {
      ...radios,
      form: true,
      draw: ({ tell, value, defaultValue, ...form }) => (
        <F.FilterBar {...form}>
          <F.Segmented
            legend="View"
            name="f"
            options={options}
            {...byValue({ tell, value, defaultValue })}
          />
          <span data-part="count" />
          <button type="reset">Reset</button>
        </F.FilterBar>
      ),
    },
  },
  compare: {
    line: {
      first: 50,
      change: type('70'),
      draw: ({ tell, value, defaultValue }) => (
        <F.Compare
          before={<i />}
          after={<i />}
          position={value}
          defaultPosition={defaultValue}
          onPositionChange={tell}
        />
      ),
    },
  },
  pagination: {
    size: {
      first: 20,
      modes: [true],
      change: pick('50'),
      draw: ({ tell, value }) => (
        <F.Pagination
          count={3}
          href={(page) => '#' + page}
          pageSize={value}
          pageSizes={[10, 20, 50]}
          onPageSizeChange={tell}
        />
      ),
    },
  },
  table: {
    rows: {
      first: ['one'],
      modes: [true],
      change: press('[value="two"]'),
      draw: ({ tell, value }) => (
        <F.TableFrame
          title="Stories"
          selected={value}
          onSelectedChange={tell}
          selection={<F.TableCount />}
        >
          <F.Table selectable>
            <thead>
              <tr>
                <th />
                <th>Name</th>
              </tr>
            </thead>
            <tbody>
              {options.map(({ value }) => (
                <tr key={value}>
                  <td>
                    <F.Checkbox name="f" value={value} aria-label={value} />
                  </td>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </F.Table>
        </F.TableFrame>
      ),
    },
  },
  gallery: {
    items: {
      first: ['one'],
      modes: [false, true],
      tells: true,
      change: press('[value="two"]'),
      draw: ({ tell, value, defaultValue }) => (
        <F.Gallery
          label="Stories"
          selectable
          selectName="f"
          selected={value}
          defaultSelected={defaultValue}
          onSelectedChange={tell}
          items={options.map(({ value, label }) => ({ value, title: label }))}
        />
      ),
    },
  },
  'file-upload': {
    files: {
      first: undefined,
      modes: [false],
      change: (form) => addFile(form),
      draw: () => <F.FileUpload label="Files" name="f" />,
    },
  },
  'file-picker': {
    files: {
      first: undefined,
      modes: [false],
      change: (form) => addFile(form),
      draw: () => <F.FilePicker label="Files" name="f" />,
    },
  },
  editor: {
    text: {
      first: '<p>one</p>',
      tells: true,
      modes: [false],
      change: (form) =>
        form
          .querySelector('[data-fui="editor"]')
          .dispatchEvent(new CustomEvent('fui:editor-insert', { detail: { html: '<p>two</p>' } })),
      draw: ({ tell, defaultValue }) => (
        <F.Editor label="Story" name="f" defaultHTML={defaultValue} onContentChange={tell} />
      ),
    },
  },
};

function addFile(form) {
  const files = new DataTransfer();
  files.items.add(new File(['a'], 'a.txt', { type: 'text/plain' }));
  const input = form.querySelector('input[type="file"]');
  input.files = files.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function Held({ scene, controlled, refuse, onReset, action }) {
  const [value, setValue] = useState(scene.first);
  window.state = value;
  const tell = (next) => {
    window.said.push(next);
    if (!refuse) setValue(next);
  };
  const own = controlled ? { tell, value } : { tell, defaultValue: scene.first };
  const form = {
    id: 'form',
    onReset: onReset && (() => setValue(scene.first)),
    // As people write it who set a state after an await, so that it comes with the reset.
    action:
      action === undefined
        ? undefined
        : async () => {
            await null;
            if (action) startTransition(() => setValue(scene.first));
          },
  };
  if (scene.form) return scene.draw({ ...own, ...form });
  return (
    <form {...form}>
      {scene.draw(own)}
      <button type="reset">Reset</button>
    </form>
  );
}

let root;
let scene;
/** Put one scene on an empty page. `how` is what the page does with the value and the form. */
window.show = (id, name, { prevent, ...how }) => {
  root?.unmount();
  scene = scenes[id][name];
  window.said = [];
  window.resets = 0;
  document.body.innerHTML = '<main></main><button id="send" form="form">Send</button>';
  const main = document.querySelector('main');
  main.addEventListener('reset', (event) => {
    if (prevent) event.preventDefault();
    window.resets++;
  });
  root = createRoot(main);
  flushSync(() =>
    root.render(
      <StrictMode>
        <Held scene={scene} {...how} />
      </StrictMode>,
    ),
  );
};
window.change = () => scene.change(document.querySelector('form'));

/** The scenes of a component, and in which of the two forms it can be. */
window.namesOf = (id) =>
  Object.entries(scenes[id]).map(([name, { modes = [true, false], keeps, tells }]) => ({
    name,
    modes,
    keeps,
    tells,
  }));

/** What a person sees, what the form would send, and what the page holds. */
window.look = async () => {
  // The behaviors look at a form after it has been reset, and at the size of a row after a frame,
  // which a busy machine draws late. The editor loads on demand.
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 20)));
  for (
    let tries = 0;
    tries < 100 && document.querySelector('form [data-fui="editor"]:not(:has(.ProseMirror))');
    tries++
  )
    await new Promise((done) => setTimeout(done, 20));
  const form = document.querySelector('form');
  const all = (selector) => Array.from(form.querySelectorAll(selector));
  // What a table has said last stands there until it says something else.
  for (const said of all('[data-part="announcement"]')) said.textContent = '';
  const valueOf = (control) =>
    /checkbox|radio/.test(control.type)
      ? [control.checked, control.indeterminate].join()
      : control.type === 'select-multiple'
        ? Array.from(control.selectedOptions, (option) => option.value).join()
        : control.value;
  return {
    seen: [
      form.innerText.replace(/\s+/g, ' ').trim(),
      ...all('input, select, textarea, output').map(valueOf),
      ...all('[aria-pressed]').map((one) => one.ariaPressed),
      // Digits that are still on their way are no state.
      ...all('[style]:not([data-part="roll"] *)').map((one) => one.getAttribute('style')),
    ].join(' | '),
    sent: Array.from(
      new FormData(form),
      ([name, value]) => name + '=' + (value.name ?? value),
    ).join('&'),
    state: JSON.stringify(window.state) ?? '',
    calls: window.said.length,
  };
};
