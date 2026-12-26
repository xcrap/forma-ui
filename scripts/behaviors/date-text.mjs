import { build } from 'esbuild';
import { patience } from '../patience.mjs';
import { mount } from './pickers.mjs';
import { silent } from './standards.mjs';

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
export function scene(
  kind,
  { root = '', props = root, field = '', more = field, ends, inner = {} },
) {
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
export const sent = (page) =>
  page.evaluate(() => Object.fromEntries(new FormData(document.querySelector('form'))));
export const box = (page, name) => page.getByRole('textbox', { name, exact: true });
export const native = (page, id) => page.locator('#' + id);
const error = (page) => page.locator('[data-part="error"]');
/** Selects what is there and writes over it, key by key. */
export async function write(field, text) {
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

  // The same when a script resets the form while somebody is still typing.
  await write(text, '2026-13');
  await page.locator('form').evaluate((form) => form.reset());
  await expect(text).toHaveValue('2026-08-30');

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
  await native(page, 'release').evaluate((node) => (node.readOnly = true));
  await expect(text).toHaveAttribute('readonly', '');
  await native(page, 'release').evaluate((node) => (node.disabled = true));
  await expect(text).toBeDisabled();
  if (mode === 'HTML') {
    await page.evaluate(() => window.unmount());
    await expect(page.locator('input')).toHaveCount(1);
    await expect(native(page, 'release')).toBeVisible();
    // Nothing of the script is left on it, also not for a screen reader.
    await expect(native(page, 'release')).not.toHaveAttribute('aria-hidden');
    await expect(native(page, 'release')).not.toHaveAttribute('tabindex');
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

  // The first key gives a day that the field takes: the next one, or the last before the end.
  for (const [limits, found] of [
    ['min="2000-01-01" step="400"', undefined],
    ['min="2000-01-01" step="36500" max="2090-01-01"', '2000-01-01'],
  ]) {
    const [html, jsx] = scene('date-picker', {
      root: 'data-format="iso"',
      props: 'format="iso"',
      field: limits,
      ends: [['Pay day', 'pay']],
    });
    await mount(tools, html, jsx);
    await box(page, 'Pay day').press('ArrowUp');
    const { value, valid } = await native(page, 'pay').evaluate((input) => ({
      value: input.value,
      valid: input.validity.valid,
    }));
    expect(valid && value, limits).toBeTruthy();
    if (found) expect(value).toBe(found);
  }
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

/** The page is in one language, and whoever fills in the form writes in another one. */
async function readsAnotherLanguage(tools) {
  const { page, expect } = tools;
  const show = (languages) => {
    const [html, jsx] = scene('date-picker', {
      root: `data-format="iso" data-label="Period" data-typed${languages && `="${languages}"`}`,
      props: `format="iso" typedLabel="Period" typed${languages && `="${languages}"`}`,
      ends: [
        ['From', 'from', ''],
        ['To', 'to', ''],
      ],
    });
    return mount(tools, html, jsx);
  };
  const text = box(page, 'Period');
  const read = async (days) => {
    for (const [typed, from, to = from] of days) {
      await write(text, typed);
      await text.press('Tab');
      await expect.poll(() => sent(page), typed).toEqual({ from, to });
      if (!from) await expect(error(page), typed).toContainText('No date found');
    }
  };
  const language = await page.evaluate(() => document.documentElement.lang);
  const speak = (lang) => page.evaluate((tag) => (document.documentElement.lang = tag), lang);
  await speak('en');
  await show('');
  // In English alone this can be in March or in December, and it must not guess.
  await read([
    ['3/12/2026', ''],
    ['13/12/2026', '2026-12-13'],
    ['5/5/2026', '2026-05-05'],
    ['3 dez 2026', ''],
  ]);
  await show('pt');
  await read([
    ['3/12/2026', '2026-12-03'],
    ['3 dez 2026', '2026-12-03'],
    ['3 jun 2026 a 10 jul', '2026-06-03', '2026-07-10'],
    ['3 Jun 2026 - 10 Jul', '2026-06-03', '2026-07-10'],
    ['3 a 10 de junho de 2026', '2026-06-03', '2026-06-10'],
    ['June 3, 2026', '2026-06-03'],
  ]);
  await expect(text).toHaveValue('2026-06-03');
  // What is no language says nothing.
  await show('no-such-thing-at-all de');
  await read([['3. Dezember 2026', '2026-12-03']]);
  await speak(language);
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
    ['2026-04-01T09:00+02:00 2026-04-04T17:15-03:00', '1 – 4 Apr 2026', '2026-04-01', '2026-04-04'],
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

/** What a day or a period means in each language. `6/3` is in June or in March. */
async function knowsLanguages({ page, expect }) {
  const cases = {
    'en-US': {
      '6/3/2026': '2026-06-03',
      '13/3/2026': '2026-03-13',
      '6/3/2026 - 6/10/2026': '2026-06-03 2026-06-10',
      '12/31/2026 - 1/2/2027': '2026-12-31 2027-01-02',
      '29 Feb 2028': '2028-02-29',
    },
    'en-GB': {
      '6/3/2026': '2026-03-06',
      '3-Jun-2026': '2026-06-03',
      '28 dec 2026 - 3 jan': '2026-12-28 2027-01-03',
      '29 feb 2027': 'February has 28 days',
      '32 june 2026': 'no date',
      '0/6/2026': 'no date',
    },
    'pt-BR': { '3/6/2026': '2026-06-03', '3 de junho de 2026': '2026-06-03' },
    de: { '3.6.2026': '2026-06-03', '3.–10. Juni 2026': '2026-06-03 2026-06-10' },
    fr: { '1er août 2026': '2026-08-01' },
    tr: { '3 Kasım 2026': '2026-11-03' },
    ja: { '2026年6月3日': '2026-06-03' },
    ar: { '٣ يونيو ٢٠٢٦': '2026-06-03' },
    he: { '3 ביוני 2026': '2026-06-03' },
    ko: { '2026년 6월 3일': '2026-06-03' },
  };
  const found = await page.evaluate(
    async (languages) => {
      const { readDays } = await import('/forma/src/advanced-forms/read-days.js');
      const { daysText } = await import('/forma/src/advanced-forms/day-text.js');
      const root = document.body.appendChild(document.createElement('div'));
      root.dataset.fui = 'date-picker';
      root.innerHTML = '<input><input>';
      const read = (text) => {
        const { days, day } = readDays(root, [...root.children], text);
        return days
          ? [...new Set(days)].join(' ')
          : day
            ? `February has ${day[2]} days`
            : 'no date';
      };
      const answers = {};
      for (const [lang, texts] of languages) {
        root.lang = lang;
        answers[lang] = Object.fromEntries(texts.map((text) => [text, read(text)]));
        answers[lang].own = read(daysText(['2026-06-03', '2026-07-10'], lang));
      }
      root.remove();
      return answers;
    },
    Object.entries(cases).map(([lang, texts]) => [lang, Object.keys(texts)]),
  );
  // What the field writes itself has to be read again as well.
  const own = '2026-06-03 2026-07-10';
  expect(found).toEqual(
    Object.fromEntries(Object.entries(cases).map(([lang, texts]) => [lang, { ...texts, own }])),
  );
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

/** The word around them comes, goes and changes while the page is open. */
async function followsLater(tools) {
  const { page, expect } = tools;
  const one = (kind, type, id, value, root = '') => `<div data-fui="${kind}" ${root}>
    <div data-part="fields"><div><label for="${id}">${id}</label>
      <input data-fui="input" type="${type}" id="${id}" value="${value}" />
    </div></div>${kind === 'calendar' ? '<div data-part="month"></div>' : ''}</div>`;
  const set = (value) =>
    page.evaluate((value) => {
      if (value) document.documentElement.dataset.format = value;
      else delete document.documentElement.dataset.format;
    }, value);
  await page.evaluate(() => {
    const { observe } = MutationObserver.prototype;
    window.watching = 0;
    MutationObserver.prototype.observe = function (node, options) {
      if (options.attributeFilter?.includes('data-format')) window.watching++;
      return observe.call(this, node, options);
    };
    window.watchNoMore = () => (MutationObserver.prototype.observe = observe);
  });
  const watching = () => page.evaluate(() => window.watching);
  await mount(
    tools,
    '<button data-fui="button">Save</button>',
    '<Forma.Button>Save</Forma.Button>',
  );
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  expect(await watching(), 'a page without dates is not watched').toBe(0);
  await mount(
    tools,
    `<main>${one('date-picker', 'date', 'Day', '2026-08-30')}
      ${one('time-picker', 'time', 'Hour', '17:15')}
      ${one('calendar', 'date', 'Month', '2026-08-30')}
      ${one('date-picker', 'date', 'Words', '2026-08-30', 'data-typed')}
      ${one('date-picker', 'date', 'Button', '2026-08-30', 'data-layout="button"')}</main>`,
    `<main><Forma.DatePicker id="Day" label="Day" defaultValue="2026-08-30" />
      <Forma.TimePicker id="Hour" label="Hour" defaultValue="17:15" />
      <Forma.Calendar id="Month" label="Month" defaultValue="2026-08-30" />
      <Forma.DatePicker id="Words" label="Words" typed defaultValue="2026-08-30" />
      <Forma.DatePicker id="Button" label="Button" layout="button" defaultValue="2026-08-30" />
    </main>`,
  );
  const texts = page.locator('[data-part="date-text"]');
  const button = page.locator('[data-part="trigger"] [data-part="value"]');
  await expect(box(page, 'Words')).toHaveValue('30 Aug 2026');
  await expect(button).toHaveText('30 Aug 2026');
  await expect(texts).toHaveCount(1);
  // Whoever is in a field stays there, and what is chosen since then stays as well.
  await native(page, 'Day').evaluate((input) => {
    input.value = '2026-09-02';
    input.focus();
  });
  await set('iso');
  await expect(texts).toHaveCount(4);
  await expect(box(page, 'Day')).toHaveValue('2026-09-02');
  await expect(box(page, 'Day')).toBeFocused();
  await expect(box(page, 'Hour')).toHaveValue('17:15');
  await expect(box(page, 'Month')).toHaveValue('2026-08-30');
  await expect(box(page, 'Words')).toHaveValue('2026-08-30');
  await expect(button).toHaveText('2026-08-30');
  // The closest word counts, also on the picker itself.
  const day = page.locator('[data-fui]', { has: native(page, 'Day') }).last();
  await day.evaluate((node) => (node.dataset.format = 'system'));
  await expect(texts).toHaveCount(3);
  await expect(native(page, 'Day')).toBeFocused();
  await expect(native(page, 'Day')).toHaveValue('2026-09-02');
  await day.evaluate((node) => delete node.dataset.format);
  await expect(texts).toHaveCount(4);
  await expect(box(page, 'Day')).toHaveValue('2026-09-02');
  await set();
  await expect(texts).toHaveCount(1);
  await expect(box(page, 'Words')).toHaveValue('30 Aug 2026');
  await expect(button).toHaveText('30 Aug 2026');
  expect(await watching(), 'one looks after all of them').toBe(1);
  await page.evaluate(() => window.watchNoMore());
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
    // Two times are no time and its distance to Greenwich.
    for (const wrong of ['08:00-12:30', 'noon']) {
      await write(text, wrong);
      await text.press('Tab');
      await expect(error(page)).toHaveText(/^Write a (date and a )?time such as .*17:15\.$/);
    }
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
          const [format, setFormat] = useState('iso');
          const [from, setFrom] = useState('2026-06-03');
          const [to, setTo] = useState('2026-07-10');
          return <Words lang="en-GB" dateFormat={format}>
            <button type="button" onClick={() => setFormat(format ? undefined : 'iso')}>Format</button>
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
  // Where no script will come, only the native fields are there.
  const markup = await page.evaluate(() => document.body.innerHTML);
  await silent(page, markup, async (tab) => {
    await expect(tab.locator('input[type="date"]:visible')).toHaveCount(4);
    await expect(tab.locator('[data-part="date-text"]:visible')).toHaveCount(0);
  });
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
  // Without the words that a screen reader hears, which stay on the page for a while.
  await expect(page.locator('p', { hasText: '2026-08' })).toHaveText('2026-08-01 2026-08-04');
  // The word around them can change as well.
  const shown = ['2027-01-01', '2026-09-01 08:00', '09:30', '1 – 4 Aug 2026'];
  await page.getByRole('button', { name: 'Format' }).click();
  await expect.poll(values).toEqual(shown.slice(3));
  await page.getByRole('button', { name: 'Format' }).click();
  await expect.poll(values).toEqual(shown);
  expect(await page.evaluate(() => window.said)).toEqual([]);
}

const inBritish = (run) => async (tools) => {
  await tools.page.evaluate(() => (document.documentElement.lang = 'en-GB'));
  await run(tools);
};

export const fixture = true;
export default {
  'date-picker': inBritish(async (tools) => {
    await readsDates(tools);
    await meetsLimits(tools);
    await staysFast(tools);
    await readsWords(tools);
    await readsAnotherLanguage(tools);
    await keepsOrder(tools);
    await countsForAll(tools);
    await followsLater(tools);
    await underFinger(tools);
    if (tools.mode === 'React') await fromServer(tools);
    else await knowsLanguages(tools);
  }),
  'datetime-picker': otherKinds('datetime-picker', [
    {
      id: 'leaves',
      value: '2026-08-30T17:15',
      shown: '2026-08-30 17:15',
      typed: [
        ['202609010930', '2026-09-01 09:30', '2026-09-01T09:30'],
        // As programs write it, with or without seconds.
        ['2026-09-03T10:05+02:00', '2026-09-03 10:05', '2026-09-03T10:05'],
        ['2026-09-04T10:06-03:00', '2026-09-04 10:06', '2026-09-04T10:06'],
        ['2026-09-05T10:07Z', '2026-09-05 10:07', '2026-09-05T10:07'],
        ['2026-09-06T10:08:09-0300', '2026-09-06 10:08', '2026-09-06T10:08'],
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
