import { build } from 'esbuild';
import { patience } from '../patience.mjs';
import { mount } from './pickers.mjs';

/*
  Dates with the year first (`data-format="iso"`) and dates in words (`data-typed`): a text field in
  front of the native one. A person writes in the text, and a form, a script and React go on with
  the native field, so each step looks at both.
*/

const names = {
  'date-picker': ['date', 'DatePicker'],
  'datetime-picker': ['datetime-local', 'DatetimePicker'],
  'time-picker': ['time', 'TimePicker'],
};
/** The same picker as markup and as JSX, in a form. `ends` are [label, name, value]. */
function scene(kind, { root = '', props = root, field = '', more = field, ends, inner = {} }) {
  const [type, name] = names[kind];
  const [[label, id, value = ''], end] = ends;
  const one = ([label, id, value = '']) => `<div>
    <label for="${id}">${label}</label>
    <input data-fui="input" type="${type}" id="${id}" name="${id}" value="${value}" ${field} />
  </div>`;
  const buttons = '<button data-fui="button">Save</button><button type="reset">Undo</button>';
  return [
    `<form><div data-fui="${kind}" ${root}>
      <div data-part="fields">${ends.map(one).join('')}</div>${inner.html ?? ''}
    </div>${buttons}</form>`,
    `<form><Forma.${name} label="${label}" id="${id}" name="${id}" defaultValue="${value}"
      ${props} ${more} ${inner.jsx ?? ''}
      ${end ? `end={{ label: '${end[0]}', name: '${end[1]}', id: '${end[1]}', defaultValue: '${end[2] ?? ''}' }}` : ''}
    />${buttons}</form>`,
  ];
}

/** What the form would send. */
const sent = (page) =>
  page.evaluate(() => Object.fromEntries(new FormData(document.querySelector('form'))));
const box = (page, name) => page.getByRole('textbox', { name, exact: true });
const native = (page, id) => page.locator('#' + id);
const error = (page) => page.locator('[data-part="error"]');
/** Selects what is there and writes over it, key by key. */
async function write(field, text) {
  await field.click();
  await field.press('ControlOrMeta+a');
  await field.pressSequentially(text);
}
/** A paste as the page hears of it. The clipboard itself belongs to all checks at once. */
const paste = (field, text) =>
  field.evaluate((node, value) => {
    node.focus();
    node.value = value;
    node.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }));
  }, text);

