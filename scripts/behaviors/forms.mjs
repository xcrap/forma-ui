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
/** A pair of date fields, as markup and as JSX. `more` has attributes, props and what is inside. */
function rangeScene(id, { kind = 'date-picker', from = '', to = '', more = {}, inner = '' }) {
  const type = kind === 'datetime-picker' ? 'datetime-local' : 'date';
  const name = { calendar: 'Calendar', 'datetime-picker': 'DatetimePicker' }[kind] ?? 'DatePicker';
  const field = (end, value) => `<div><label for="${id + end}">${id + end}</label>
    <input data-fui="input" type="${type}" id="${id + end}" name="${id + end}" value="${value}" /></div>`;
  return {
    html: `<div data-fui="${kind}" ${more.html ?? ''}><div data-part="fields">
      ${field('from', from)}${field('to', to)}</div>
      ${kind === 'calendar' ? '<div data-part="month"></div>' : ''}${inner}</div>`,
    jsx: `<Forma.${name} id="${id}from" name="${id}from" label="${id}from" defaultValue="${from}"
      end={{ id: '${id}to', name: '${id}to', label: '${id}to', defaultValue: '${to}' }} ${more.jsx ?? ''} />`,
  };
}
const openRange = (tools, ...scenes) =>
  openForm(tools, {
    html: `<form>${scenes.map(({ html }) => html).join('')}${save}</form>`,
    jsx: `return <form>${scenes.map(({ jsx }) => jsx).join('')}${saveIn}</form>;`,
  });
const valuesOf = (page, ...ids) =>
  page.evaluate((all) => all.map((id) => document.getElementById(id).value), ids);
const save = '<button>Save</button>';
const saveIn = '<Button type="submit">Save</Button>';
/** An editor: `more` stands in its textarea, `name` in the text box for one without a label. */
const editor = (
  tools,
  more,
  { saved = '', name = '', root = '' } = {},
) => `<div data-fui="editor" ${root}>
  <div role="group" aria-label="Text formatting" data-part="toolbar">${tools
    .map(
      (tool) => `<button type="button" data-format="${tool}" aria-label="${tool}">${tool}</button>`,
    )
    .join('')}</div>
  <div data-part="document" role="textbox" aria-multiline="true" contenteditable="true" ${name && `aria-label="${name}"`}></div>
  <textarea data-part="value" ${more} hidden readonly>${saved.replaceAll('<', '&lt;')}</textarea></div>`;
/** A telephone field with a list of countries that the page has written. */
const ownList = (id, more = '') => `<div data-fui="phone-input"><label for="${id}">Phone</label>
  <div data-part="phone-fields"><select data-fui="select" aria-label="Calling code">
    <option value="PT" data-prefix="+351" selected>Portugal +351</option>
    <option value="GB" data-prefix="+44" data-national-prefix="0">UK +44</option>
    <option value="US" data-prefix="+1" data-national-prefix="1">US +1</option></select>
  <input data-fui="input" id="${id}" type="tel" name="${id}" autocomplete="tel"
    pattern="\\+[1-9][0-9]{1,14}" ${more} /></div></div>`;
