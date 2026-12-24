// What a form sends, and what a control still says after the browser, a script or the page has
// changed it. Each scene is one that no example shows.

import { readFile } from 'node:fs/promises';
import { only } from '../catalog-browser.mjs';
import { openForm } from './details.mjs';

const read = (name) =>
  readFile(new URL('../../catalog/snippets/' + name + '.html', import.meta.url), 'utf8');
const image = (name) => ({ name, mimeType: 'image/png', buffer: Buffer.from('x') });
const sent = (page) =>
  page.evaluate(() =>
    Array.from(new FormData(document.querySelector('form')))
      .filter(([, value]) => typeof value === 'string')
      .map((pair) => pair.join('=')),
  );
const valid = (page) => page.evaluate(() => document.querySelector('form').checkValidity());
/** Counts what the form sends, and stays on the page. */
const count = () => {
  window.sends = 0;
  addEventListener('submit', (event) => {
    event.preventDefault();
    window.sends++;
  });
};
const save = '<button>Save</button>';
const saveIn = '<Button type="submit">Save</Button>';
const cities = `Array.from({ length: 30 }, (_, index) => ({ value: 'c' + index, label: 'City ' + index }))`;

export default {
  'color-picker': only('React', async (tools) => {
    const { page, expect } = tools;
    const picker = (id, more) => `<Forma.ColorPicker id="${id}" label="${id}" value={${id}}
      onValueChange={(next) => { said.push(next); set_${id}(next); }}
      swatches={[{ value: '#196652', label: 'Green' }]} ${more} />`;
    await openForm(tools, {
      jsx: `const said = (window.said ??= []);
        const [hex, set_hex] = useState('#5146b7');
        const [oklch, set_oklch] = useState('#5146b7');
        const [clear, set_clear] = useState('#5146b7');
        const [, render] = useState(0);
        window.render = () => render((times) => times + 1);
        return <form>${picker('hex', '')}${picker('oklch', 'format="oklch"')}
          ${picker('clear', 'alpha={{ name: "opacity" }}')}${saveIn}</form>;`,
    });
    const said = () => page.evaluate(() => window.said.splice(0));
    const root = (id) =>
      page.locator('[data-fui="color-picker"]').filter({ has: page.locator('#' + id) });
    for (const [id, value] of [
      ['hex', '#196652'],
      ['oklch', 'oklch(0.459 0.08 171.4)'],
      ['clear', '#196652'],
    ]) {
      await root(id).getByRole('button', { name: 'Green' }).click();
      await expect(page.locator('#' + id), 'the page can keep what it is told').toHaveValue(
        '#196652',
      );
      expect(await said()).toEqual([value]);
    }
    await root('clear').locator('[data-part="alpha"]').press('ArrowLeft');
    expect(await said()).toEqual(['#196652FC']);
    await expect(page.locator('#clear')).toHaveValue('#196652');
    // A render in the middle of a word leaves the word.
    const text = root('hex').locator('[data-part="hex"]');
    await text.fill('#51');
    await page.evaluate(() => window.render());
    await expect(text).toHaveValue('#51');
    await text.fill('rebeccapurple');
    await text.press('Tab');
    await expect(text).toHaveValue('#663399');
  }),

  async 'phone-input'(tools) {
    const { page, expect } = tools;
    await openForm(tools, {
      html: `<form>${await read('phone-input')}${save}</form>`,
      jsx: `return <form><Forma.PhoneInput id="phone" name="phone" label="Phone" defaultCountry="PT"
        countries={[
          { code: 'PT', prefix: '+351', label: 'Portugal' },
          { code: 'GB', prefix: '+44', nationalPrefix: '0', label: 'UK' },
          { code: 'US', prefix: '+1', nationalPrefix: '1', label: 'US' },
        ]} />${saveIn}</form>;`,
    });
    const field = page.locator('#phone');
    for (const [country, typed, number] of [
      ['GB', '+44 (0)20 7946 0958', '+442079460958'],
      ['GB', '020 7946 0958', '+442079460958'],
      ['US', '1 (415) 555-2671', '+14155552671'],
      ['US', '011 44 20 7946 0958', '+442079460958'],
      ['PT', '912 345 678', '+351912345678'],
      ['PT', '+44 (0)20 7946 0958', '+442079460958'],
      // The code without its plus, or a very long number: nobody but the writer can say.
      ['PT', '351 912 345 678', '351 912 345 678'],
    ]) {
      await page.locator('select').selectOption(country);
      await field.fill(typed);
      await field.blur();
      await expect(field, country + ' ' + typed).toHaveValue(number);
    }
    expect(await valid(page), 'the pattern asks again').toBe(false);
  },

  async pillbox(tools) {
    const { page, expect } = tools;
    const options = `[['a', 'Culture'], ['b', 'Nature'], ['c', 'Travel']]`;
    const box = (
      name,
      more,
    ) => `<fieldset data-fui="pillbox" ${more}><legend>${name}</legend><details>
      <summary>${name}</summary><div data-part="choices">${eval(options)
        .map(
          ([value, text]) =>
            `<label><input data-fui="checkbox" type="checkbox" name="${name}" value="${value}" />${text}</label>`,
        )
        .join('')}</div></details><div data-part="pills"></div></fieldset>`;
    const boxIn = (
      name,
      more,
    ) => `<Forma.Pillbox label="${name}" summary="${name}" name="${name}" ${more}
      options={${options}.map(([value, label]) => ({ value, label }))} />`;
    const { errors, save: button } = await openForm(
      tools,
      {
        html: `<form>${box('topics', 'data-required')}${box('off', 'disabled')}${save}</form>`,
        jsx: `return <form>${boxIn('topics', 'required')}${boxIn('off', 'disabled')}${saveIn}</form>;`,
      },
      count,
    );
    await button.click();
    await expect(errors, 'one of them is needed').toHaveText(['Choose at least one option.']);
    const topics = page.getByRole('group', { name: 'topics' });
    await topics.locator('summary').click();
    const search = topics.locator('[data-part="option-search"]');
    await expect(search).toBeFocused();
    await search.pressSequentially('nat');
    await search.press('Enter');
    await expect(errors).toHaveCount(0);
    expect(await sent(page), 'Enter takes the first match').toEqual(['topics=b']);
    expect(await page.evaluate(() => window.sends), 'and does not send the form').toBe(0);
    await page.keyboard.press('Escape');

    // Chrome fills a form in after the page has loaded, and only says that the page is there.
    await topics.locator('input[value="c"]').evaluate((input) => {
      input.checked = true;
      dispatchEvent(new PageTransitionEvent('pageshow'));
    });
    await expect(topics.locator('[data-part="pills"] button')).toHaveCount(2);

    const off = page.getByRole('group', { name: 'off' });
    await expect(off.locator('details')).toHaveCSS('opacity', '0.5');
    await off.locator('summary').click({ force: true });
    await expect(off.locator('details')).not.toHaveAttribute('open');
  },

  async 'datetime-picker'(tools) {
    const { page, expect } = tools;
    await openForm(tools, {
      html: `<form><div data-fui="datetime-picker"><div data-part="fields"><div><label for="at">At</label>
        <input data-fui="input" type="datetime-local" id="at" name="at" value="2026-11-30T09:30" /></div></div>
        <div data-part="presets" role="group" aria-label="Shortcuts">
        <button type="button" data-preset="2026-12-24">Holiday</button></div></div>${save}</form>`,
      jsx: `return <form><Forma.DatetimePicker id="at" name="at" label="At" defaultValue="2026-11-30T09:30"
        presets={[{ label: 'Holiday', value: '2026-12-24' }]} />${saveIn}</form>;`,
    });
    const preset = page.getByRole('button', { name: 'Holiday' });
    await preset.click();
    await expect(page.locator('#at'), 'a day keeps the time').toHaveValue('2026-12-24T09:30');
    await expect(preset).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#at').fill('');
    await preset.click();
    await expect(page.locator('#at')).toHaveValue('2026-12-24T00:00');
  },

  async 'time-picker'(tools) {
    const { page, expect } = tools;
    const field = (id, value) => `<div><label for="${id}">${id}</label>
      <input data-fui="input" type="time" id="${id}" name="${id}" value="${value}" /></div>`;
    for (const [overnight, fine] of [
      ['', false],
      ['overnight', true],
    ]) {
      await openForm(tools, {
        html: `<form><div data-fui="time-picker" data-range="${overnight}"><div data-part="fields">
          ${field('opens', '18:00')}${field('closes', '02:00')}</div></div>${save}</form>`,
        jsx: `return <form><Forma.TimePicker id="opens" name="opens" label="Opens" defaultValue="18:00" ${overnight}
          end={{ id: 'closes', name: 'closes', label: 'Closes', defaultValue: '02:00' }} />${saveIn}</form>;`,
      });
      await expect(page.locator('[data-part="calendar-trigger"]')).toHaveCount(2);
      expect(await valid(page), overnight || 'on one day').toBe(fine);
    }
  },

  async 'file-upload'(tools) {
    const { page, expect } = tools;
    await openForm(tools, {
      html: `<form>${(await read('file-upload'))
        .replace(
          'data-fui="file-upload"',
          'data-fui="file-upload" data-upload-url="/answer" data-sortable',
        )
        .replace('multiple', 'multiple required')}${save}</form>`,
      jsx: `return <form><Forma.FileUpload id="files" name="images" label="Images" multiple required sortable
        uploadUrl="/answer" />${saveIn}</form>;`,
    });
    let number = 0;
    await page.route('**/answer', (route) => route.fulfill({ body: 'id-' + ++number }));
    expect(await valid(page)).toBe(false);
    await page.locator('#files').setInputFiles([image('one.png')]);
    const rows = page.locator('[data-part="files"] > li[data-value]');
    await expect(rows).toHaveCount(1);
    await page.locator('#files').setInputFiles([image('two.png')]);
    await expect(rows).toHaveCount(2);
    expect(await sent(page)).toEqual(['uploaded-images=id-1', 'uploaded-images=id-2']);
    expect(await valid(page), 'they count for a required field').toBe(true);

    // Without dragging and without keys: a press on the handle, and one on where it goes.
    const handle = rows.first().locator('[data-part="handle"]');
    await handle.click();
    await page.getByRole('menuitem', { name: 'Move to the end' }).click();
    expect(await sent(page)).toEqual(['uploaded-images=id-2', 'uploaded-images=id-1']);
    await expect(rows.last().locator('[data-part="handle"]')).toBeFocused();

    await page.evaluate(() => document.querySelector('form').reset());
    await expect(rows).toHaveCount(0);
    expect(await sent(page)).toEqual([]);
    expect(await valid(page)).toBe(false);
  },

  select: only('React', async (tools) => {
    const { page, expect } = tools;
    await openForm(tools, {
      jsx: `const said = (window.said ??= []);
        const [value, setValue] = useState('c0');
        const [, render] = useState(0);
        window.render = () => render((times) => times + 1);
        return <form><Forma.SelectMenu label="City" value={value} options={${cities}}
          onValueChange={(next) => { said.push(next); setValue(next); }} />${saveIn}</form>;`,
    });
    const trigger = page.locator('[data-part="trigger"]');
    const active = page.locator('[role="option"][data-active]');
    await trigger.click();
    await expect(active).toHaveText('City 0');
    for (let step = 0; step < 12; step++) await page.keyboard.press('ArrowDown');
    await page.evaluate(() => window.render());
    await expect(active, 'a render does not move it').toHaveText('City 12');
    await page.keyboard.press('Enter');
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.keyboard.press('Enter');
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => window.said), 'the same choice is no change').toEqual(['c12']);
  }),

  input: only('React', async (tools) => {
    const { page, expect } = tools;
    await openForm(tools, {
      jsx: `const [value, setValue] = useState('');
        return <form><Input id="find" aria-label="Find" clearable={value.length > 0} value={value}
          style={{ width: 240 }} onChange={(event) => setValue(event.target.value)} />${saveIn}</form>;`,
    });
    const field = page.locator('#find');
    await field.focus();
    await page.keyboard.type('abc');
    await expect(field, 'the button comes without taking the focus').toHaveValue('abc');
    await expect(field).toBeFocused();
    await expect(page.locator('[data-fui="input-group"]')).toHaveCSS('width', '240px');
  }),

  slider: only('React', async (tools) => {
    const { page, expect } = tools;
    await openForm(tools, {
      jsx: `const [value, setValue] = useState(80);
        return <form><Forma.Slider id="size" label="Size" unit="%" value={value}
          onValueChange={(next) => setValue(Math.min(next, 80))} />${saveIn}</form>;`,
    });
    await page.locator('#size').press('End');
    await expect(page.locator('#size')).toHaveValue('80');
    await expect(page.locator('output'), 'the words follow the value').toHaveText('80%');
  }),

  checkbox: only('React', async (tools) => {
    const { page, expect } = tools;
    const { errors, save: button } = await openForm(tools, {
      jsx: `return <form><Checkbox id="all" aria-label="All" checked={false} indeterminate onChange={() => {}} />
        <FormField label="Days" required><CheckboxGroup name="days" options={[{ value: 'mon', label: 'Monday' }]} />
        </FormField>${saveIn}</form>;`,
    });
    const all = page.locator('#all');
    await all.click();
    await expect
      .poll(() => all.evaluate((box) => [box.checked, box.indeterminate]), 'the page keeps it')
      .toEqual([false, true]);
    await button.click();
    await expect(errors).toHaveText(['Choose at least one option.']);
    await page.getByLabel('Monday').check();
    await expect(errors).toHaveCount(0);
    expect(await valid(page)).toBe(true);
  }),

  async 'otp-input'(tools) {
    const { page, expect } = tools;
    await openForm(tools, {
      html: `<form><div data-fui="otp-input"><label for="code">Code</label><div data-part="code">
        <input data-fui="input" id="code" name="code" inputmode="numeric" maxlength="6" size="6" /></div></div>${save}</form>`,
      jsx: `return <form><Forma.OtpInput id="code" name="code" label="Code" />${saveIn}</form>;`,
    });
    const field = page.locator('#code');
    await field.fill('123456');
    const place = await page.locator('[data-part="slots"] > span').nth(2).boundingBox();
    await page.mouse.click(place.x + place.width / 2, place.y + place.height / 2);
    await page.keyboard.type('9');
    await expect(field, 'a wrong figure is typed over').toHaveValue('129456');
  },

  async calendar(tools) {
    const { page, expect } = tools;
    const limits = { min: '2027-01-04', max: '2027-02-28', step: '7' };
    const list = Object.entries(limits)
      .map(([name, value]) => `${name}="${value}"`)
      .join(' ');
    await openForm(tools, {
      html: `<form><div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>
        <input data-fui="input" type="date" id="day" name="day" value="2027-01-11" ${list} /></div></div>
        <div data-part="month"></div></div>${save}</form>`,
      jsx: `return <form><Forma.Calendar id="day" name="day" label="Day" defaultValue="2027-01-11" ${list} />${saveIn}</form>;`,
    });
    const day = (date) => page.locator(`button[data-date="${date}"]`).first();
    await expect(day('2027-01-13'), 'the field would refuse it').toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await day('2027-01-13').click({ force: true });
    await expect(page.locator('#day')).toHaveValue('2027-01-11');
    await day('2027-01-18').click();
    await expect(page.locator('#day')).toHaveValue('2027-01-18');
    expect(await valid(page)).toBe(true);

    const next = page.locator('[data-part="next"]');
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next, 'the last month keeps the focus where it is').toBeFocused();
  },

  async 'date-picker'(tools) {
    const { page, expect } = tools;
    await openForm(tools, {
      html: `<form><div data-fui="date-picker"><div data-part="fields"><div>
        <label for="day">Date of first registration of the vehicle</label>
        <input data-fui="input" type="date" id="day" name="day" /></div></div></div>${save}</form>`,
      jsx: `return <form><Forma.DatePicker id="day" name="day" label="Date of first registration of the vehicle" />${saveIn}</form>;`,
    });
    const button = page.locator('[data-part="calendar-trigger"]');
    const [field, mark] = await Promise.all([
      page.locator('#day').boundingBox(),
      button.boundingBox(),
    ]);
    expect(mark.x + mark.width, 'a long label leaves the button in its field').toBeLessThanOrEqual(
      field.x + field.width,
    );
    await page.locator('#day').evaluate((input) => (input.disabled = true));
    await expect(button, 'off with its field').toBeDisabled();
  },
};