async function readsDates(tools) {
  const { page, mode, expect } = tools;
  const [html, jsx] = scene('date-picker', {
    root: 'data-format="iso"',
    props: 'format="iso"',
    field: 'min="2026-02-01" max="2027-12-31" required',
    more: 'min="2026-02-01" max="2027-12-31" required',
    ends: [['Release day', 'release', '2026-08-30']],
  });
  await mount(tools, html, jsx);
  const text = box(page, 'Release day');
  await expect(text).toHaveValue('2026-08-30');
  await expect(text).toHaveAttribute('aria-required', 'true');
  expect(await sent(page)).toEqual({ release: '2026-08-30' });

  // The label, a script and the Tab key all come to the text.
  await page.getByText('Release day', { exact: true }).click();
  await expect(text).toBeFocused();
  await text.blur();
  await native(page, 'release').evaluate((node) => node.focus());
  await expect(text).toBeFocused();
  await text.press('Tab');
  await expect(page.locator('[data-part="calendar-trigger"]')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(text).toBeFocused();

  // The figures are enough, and the native field hears of them as it always has.
  await native(page, 'release').evaluate((node) => {
    window.heard = [];
    for (const type of ['input', 'change'])
      node.form.addEventListener(type, ({ target }) =>
        window.heard.push(type + ' ' + target.id + ' ' + target.value),
      );
  });
  await write(text, '20270102');
  await expect(text).toHaveValue('2027-01-02');
  expect(await sent(page)).toEqual({ release: '2027-01-02' });
  await text.press('Tab');
  const heard = await page.evaluate(() => window.heard);
  expect(heard.at(-1)).toBe('change release 2027-01-02');
  expect(heard.filter((it) => it.startsWith('change'))).toHaveLength(1);
  expect(heard.every((it) => it.split(' ')[1] === 'release')).toBe(true);

  for (const [pasted, day] of [
    ['2026-08-30T17:15', '2026-08-30'],
    ['2026/8/3', '2026-08-03'],
    [' 20261224 ', '2026-12-24'],
  ]) {
    await paste(text, pasted);
    await expect(text).toHaveValue(day);
    expect(await sent(page)).toEqual({ release: day });
  }

  // A day that is not there stays as it was typed, with the reason, and is not sent.
  await write(text, '2027-02-30');
  await expect(error(page)).toBeHidden();
  await text.press('Tab');
  await expect(text).toHaveValue('2027-02-30');
  await expect(error(page)).toHaveText('February 2027 has 28 days.');
  await expect(text).toHaveAttribute('aria-invalid', 'true');
  await expect(text).toHaveAccessibleDescription(/February 2027/);
  await page
    .locator('[data-fui="date-picker"]')
    .evaluate((node) => node.dispatchEvent(new Event('fui:refresh')));
  await expect(text).toHaveAccessibleDescription(/February 2027/);
  await expect(text).toHaveValue('2027-02-30');
  await expect(native(page, 'release')).toHaveValue('');
  await page.evaluate(() => {
    document.querySelector('form').onsubmit = (event) => {
      event.preventDefault();
      window.submitted = true;
    };
  });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(text).toBeFocused();
  expect(await page.evaluate(() => window.submitted)).toBeUndefined();
  await write(text, '30/08/2026');
  await expect(error(page)).toHaveText(/^Write a date such as \d{4}-\d\d-\d\d\.$/);
  await write(text, '2027-02-28');
  await expect(error(page)).toBeHidden();
  await expect(text).not.toHaveAttribute('aria-invalid', 'true');

  // Out of range says so with the date as it is written here.
  await write(text, '2028-01-01');
  await text.press('Tab');
  await expect(error(page)).toContainText('2027-12-31');
  await write(text, '');
  await text.press('Backspace');
  await text.press('Tab');
  await expect(error(page)).toBeVisible();
  await expect(error(page)).not.toContainText('Write a date such');

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(text).toHaveValue('2026-08-30');
  await expect(error(page)).toBeHidden();

  // The arrows turn the part that the caret is in, within the limits.
  await text.evaluate((node) => node.setSelectionRange(6, 6));
  await text.focus();
  await text.press('ArrowUp');
  await expect(text).toHaveValue('2026-09-30');
  await text.press('ArrowRight');
  await text.press('ArrowRight');
  await text.press('ArrowDown');
  await expect(text).toHaveValue('2026-09-29');

  // The calendar opens from the text and writes into it.
  await text.press('Alt+ArrowDown');
  const panel = page.locator('[data-part="date-surface"]');
  await expect(panel).toBeVisible();
  await panel.locator('[data-date="2026-09-15"]').click();
  await expect(panel).toBeHidden();
  await expect(text).toHaveValue('2026-09-15');
  expect(await sent(page)).toEqual({ release: '2026-09-15' });

  // What a script writes is there at once, also after a wrong text.
  await write(text, '2026-9');
  await text.press('Tab');
  await native(page, 'release').evaluate((node) => (node.value = '2027-03-04'));
  await expect(text).toHaveValue('2027-03-04');
  await expect(error(page)).toBeHidden();
  // The button that empties the field also takes a text that is no date.
  await native(page, 'release').evaluate((node) => (node.required = false));
  await write(text, 'soon');
  await text.press('F4');
  await panel.locator('[data-part="clear"]').click();
  await expect(text).toHaveValue('');
  await expect(error(page)).toBeHidden();
  await native(page, 'release').evaluate((node) => (node.disabled = true));
  await expect(text).toBeDisabled();
  if (mode === 'HTML') {
    await page.evaluate(() => window.unmount());
    await expect(page.locator('input')).toHaveCount(1);
    await expect(native(page, 'release')).toBeVisible();
  }
}

/** Values and keys at the edges: marks that cannot be seen, days out of reach, and a script. */
async function meetsLimits(tools) {
  const { page, expect } = tools;
  const [html, jsx] = scene('date-picker', {
    root: 'data-format="iso"',
    props: 'format="iso"',
    field: 'min="2040-02-01"',
    ends: [['Release day', 'release']],
  });
  await mount(tools, html, jsx);
  const text = box(page, 'Release day');
  await text.press('ArrowUp');
  await expect(text, 'today is too early').toHaveValue('2040-02-01');
  // Windows and Excel copy a mark for the direction with a date.
  await paste(text, '\u200e2041-03-04');
  await expect(text).toHaveValue('2041-03-04');
  await write(text, 'soon');
  await text.press('Tab');
  await expect(error(page)).toBeVisible();
  await native(page, 'release').evaluate((input) => (input.value = ''));
  await expect(text, 'a script empties the field').toHaveValue('');
  await expect(error(page)).toBeHidden();
}

/** A year that is being typed starts as 0002, two thousand years before the other end. */
async function staysFast(tools) {
  const { page, expect } = tools;
  if (tools.mode === 'React') return;
  const [html] = scene('date-picker', {
    ends: [
      ['From', 'from'],
      ['To', 'to', '2026-12-19'],
    ],
    inner: {
      html: `<ul data-part="day-notes"><li data-date="2026-12-10" data-until="2026-12-12" data-disabled>Closed</li>
        <li data-weekday="0" data-disabled>Sundays</li></ul>`,
    },
  });
  await mount(tools, html);
  await page.locator('#to').evaluate((input) => (input.readOnly = true));
  const time = await page.locator('#from').evaluate((input) => {
    const start = performance.now();
    input.value = '0002-12-13';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return performance.now() - start;
  });
  // It was twenty seconds, and is a few milliseconds.
  expect(time).toBeLessThan(2000);
  await page.locator('#to').evaluate((input) => (input.readOnly = false));
  const fault = (day) =>
    page.locator('#from').evaluate((input, day) => {
      input.value = day;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return document.querySelector('#to').validationMessage;
    }, day);
  expect(await fault('2026-12-14'), 'a free week').toBe('');
  expect(await fault('2026-12-11'), 'inside of a closed time').toBe('Closed');
  expect(await fault('2026-12-01'), 'the first one in the way').toBe('Sundays');
}

async function readsWords(tools) {
  const { page, expect } = tools;
  const [html, jsx] = scene('date-picker', {
    root: 'data-typed data-label="Period"',
    props: 'typed typedLabel="Period"',
    ends: [
      ['From', 'from', '2026-06-03'],
      ['To', 'to', '2026-07-10'],
    ],
    inner: {
      html: `<div data-part="presets" role="group" aria-label="Presets">
        <button type="button" data-preset="2026-04-01" data-end="2026-06-30">Spring</button>
      </div>`,
      jsx: `presets={[{ label: 'Spring', value: '2026-04-01', end: '2026-06-30' }]}`,
    },
  });
  await mount(tools, html, jsx);
  // The Enter key sends a form.
  await page.locator('form').evaluate((form) => {
    form.onsubmit = (event) => event.preventDefault();
  });
  const text = box(page, 'Period');
  await expect(text).toHaveValue('3 Jun – 10 Jul 2026');
  await expect(page.getByRole('textbox')).toHaveCount(1);
  for (const [typed, tidy, from, to] of [
    ['5 jan 2027 - 10 feb', '5 Jan – 10 Feb 2027', '2027-01-05', '2027-02-10'],
    ['3 to 10 June 2026', '3 – 10 Jun 2026', '2026-06-03', '2026-06-10'],
    ['2026-03-01 2026-03-04', '1 – 4 Mar 2026', '2026-03-01', '2026-03-04'],
    ['spring', '1 Apr – 30 Jun 2026', '2026-04-01', '2026-06-30'],
    ['4 May 2026', '4 May 2026', '2026-05-04', '2026-05-04'],
  ]) {
    await write(text, typed);
    await text.press('Tab');
    await expect(text).toHaveValue(tidy);
    expect(await sent(page)).toEqual({ from, to });
  }
  const today = new Date();
  const day = (back) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    return date.toLocaleDateString('sv');
  };
  for (const [typed, from, to] of [
    ['yesterday', day(1), day(1)],
    ['last 7 days', day(6), day(0)],
  ]) {
    await write(text, typed);
    await text.press('Enter');
    expect(await sent(page)).toEqual({ from, to });
  }

  await write(text, 'the week of the regatta');
  await text.press('Tab');
  await expect(error(page)).toContainText('No date found in “the week of the regatta”');
  await expect(text).toHaveValue('the week of the regatta');
  await write(text, 'last 0 days');
  await text.press('Tab');
  await expect(error(page), 'no days are no range').toContainText('No date found');
  await write(text, 'the week of the regatta');
  await text.press('Tab');
  await expect(text).toHaveAttribute('aria-invalid', 'true');
  expect(await sent(page)).toEqual({ from: '', to: '' });

  // Presets and the calendar write into the same text.
  await page.getByRole('button', { name: 'Spring' }).click();
  await expect(text).toHaveValue('1 Apr – 30 Jun 2026');
  await expect(error(page)).toBeHidden();
  await page.locator('[data-part="calendar-trigger"]').click();
  const panel = page.locator('[data-part="date-surface"]');
  await panel.locator('[data-date="2026-04-07"]').click();
  await panel.locator('[data-date="2026-04-09"]').click();
  await expect(text).toHaveValue('7 – 9 Apr 2026');
  expect(await sent(page)).toEqual({ from: '2026-04-07', to: '2026-04-09' });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(text).toHaveValue('3 Jun – 10 Jul 2026');

  // In Hong Kong the month goes first in words, and the day in figures.
  await page.evaluate(() => (document.documentElement.lang = 'zh-HK'));
  await mount(tools, html, jsx);
  await write(text, '3/6/2026 - 10/7/2026');
  await text.press('Tab');
  expect(await sent(page)).toEqual({ from: '2026-06-03', to: '2026-07-10' });
  await page.evaluate(() => (document.documentElement.lang = 'en-GB'));
}