/** Two fields beside each other, or one below the other: the number stays where it is. */
async function staysInPlace({ page, mode, expect }) {
  // Both write the same markup, and only a plain page can be looked at before its script.
  if (mode === 'React') return;
  const apart = (id, more) =>
    ownList(id).replace('phone-input"', 'phone-input" data-layout="separate" ' + more);
  const html = [
    apart('own', ''),
    apart('small', 'data-size="sm"'),
    apart('large', 'data-size="lg"'),
    `<div style="max-width: 13rem">${apart('narrow', '')}</div>`,
    apart('automatic', 'data-country="PT"').replace(/<select[^]*<\/select>/, ''),
  ].join('');
  const start = () =>
    page.evaluate((html) => {
      window.placed = () =>
        Array.from(document.querySelectorAll('input[type="tel"]'), (input) => {
          const { x, y, width } = input.getBoundingClientRect();
          return [input.id, Math.round(x), Math.round(y), Math.round(width)].join(' ');
        });
      document.querySelector('main').innerHTML = html;
      // The script hears of it after this.
      return window.placed();
    }, html);
  const placed = () => page.evaluate(() => window.placed());
  const menus = page.locator('[data-fui="select-menu"][data-enhanced]');
  // Once for the fonts.
  await start();
  await expect(menus).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  const before = await start();
  await expect(menus).toHaveCount(5);
  expect(await placed(), 'when the script starts').toEqual(before);
  await page.locator('select').evaluateAll((all) => {
    for (const select of all) {
      select.value = 'US';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await expect(menus.locator('[data-part="trigger"]').first()).toHaveText('+1');
  expect(await placed(), 'with a shorter code').toEqual(before);
}
/** The one that brings its list along: figures in groups, and E.164 for the form. */
async function checkPhone(tools) {
  const { page, expect } = tools;
  const phone = (id, field = '', input = '') => `<div data-fui="phone-input" ${field}>
    <label for="${id}">${id}</label><div data-part="phone-fields">
    <input data-fui="input" id="${id}" name="${id}" type="tel" autocomplete="tel" ${input} /></div></div>`;
  const phoneIn = (id, more = '') =>
    `<Forma.PhoneInput id="${id}" name="${id}" label="${id}" ${more} />`;
  const { errors } = await openForm(
    tools,
    {
      html: `<form>${phone('main', 'data-country="PT" data-country-order="GB ES"')}${phone('none')}
        ${phone('few', 'data-country="ES" data-countries="PT ES" lang="pt"', 'data-error-pattern="Falta um algarismo."')}
        ${phone('fixed', 'data-country="GB"', 'readonly value="+351912345678"')}
        ${phone('off', 'data-country="PT"', 'disabled value="+351912345678"')}${save}</form>`,
      jsx: `return <form>${phoneIn('main', 'defaultCountry="PT" countryOrder={["GB", "ES"]}')}
        ${phoneIn('none')}
        <div lang="pt">${phoneIn('few', 'defaultCountry="ES" countries={["PT", "ES"]} data-error-pattern="Falta um algarismo."')}</div>
        ${phoneIn('fixed', 'defaultCountry="GB" readOnly defaultValue="+351912345678"')}
        ${phoneIn('off', 'defaultCountry="PT" disabled defaultValue="+351912345678"')}${saveIn}</form>;`,
    },
    () => {
      window.said = [];
      // Enter sends the form.
      addEventListener('submit', (event) => event.preventDefault());
      for (const type of ['change', 'fui:phone-change', 'fui:country-change'])
        addEventListener(type, ({ target, detail }) => {
          if (type === 'change' && target.type !== 'tel') return;
          window.said.push(detail?.value ?? detail?.country ?? 'change ' + target.value);
        });
    },
  );
  const said = () => page.evaluate(() => window.said.splice(0));
  const field = (id) => page.locator('#' + id);
  const root = (id) => page.locator('[data-fui="phone-input"]').filter({ has: field(id) });
  const country = (id) => root(id).locator('[data-part="trigger"]');
  const code = (id) => country(id).locator('[data-part="value"]');
  /** What the clipboard or the browser itself writes, which does not come key by key. */
  const write = (id, text, inputType) =>
    field(id).evaluate(
      (input, [value, type]) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: type }));
      },
      [text, inputType],
    );
  const caret = (at) =>
    field('main').evaluate((input, place) => input.setSelectionRange(place, place), at);
  const place = () => field('main').evaluate((input) => input.selectionStart);
  const main = field('main');

  // Each figure goes to its group, and the form gets the number without them.
  await expect(code('main')).toHaveText('+351');
  await expect(country('main')).toHaveAccessibleName('Calling code Portugal +351');
  await expect(main).toHaveAttribute('placeholder', '912 345 678');
  await main.pressSequentially('912345678');
  await expect(main).toHaveValue('912 345 678');
  expect((await said()).at(-1)).toBe('+351912345678');
  expect(await sent(page)).toEqual(['main=+351912345678', 'none=', 'few=', 'fixed=+351912345678']);
  // The caret stays at its figure, wherever the spaces go.
  for (const [at, key, text, next] of [
    [5, '9', '912 394 5678', 6],
    [6, 'Backspace', '912 345 678', 5],
    // Only a space is before the caret, or behind it: the figure on its other side goes.
    [4, 'Backspace', '913 456 78', 2],
    [3, 'Delete', '913 567 8', 3],
  ]) {
    await caret(at);
    await main.press(key);
    await expect(main, key).toHaveValue(text);
    expect(await place(), 'the caret after ' + key).toBe(next);
  }
  await said();
  await main.blur();
  await expect(errors).toHaveText(['Enter a full phone number.']);
  expect(await said(), 'one change, for the whole visit').toEqual(['change 913 567 8']);
  expect(await valid(page)).toBe(false);

  // Nothing is rewritten under a word that an input method is still working on.
  await main.evaluate((input) => {
    input.focus();
    input.value = '91234';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  await expect(main).toHaveValue('91234');
  await main.dispatchEvent('compositionend');
  await expect(main).toHaveValue('912 34');

  // A number from somewhere else brings its country along.
  await write('main', '+44 (0)20 7946 0958', 'insertFromPaste');
  await expect(main).toHaveValue('20 7946 0958');
  await expect(code('main')).toHaveText('+44');
  await expect(errors).toHaveCount(0);
  // Without a country the field asks for one, or takes it from the number.
  await expect(country('none')).toHaveAccessibleName('Calling code Choose a country +');
  await field('none').pressSequentially('612345678');
  await field('none').blur();
  await expect(errors).toHaveText(['Choose a country, or start with + and its code.']);
  await write('none', '+34 612 345 678');
  await expect(code('none')).toHaveText('+34');
  await expect(field('none')).toHaveValue('612 34 56 78');
  await field('none').fill('');
  await expect(code('none'), 'an empty field keeps its country').toHaveText('+34');
  await field('none').pressSequentially('+14155552671');
  await expect(field('none')).toHaveValue('+1 (415) 555-2671');
  await field('none').press('Enter');
  await expect(field('none')).toHaveValue('(415) 555-2671');
  await expect(country('none')).toHaveAccessibleName('Calling code United States +1');
  // From there 011 is the plus, also when the country has changed in the middle of the number.
  await field('none').fill('');
  await country('none').click();
  await page.keyboard.type('united s');
  // The list was scrolled to the country before. What is left of it fits, so nothing fades.
  await expect(root('none').locator('[data-part="list"]')).toHaveCSS('--_fade-start', '0px');
  await page.keyboard.press('Enter');
  await field('none').pressSequentially('011442079460958');
  await field('none').press('Enter');
  await expect(field('none')).toHaveValue('20 7946 0958');
  await expect(code('none')).toHaveText('+44');
  await field('none').fill('');

  // The list says who is in it, in the language of the page, and never shows the wrong country.
  await country('few').click();
  await expect(root('few').getByRole('option')).toHaveText([/Espanha\+34$/, /Portugal\+351$/]);
  await expect(root('few').locator('[data-part="search"]')).toBeHidden();
  await page.keyboard.press('Escape');
  await field('few').pressSequentially('61234567');
  await field('few').blur();
  await expect(errors, 'the words of the page').toHaveText(['Falta um algarismo.']);
  await write('few', '+33612345678', 'insertFromPaste');
  await expect(field('few')).toHaveValue('+33 6 12 34 56 78');
  await expect(code('few')).toHaveText('+');
  expect(await sent(page)).toContain('few=+33612345678');

  // A fixed number has the country of its code, whatever the page says, and no list.
  await expect(field('fixed')).toHaveValue('912 345 678');
  await expect(code('fixed')).toHaveText('+351');
  for (const id of ['fixed', 'off']) await expect(country(id)).toBeDisabled();

  // Another country takes the figures over, and the caret is back in the number.
  await write('main', '612345678', 'insertFromPaste');
  await said();
  await country('main').click();
  const rows = root('main').getByRole('option');
  await expect(rows.nth(0)).toHaveText(/United Kingdom\+44$/);
  await expect(rows.nth(1)).toHaveText(/Spain\+34$/);
  await expect(rows.nth(2)).toHaveText(/Afghanistan\+93$/);
  await page.keyboard.type('+34');
  await page.keyboard.press('Enter');
  await expect(main).toBeFocused();
  await expect(main).toHaveValue('612 34 56 78');
  expect((await said()).filter((one) => !one.startsWith('change'))).toEqual(['+34612345678', 'ES']);

  // On the way back the browser fills in what was in the field, so that is the whole number then.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect(main).toHaveValue('+34612345678');
  await page.evaluate(() =>
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  );
  await expect(main).toHaveValue('612 34 56 78');
  await page.evaluate(() => document.querySelector('form').reset());
  await expect(main).toHaveValue('');
  await expect(code('main')).toHaveText('+351');
  await expect(field('fixed')).toHaveValue('912 345 678');
}
const cities = `Array.from({ length: 30 }, (_, index) => ({ value: 'c' + index, label: 'City ' + index }))`;

export const fixture = 'blank';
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
      html: `<form>${ownList('phone')}${ownList('fixed', 'readonly value="+351912345678"')}${save}</form>`,
      jsx: `const countries = [
          { code: 'PT', prefix: '+351', label: 'Portugal' },
          { code: 'GB', prefix: '+44', nationalPrefix: '0', label: 'UK' },
          { code: 'US', prefix: '+1', nationalPrefix: '1', label: 'US' },
        ];
        const own = { defaultCountry: 'PT', countries };
        return <form><Forma.PhoneInput id="phone" name="phone" label="Phone" {...own} />
          <Forma.PhoneInput id="fixed" name="fixed" label="Fixed" readOnly
            defaultValue="+351912345678" {...own} />${saveIn}</form>;`,
    });
    const field = page.locator('#phone');
    const list = (id) => page.locator('[data-fui="phone-input"]').filter({ has: page.locator(id) });
    const button = (id) => list(id).locator('[data-part="trigger"]');
    await expect(button('#fixed'), 'the country of a number that is fixed').toBeDisabled();
    await expect(page.locator('select:visible'), 'no list of the system opens').toHaveCount(0);
    await expect(page.locator('#fixed')).toHaveValue('+351912345678');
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
      await field.fill('');
      const other = (await page.locator('select').first().inputValue()) !== country;
      await button('#phone').click();
      const name = { PT: 'Portugal +351', GB: 'UK +44', US: 'US +1' }[country];
      await list('#phone').getByRole('option', { name, exact: true }).click();
      if (other) await expect(field, 'the number is next').toBeFocused();
      await field.fill(typed);
      await field.blur();
      await expect(field, country + ' ' + typed).toHaveValue(number);
    }
    expect(await valid(page), 'the pattern asks again').toBe(false);
    // Three figures are no number, and must not become one.
    await field.fill('912');
    await field.blur();
    await expect(field).toHaveValue('912');
    expect(await valid(page)).toBe(false);
    await expect(page.locator('[data-part="error"]')).toHaveText('Enter a full phone number.');
    // France is not in the list, so the list shows no country at all.
    await field.fill('+33 6 12 34 56 78');
    await field.blur();
    await expect(field).toHaveValue('+33612345678');
    await expect(page.locator('select').first()).toHaveValue('');
    await expect(button('#phone')).toHaveText('+');
    await checkPhone(tools);
    await staysInPlace(tools);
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

    // Today is off on a day that the field or the page does not take.
    await page.clock.setFixedTime('2026-08-19T10:20:00');
    const today = page.getByRole('button', { name: 'Today', exact: true });
    const open = page.locator('[data-part="calendar-trigger"]');
    for (const [name, limits, note, fine] of [
      ['any day', '', '', true],
      ['until this evening', 'max="2026-08-19T18:00"', '', true],
      ['from tomorrow', 'min="2026-08-20T09:00"', '', false],
      ['until yesterday', 'max="2026-08-18T18:00"', '', false],
      ['on Mondays', 'min="2026-08-03T09:00" step="604800"', '', false],
      ['closed', '', 'Closed', false],
    ]) {
      await openForm(tools, {
        html: `<form><div data-fui="datetime-picker" data-today><div data-part="fields"><div>
          <label for="at">At</label><input data-fui="input" type="datetime-local" id="at" ${limits} /></div></div>
          ${note && `<ul data-part="day-notes"><li data-date="2026-08-19" data-disabled>${note}</li></ul>`}
          </div>${save}</form>`,
        jsx: `return <form><Forma.DatetimePicker id="at" label="At" today ${limits}
          days={${note ? `[{ date: '2026-08-19', note: '${note}', disabled: true }]` : '[]'}} />${saveIn}</form>;`,
      });
      await open.click();
      if (!fine) await expect(today, name).toBeDisabled();
      else {
        await today.click();
        await expect(page.locator('#at'), name).toHaveValue('2026-08-19T11:00');
        expect(await valid(page), name).toBe(true);
      }
    }

    // The start of a range is free, and its end has to be two to five days from there.
    await openRange(
      tools,
      rangeScene('', {
        kind: 'datetime-picker',
        from: '2027-03-10T09:00',
        more: {
          html: 'data-min-days="2" data-max-days="5" data-today',
          jsx: 'minDays={2} maxDays={5} today',
        },
      }),
    );
    const day = (date) =>
      page.locator(`button[data-date="${date}"]`).filter({ visible: true }).first();
    await open.last().click();
    await expect(day('2027-03-10'), 'it opens where the range starts').toBeVisible();
    await expect(today).toBeDisabled();
    for (const [date, wanted] of [
      ['2027-03-09', 'true'],
      ['2027-03-10', 'true'],
      ['2027-03-11', null],
      ['2027-03-14', null],
      ['2027-03-15', 'true'],
    ])
      expect(await day(date).getAttribute('aria-disabled'), date).toBe(wanted);
    await day('2027-03-14').click();
    expect((await valuesOf(page, 'to'))[0]).toContain('2027-03-14T');
    expect(await valid(page)).toBe(true);
    await page.keyboard.press('Escape');
    await open.first().click();
    await expect(day('2027-03-29')).not.toHaveAttribute('aria-disabled');
    await day('2027-03-02').click();
    await expect
      .poll(() => page.locator('#to').evaluate((input) => input.validationMessage))
      .toBe('Choose 2 to 5 days');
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

    // A field without an end, or without any limit, has the times of one day.
    const panel = page.getByRole('dialog');
    for (const [step, min, max, count, first, last] of [
      [900, '', '', 96, '00:00', '23:45'],
      [1800, '', '', 48, '00:00', '23:30'],
      [3600, '08:00', '', 16, '08:00', '23:00'],
      [1800, '', '02:00', 5, '00:00', '02:00'],
      [3600, '22:00', '02:00', 5, '22:00', '02:00'],
    ]) {
      const [limits, props] = [`step="${step}" min="${min}" max="${max}"`, `step={${step}}`];
      await openForm(tools, {
        html: `<form><div data-fui="time-picker"><label for="at">At</label>
          <input data-fui="input" type="time" id="at" name="at" ${limits} /></div>${save}</form>`,
        jsx: `return <form><Forma.TimePicker id="at" name="at" label="At" ${props} ${min && `min="${min}"`}
          ${max && `max="${max}"`} />${saveIn}</form>;`,
      });
      await page.locator('[data-part="calendar-trigger"]').click();
      const times = await panel
        .locator('button[data-time]')
        .evaluateAll((cells) => cells.map(({ dataset }) => dataset.time));
      expect([times.length, times[0], times.at(-1)], limits).toEqual([count, first, last]);
      await page.keyboard.press('Escape');
    }
    await openForm(tools, {
      html: `<form><div data-fui="time-picker" data-hour-cycle="24"><label for="at">At</label>
        <input data-fui="input" type="time" id="at" name="at" min="08:00" value="09:30" /></div>${save}</form>`,
      jsx: `return <form><Forma.TimePicker id="at" name="at" label="At" min="08:00" hourCycle={24}
        defaultValue="09:30" />${saveIn}</form>;`,
    });
    await page.locator('[data-part="calendar-trigger"]').click();
    const hour = (name) =>
      panel.getByRole('group', { name: 'Hour' }).getByText(name, { exact: true });
    await expect(hour('07'), 'before the first one').toBeDisabled();
    await expect(hour('08')).toBeEnabled();
    await page.keyboard.press('Escape');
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

    await openForm(tools, {
      jsx: `return <form><Forma.Slider id="price" label="Price" defaultValue={[20, 60]}
        ref={(thumb) => { if (thumb) (window.thumbs ??= []).push(thumb.id); }} />${saveIn}</form>;`,
    });
    await expect(page.locator('[data-fui="slider"] input')).toHaveCount(2);
    const thumbs = await page.evaluate(() => [...new Set(window.thumbs)]);
    expect(thumbs, 'the ref is the thumb with the id').toEqual(['price']);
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

    // A stay of two to seven nights, beside one that is taken.
    const taken = { date: '2027-07-21', until: '2027-07-25', note: 'Taken', disabled: true };
    await openRange(
      tools,
      rangeScene('', {
        kind: 'calendar',
        from: '2027-07-05',
        to: '2027-07-08',
        more: {
          html: 'data-range="nights" data-min-days="2" data-max-days="7"',
          jsx: `nights minDays={2} maxDays={7} days={[${JSON.stringify(taken)}]}`,
        },
        inner: `<ul data-part="day-notes"><li data-date="${taken.date}" data-until="${taken.until}"
          data-disabled>Taken</li></ul>`,
      }),
    );
    const status = page.locator('[data-part="range-status"]');
    const rule = 'Choose 2 to 7 nights';
    const stay = () => valuesOf(page, 'from', 'to');
    const off = (date) => day(date).getAttribute('aria-disabled');
    const july = (date) => '2027-07-' + String(date).padStart(2, '0');
    await expect(day(july(30)), 'a new start is free').not.toHaveAttribute('aria-disabled');
    await day(july(12)).click();
    await expect(status).toHaveText(rule);
    for (const [date, wanted] of [
      [4, 'true'],
      [5, null],
      [10, null],
      [11, 'true'],
      [12, null],
      [13, 'true'],
      [14, null],
      [19, null],
      [20, 'true'],
    ])
      expect(await off(july(date)), 'day ' + date).toBe(wanted);
    await day(july(13)).click({ force: true });
    expect(await stay(), 'a day out of reach is not taken').toEqual([july(12), '']);
    await expect(day(july(13)), 'the keys reach it').toBeFocused();
    await expect(day(july(13)), 'and hear why').toHaveAccessibleName(new RegExp(rule + '$'));
    await day(july(8)).click();
    expect(await stay(), 'the end can be chosen first').toEqual([july(8), july(12)]);
    await expect(status).toContainText('4 nights');
    await day(july(16)).click();
    await day(july(16)).click();
    expect(await stay(), 'the same day again takes it back').toEqual(['', '']);

    // It may end on the first morning of the next one, and nothing goes on behind that.
    await day(july(18)).click();
    expect([await off(july(21)), await off(july(22))]).toEqual([null, 'true']);
    await day(july(18)).click();
    await day(july(19)).click();
    expect(await off(july(26)), 'behind the one that is taken').toBe('true');
    await day(july(21)).click();
    expect(await stay()).toEqual([july(19), july(21)]);
    expect(await valid(page)).toBe(true);

    // The fields take what is typed, and say what is wrong with it.
    const problem = () => page.locator('#to').evaluate((input) => input.validationMessage);
    for (const [from, to, message] of [
      [1, 16, rule],
      [1, 2, rule],
      [1, 8, ''],
      [18, 23, 'Taken'],
    ]) {
      await page.locator('#from').fill(july(from));
      await page.locator('#to').fill(july(to));
      await expect.poll(problem).toBe(message);
    }
    // From the end field only the ends that are allowed are on, and a day before the start is.
    await page.locator('#from').fill(july(5));
    await page.locator('#to').fill(july(9));
    await page.locator('#to').focus();
    expect([await off(july(3)), await off(july(6)), await off(july(13))]).toEqual([
      null,
      'true',
      'true',
    ]);
    await page.locator('#outside').focus();
    expect(await off(july(13)), 'and all are again after that').toBe(null);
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

    // One day that somebody chose and then left alone does not cost them the range they had.
    const [a, b] = ['2026-11-10', '2026-11-19'];
    await openForm(
      tools,
      {
        html: `<form>${rangeScene('', { from: a, to: b }).html}${save}</form>`,
        jsx: `const [days, setDays] = useState(['${a}', '${b}']);
          return <form><Forma.DatePicker id="from" label="from" value={days[0]}
            end={{ id: 'to', label: 'to', value: days[1] }}
            onValueChange={(...next) => { window.said.push(next); setDays(next); }} />${saveIn}</form>;`,
      },
      tools.mode === 'React'
        ? () => (window.said = [])
        : () => {
            window.said = [];
            const values = () => ['from', 'to'].map((id) => document.getElementById(id).value);
            addEventListener('change', () => window.said.push(values()));
            addEventListener('fui:open-change', ({ detail }) => {
              if (!detail.open) window.atClose = values();
            });
          },
    );
    const date = (value) => page.locator(`button[data-date="${value}"]`).first();
    const dates = () => valuesOf(page, 'from', 'to');
    const last = () => page.evaluate(() => window.said.at(-1));
    const panel = page.getByRole('dialog');
    const leave = {
      escape: () => page.keyboard.press('Escape'),
      outside: () => page.mouse.click(1200, 700),
      button: () => button.click(),
    };
    for (const [way, close] of Object.entries(leave)) {
      await button.click();
      await date('2026-11-24').click();
      expect(await dates(), 'the choice has begun').toEqual(['2026-11-24', '']);
      await close();
      await expect(panel).toBeHidden();
      await expect.poll(dates, 'left with ' + way).toEqual([a, b]);
      expect(await last(), 'and the page knows it').toEqual([a, b]);
      if (tools.mode === 'HTML')
        expect(await page.evaluate(() => window.atClose), 'before it hears of the panel').toEqual([
          a,
          b,
        ]);
    }
    // What was typed is meant.
    await button.click();
    await page.locator('#to').fill('');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    // React hears it at once, and draws it a moment later.
    await expect.poll(dates).toEqual([a, '']);
    await button.click();
    await date('2026-11-12').click();
    await expect(panel).toBeHidden();
    await expect.poll(dates).toEqual([a, '2026-11-12']);

    // Presets that count from a Wednesday, and each end for itself.
    await page.clock.setFixedTime('2026-08-19T12:00:00');
    const words = [
      ['today', '2026-08-19', '2026-08-19'],
      ['today today+7', '2026-08-19', '2026-08-26'],
      ['2026-01-01 today', '2026-01-01', '2026-08-19'],
      ['last-7 next-7', '2026-08-13', '2026-08-25'],
      ['next-7', '2026-08-19', '2026-08-25'],
      ['this-week', '2026-08-17', '2026-08-23'],
      ['last-week', '2026-08-10', '2026-08-16'],
      ['next-week', '2026-08-24', '2026-08-30'],
      ['next-month', '2026-09-01', '2026-09-30'],
      ['this-quarter', '2026-07-01', '2026-09-30'],
      ['last-quarter', '2026-04-01', '2026-06-30'],
      ['next-quarter', '2026-10-01', '2026-12-31'],
      ['last-year', '2025-01-01', '2025-12-31'],
      ['next-year', '2027-01-01', '2027-12-31'],
      ['year-to-date', '2026-01-01', '2026-08-19'],
      ['last-3-months', '2026-05-20', '2026-08-19'],
    ];
    const pairs = (all) => all.map(([name]) => [name, ...name.split(' ')]);
    const presets = (all, more = { html: '', jsx: '' }) => ({
      more: {
        html: more.html,
        jsx:
          more.jsx +
          ` presets={${JSON.stringify(pairs(all).map(([label, value, end]) => ({ label, value, end })))}}`,
      },
      inner: `<div data-part="presets" role="group" aria-label="Presets">${pairs(all)
        .map(
          ([label, value, end]) =>
            `<button type="button" data-preset="${value}" ${end ? `data-end="${end}"` : ''}>${label}</button>`,
        )
        .join('')}</div>`,
    });
    const press = async (name) => {
      await page.getByRole('button', { name, exact: true }).click();
      return dates();
    };
    await openRange(tools, rangeScene('', presets(words)));
    for (const [name, from, to] of words) {
      expect(await press(name), name).toEqual([from, to]);
      await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    // The page is in English, where a week begins on Sunday unless it says which one.
    await openRange(
      tools,
      rangeScene(
        '',
        presets([['this-week']], { html: 'data-week-start="auto"', jsx: 'weekStartsOn="auto"' }),
      ),
    );
    expect(await press('this-week')).toEqual(['2026-08-16', '2026-08-22']);
    // Three months before the last of May is the last of February.
    await page.clock.setFixedTime('2026-05-31T12:00:00');
    const short = [['last-3-months'], ['last-week'], ['last-year']];
    const most = { html: 'data-max-days="92"', jsx: 'maxDays={92}' };
    await openRange(tools, rangeScene('', presets(short, most)));
    expect(await press('last-3-months')).toEqual(['2026-03-01', '2026-05-31']);
    expect(await press('last-week')).toEqual(['2026-05-18', '2026-05-24']);
    await expect(
      page.getByRole('button', { name: 'last-year', exact: true }),
      'longer than a range may be',
    ).toBeDisabled();

    // The rule in words. From the 1st to the 10th are ten days and nine nights.
    const rules = [
      ['a', 'data-min-days="14"', 'minDays={14}', 'Choose at least 14 days'],
      ['b', 'data-max-days="9"', 'maxDays={9}', 'Choose up to 9 days'],
      ['c', 'data-min-days="7" data-max-days="7"', 'minDays={7} maxDays={7}', 'Choose 7 days'],
      ['d', 'data-min-days="10" data-max-days="10"', 'minDays={10} maxDays={10}', ''],
      [
        'e',
        'data-range="nights" data-min-days="10"',
        'nights minDays={10}',
        'Choose at least 10 nights',
      ],
      ['f', 'data-range="nights" data-max-days="9"', 'nights maxDays={9}', ''],
    ];
    const [from, to] = ['2027-03-01', '2027-03-10'];
    await openRange(
      tools,
      ...rules.map(([id, html, jsx]) => rangeScene(id, { from, to, more: { html, jsx } })),
    );
    for (const [id, , , message] of rules)
      await expect
        .poll(() => page.locator('#' + id + 'to').evaluate((input) => input.validationMessage))
        .toBe(message);
  },

  async editor(tools) {
    await editorInField(tools);
    await editorKeeps(tools);
  },
};

/** The text box has the label, the hint and the rules of the field, as an input would. */
async function editorInField(tools) {
  const { page, expect } = tools;
  const { save: send, errors } = await openForm(
    tools,
    {
      html: `<form><div data-fui="field">
        <label for="notice">Notice <span data-part="required" aria-hidden="true">*</span></label>
        ${editor(['bold'], 'id="notice" name="notice" required data-error-required="Write the notice." aria-describedby="hint"')}
        <small data-part="hint" id="hint">Shown at the harbor.</small></div>
        <fieldset id="more">${editor(['bold'], 'name="detail"', { saved: '<p>As it was</p>', name: 'Detail' })}</fieldset>
        ${save}<button type="reset">Reset</button></form>`,
      jsx: `const [off, setOff] = useState(false);
        const [error, setError] = useState('');
        Object.assign(window, { setOff, setError });
        return <form><FormField label="Notice" hint="Shown at the harbor." required error={error}
          messages={{ required: 'Write the notice.' }}><Forma.Editor name="notice" tools={['bold']} /></FormField>
        <fieldset id="more"><Forma.Editor label="Detail" name="detail" tools={['bold']} disabled={off}
          defaultHTML="<p>As it was</p>" /></fieldset>
        ${saveIn}<Button type="reset">Reset</Button></form>;`,
    },
    count,
  );
  const text = page.getByRole('textbox', { name: /^Notice/ });
  const detail = page.getByRole('textbox', { name: 'Detail' });
  const sends = () => page.evaluate(() => window.sends);
  await expect(text).toHaveClass(/ProseMirror/);
  await expect(detail).toHaveText('As it was');
  await expect(text).toHaveAccessibleDescription('Shown at the harbor.');
  await expect(text).toHaveAttribute('aria-required', 'true');
  await page.locator('label').first().click();
  await expect(text, 'the label leads to the text').toBeFocused();

  await detail.focus();
  await send.click();
  await expect(errors).toHaveText(['Write the notice.']);
  await expect(text).toBeFocused();
  await expect(text).toHaveAttribute('aria-invalid', 'true');
  await expect(text).toHaveAccessibleDescription(/Shown at the harbor\. .*Write the notice\./);
  expect(await sends()).toBe(0);

  await page.keyboard.type('Late ferry');
  await expect(errors).toHaveCount(0);
  await expect(text).not.toHaveAttribute('aria-invalid', 'true');
  await send.click();
  expect(await sends()).toBe(1);
  expect(await sent(page)).toEqual(['notice=<p>Late ferry</p>', 'detail=<p>As it was</p>']);

  // A paragraph without a word is no answer.
  await text.press('ControlOrMeta+a');
  await text.press('Backspace');
  await expect(page.locator('[name="notice"]')).toHaveValue('<p></p>');
  await send.click();
  await expect(errors).toHaveText(['Write the notice.']);
  expect(await sends()).toBe(1);

  await detail.press('ControlOrMeta+a');
  await page.keyboard.type('Something else');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(detail).toHaveText('As it was');
  await expect(text).toHaveText('');
  await expect(errors, 'a reset is not a mistake').toHaveCount(0);

  const bold = page.locator('#more [data-format="bold"]');
  for (const switchOff of ['#more', '#more textarea']) {
    const off = (value) =>
      page.locator(switchOff).evaluate((element, disabled) => {
        if (window.setOff && element.localName === 'textarea') window.setOff(disabled);
        else element.disabled = disabled;
      }, value);
    await off(true);
    await expect(detail).toHaveAttribute('contenteditable', 'false');
    await expect(detail).toHaveAttribute('aria-disabled', 'true');
    await expect(bold).toBeDisabled();
    expect(await sent(page)).toEqual(['notice=<p></p>']);
    await off(false);
    await expect(detail).toHaveAttribute('contenteditable', 'true');
    await expect(detail).not.toHaveAttribute('aria-disabled');
    await expect(bold).toBeEnabled();
  }
  await page
    .locator('#more [data-fui="editor"]')
    .evaluate((element) => element.setAttribute('data-readonly', ''));
  await expect(detail).toHaveAttribute('contenteditable', 'false');
  await expect(detail, 'to be read is not switched off').not.toHaveAttribute('aria-disabled');

  // The answer of a server is on the control, and people hear it in the text.
  await page.locator('#notice, [name="notice"]').evaluate((control) => {
    if (window.setError) window.setError('Say when.');
    else control.setAttribute('aria-invalid', 'true');
  });
  await expect(text).toHaveAttribute('aria-invalid', 'true');
  if (tools.mode === 'React') await expect(text).toHaveAccessibleDescription(/Say when\./);
  expect(await sent(page)).toEqual(['notice=<p></p>', 'detail=<p>As it was</p>']);
}