/** A text for each end. The calendar fills both, and an end before the start is a mistake. */
async function keepsOrder(tools) {
  const { page, expect } = tools;
  const [html, jsx] = scene('date-picker', {
    root: 'data-format="iso"',
    props: 'format="iso"',
    ends: [
      ['From', 'from', '2026-06-03'],
      ['To', 'to', '2026-06-10'],
    ],
  });
  await mount(tools, html, jsx);
  const [from, to] = [box(page, 'From'), box(page, 'To')];
  await write(to, '2026-05-01');
  await to.press('Tab');
  await expect(to).toHaveAttribute('aria-invalid', 'true');
  await expect(to).toHaveAccessibleDescription(/\S/);
  await expect(from).not.toHaveAttribute('aria-invalid', 'true');
  await write(to, '2026-06-12');
  await expect(error(page)).toBeHidden();
  await from.press('Alt+ArrowDown');
  const panel = page.locator('[data-part="date-surface"]');
  await panel.locator('[data-date="2026-06-16"]').click();
  await panel.locator('[data-date="2026-06-18"]').click();
  await expect(panel).toBeHidden();
  await expect(from).toHaveValue('2026-06-16');
  await expect(to).toHaveValue('2026-06-18');
  expect(await sent(page)).toEqual({ from: '2026-06-16', to: '2026-06-18' });
}