/** What was saved comes back, and only a tool of the toolbar adds more of it. */
async function editorKeeps(tools) {
  const { page, expect } = tools;
  const saved =
    '<h2 style="text-align: right;">A</h2><p><del>one</del> <strike>two</strike> <s>three</s> <u>four</u> <mark>five</mark></p>' +
    '<p style="text-align: center;">middle</p>';
  const more = ['strike', 'underline', 'highlight', 'align-start', 'align-center', 'align-end'];
  await openForm(tools, {
    html: `<form>${editor(['bold'], 'name="few"', { saved, name: 'Few' })}
      ${editor(more, 'name="all"', { name: 'All', root: 'data-markdown dir="rtl"' })}${save}</form>`,
    jsx: `return <form><Forma.Editor label="Few" name="few" tools={['bold']} defaultHTML={${JSON.stringify(saved)}} />
      <Forma.Editor label="All" name="all" tools={${JSON.stringify(more)}} markdown dir="rtl" />${saveIn}</form>;`,
  });
  const few = page.getByRole('textbox', { name: 'Few' });
  const all = page.getByRole('textbox', { name: 'All' });
  const value = (name) => page.locator(`[name="${name}"]`);
  await expect(few).toHaveClass(/ProseMirror/);
  await few.press('ControlOrMeta+a');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('!');
  const kept = saved.replace(/(?<=<\/?)(del|strike)(?=>)/g, 's');
  await expect(value('few')).toHaveValue(kept.replace('middle', 'middle!'));
  await few.press('ControlOrMeta+a');
  for (const key of ['u', 'Shift+x', 'Shift+h']) await page.keyboard.press('ControlOrMeta+' + key);
  await expect(value('few'), 'no key without its tool').toHaveValue(
    kept.replace('middle', 'middle!'),
  );

  const paste = (box) =>
    box.evaluate((node) => {
      const clipboardData = new DataTransfer();
      const html = '<p>a</p><p style="text-align: center"><u>b</u><b>c</b></p>';
      clipboardData.setData('text/html', html);
      node.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
      );
    });
  await paste(few);
  await expect(value('few')).toHaveValue('<p>a</p><p>b<strong>c</strong></p>');
  await all.focus();
  await paste(all);
  await expect(value('all')).toHaveValue(
    '<p>a</p><p style="text-align: center;"><u>b</u><strong>c</strong></p>',
  );

  await all.press('ControlOrMeta+a');
  await page.keyboard.type('word');
  const tool = (name) => page.locator(`[data-format="${name}"]`);
  for (const [name, key, tag] of [
    ['underline', 'u', 'u'],
    ['strike', 'Shift+x', 's'],
    ['highlight', 'Shift+h', 'mark'],
  ]) {
    await all.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+' + key);
    await expect(all.locator(tag)).toHaveText('word');
    await expect(tool(name)).toHaveAttribute('aria-pressed', 'true');
    await tool(name).click();
    await expect(all.locator(tag)).toHaveCount(0);
  }

  // The start is on the right here. Nothing is written for it, because text is there anyway.
  await tool('align-end').click();
  await expect(tool('align-end')).toHaveAttribute('aria-pressed', 'true');
  await expect(all.locator('p')).toHaveCSS('text-align', 'end');
  await tool('align-start').click();
  await expect(value('all')).toHaveValue('<p>word</p>');
  await expect(tool('align-start')).toHaveAttribute('aria-pressed', 'true');
  await tool('align-center').click();
  await all.press('ControlOrMeta+a');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.type('an ~~old~~ time');
  await expect(value('all')).toHaveValue(
    '<p style="text-align: center;">word</p><p style="text-align: center;">an <s>old</s> time</p>',
  );
}