/** One word around all of them. The closest one counts. */
async function countsForAll(tools) {
  const { page, expect } = tools;
  const one = (kind, id, root = '') => `<div data-fui="${kind}" ${root}>
    <div data-part="fields"><div><label for="${id}">${id}</label>
      <input data-fui="input" type="date" id="${id}" value="2026-08-30" />
    </div></div>${kind === 'calendar' ? '<div data-part="month"></div>' : ''}</div>`;
  await mount(
    tools,
    `<main data-format="iso">${one('date-picker', 'Picker')}${one('calendar', 'Month')}
      ${one('date-picker', 'Own', 'data-format="system"')}</main>`,
    `<main><Forma.Words dateFormat="iso">
      <Forma.DatePicker id="Picker" label="Picker" defaultValue="2026-08-30" />
      <Forma.Calendar id="Month" label="Month" defaultValue="2026-08-30" />
      <Forma.DatePicker id="Own" label="Own" format="system" defaultValue="2026-08-30" />
    </Forma.Words></main>`,
  );
  await expect(box(page, 'Picker')).toHaveValue('2026-08-30');
  const month = box(page, 'Month');
  await expect(month).toHaveValue('2026-08-30');
  await expect(page.locator('[data-part="date-text"]')).toHaveCount(2);
  await page.locator('[data-fui="calendar"] [data-date="2026-08-12"]').click();
  await expect(month).toHaveValue('2026-08-12');
  await write(month, '20270305');
  await month.press('Tab');
  await expect(page.locator('[data-date="2027-03-05"]')).toHaveAttribute('aria-pressed', 'true');
}

/** A finger on the text brings the keyboard, and one on the button the calendar. */
async function underFinger({ page, mode, expect, assert }) {
  const phone = await page
    .context()
    .browser()
    .newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    phone.setDefaultTimeout(patience);
    await phone.goto(page.url());
    const [html, jsx] = scene('date-picker', {
      root: 'data-format="iso"',
      props: 'format="iso"',
      ends: [['Press day', 'press', '2026-08-30']],
    });
    await mount({ page: phone, mode }, html, jsx);
    const text = box(phone, 'Press day');
    const button = phone.locator('[data-part="calendar-trigger"]');
    await expect(button).toBeVisible();
    for (const part of [text, button]) {
      const { width, height } = await part.boundingBox();
      assert.ok(width >= 40 && height >= 40, 'Too small for a finger');
    }
    await text.tap();
    await expect(text).toBeFocused();
    await expect(text).toHaveAttribute('inputmode', 'numeric');
    const panel = phone.locator('[data-part="date-surface"]');
    await expect(panel).toBeHidden();
    await button.tap();
    await expect(panel).toBeVisible();
    await panel.locator('[data-date="2026-08-12"]').tap();
    await expect(text).toHaveValue('2026-08-12');
  } finally {
    await phone.close();
  }
}

const otherKinds = (kind, cases) => async (tools) => {
  const { page, expect } = tools;
  for (const { id, value, step, shown, typed, arrow } of cases) {
    const field = step ? `step="${step}"` : '';
    const [html, jsx] = scene(kind, {
      root: 'data-format="iso"',
      props: 'format="iso"',
      field,
      ends: [['Ferry leaves', id, value]],
    });
    await mount(tools, html, jsx);
    const text = box(page, 'Ferry leaves');
    await expect(text).toHaveValue(shown);
    for (const [keys, tidy, sends] of typed) {
      await write(text, keys);
      await text.press('Tab');
      await expect(text).toHaveValue(tidy);
      expect(await sent(page)).toEqual({ [id]: sends });
    }
    await text.focus();
    await text.evaluate((node) => node.setSelectionRange(node.value.length, node.value.length));
    await text.press('ArrowUp');
    await expect(text).toHaveValue(arrow);
    await write(text, 'noon');
    await text.press('Tab');
    await expect(error(page)).toHaveText(/^Write a (date and a )?time such as .*17:15\.$/);
    await text.press('F4');
    // Twenty-four hours, whatever the language does.
    const panel = page.locator('[data-part="date-surface"]');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('button', { name: /^(AM|PM)$/ })).toHaveCount(0);
  }
};

/** React on a server: the text is there without a script, and the browser finds nothing to change. */
async function fromServer({ page, expect }) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import { renderToString } from 'react-dom/server.browser';
        import { hydrateRoot } from 'react-dom/client';
        import { useState } from 'react';
        import { DatePicker, DatetimePicker, TimePicker, Words } from 'formafui/react';
        function Scene() {
          const [day, setDay] = useState('2026-08-30');
          const [from, setFrom] = useState('2026-06-03');
          const [to, setTo] = useState('2026-07-10');
          return <Words lang="en-GB" dateFormat="iso">
            <DatePicker label="Day" value={day} onChange={(event) => setDay(event.target.value)} />
            <button type="button" onClick={() => setDay('2027-01-01')}>New year</button>
            <output>{day}</output>
            <DatetimePicker label="Leaves" defaultValue="2026-08-30T17:15" />
            <TimePicker label="Opens" readOnly value="09:30" />
            <DatePicker label="Own" format="system" defaultValue="2026-08-30" />
            <DatePicker typed format="system" typedLabel="Period" label="From" value={from}
              onChange={(event) => setFrom(event.target.value)}
              end={{ label: 'To', value: to, onChange: (event) => setTo(event.target.value) }} />
            <p>{from} {to}</p>
          </Words>;
        }
        window.unmount?.();
        const host = document.createElement('div');
        host.innerHTML = renderToString(<Scene />);
        document.body.replaceChildren(host);
        window.start = () => {
          window.said = [];
          const { error } = console;
          console.error = (...words) => window.said.push(words.join(' '));
          const root = hydrateRoot(host, <Scene />, {
            onRecoverableError: (fault) => window.said.push(String(fault)),
          });
          window.unmount = () => { root.unmount(); console.error = error; };
        };`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  const values = () =>
    page
      .locator('[data-part="date-text"]')
      .evaluateAll((all) => all.map((node) => node.checkVisibility() && node.value));
  const written = ['2026-08-30', '2026-08-30 17:15', '09:30', '3 Jun – 10 Jul 2026'];
  expect(await values()).toEqual(written);
  // What somebody types before the script is there counts.
  await box(page, 'Leaves').fill('2026-09-01 08:00');
  await page.evaluate(() => window.start());
  await expect(page.locator('[data-part="calendar-trigger"]')).toHaveCount(5);
  expect(await values()).toEqual(written.with(1, '2026-09-01 08:00'));
  await expect(page.locator('input[type="datetime-local"]')).toHaveValue('2026-09-01T08:00');
  expect(await page.evaluate(() => window.said)).toEqual([]);

  const day = box(page, 'Day');
  await write(day, '2026-12-24');
  await expect(page.locator('output')).toHaveText('2026-12-24');
  await write(day, '2026-12-32');
  await day.press('Tab');
  await expect(day).toHaveValue('2026-12-32');
  await expect(page.locator('output')).toBeEmpty();
  await page.getByRole('button', { name: 'New year' }).click();
  await expect(day).toHaveValue('2027-01-01');
  await expect(error(page)).toBeHidden();
  await expect(box(page, 'Opens')).toHaveAttribute('readonly');
  await write(box(page, 'Period'), '1 - 4 aug 2026');
  await box(page, 'Period').press('Tab');
  await expect(box(page, 'Period')).toHaveValue('1 – 4 Aug 2026');
  await expect(page.locator('p')).toHaveText('2026-08-01 2026-08-04');
  expect(await page.evaluate(() => window.said)).toEqual([]);
}

const inBritish = (run) => async (tools) => {
  await tools.page.evaluate(() => (document.documentElement.lang = 'en-GB'));
  await run(tools);
};

export default {
  'date-picker': inBritish(async (tools) => {
    await readsDates(tools);
    await meetsLimits(tools);
    await staysFast(tools);
    await readsWords(tools);
    await keepsOrder(tools);
    await countsForAll(tools);
    await underFinger(tools);
    if (tools.mode === 'React') await fromServer(tools);
  }),
  'datetime-picker': otherKinds('datetime-picker', [
    {
      id: 'leaves',
      value: '2026-08-30T17:15',
      shown: '2026-08-30 17:15',
      typed: [
        ['202609010930', '2026-09-01 09:30', '2026-09-01T09:30'],
        ['2026-09-02T8:05', '2026-09-02 08:05', '2026-09-02T08:05'],
      ],
      arrow: '2026-09-02 08:06',
    },
  ]),
  'time-picker': otherKinds('time-picker', [
    {
      id: 'leaves',
      value: '17:15',
      shown: '17:15',
      typed: [
        ['0930', '09:30', '09:30'],
        ['7', '07:00', '07:00'],
      ],
      arrow: '07:01',
    },
    {
      id: 'exact',
      value: '09:00:15',
      step: 1,
      shown: '09:00:15',
      typed: [['101112', '10:11:12', '10:11:12']],
      arrow: '10:11:13',
    },
  ]),
};
