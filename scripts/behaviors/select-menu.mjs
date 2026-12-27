import { showExample } from '../catalog-browser.mjs';
import { mount } from './pickers.mjs';

/*
  The select menu with several choices, with pictures and flags, and with options that cannot be
  chosen now. The values that a form sends are the test, not only what the button says.
*/

const people = [
  { value: 'marta', label: 'Marta Rocha', image: '/examples/html/art/sunset.webp', group: 'Desk' },
  {
    value: 'ana',
    label: 'Ana Freitas',
    description: 'On leave until June',
    disabled: true,
    group: 'Desk',
  },
  { value: 'joao', label: 'João Costa', image: 'data:image/png,broken', group: 'Freelance' },
  { value: 'rui', label: 'Rui Melo', image: '', group: 'Freelance' },
];
const codes = [
  { value: 'PT', label: 'Portugal (+351)', flag: 'PT', shortLabel: '+351' },
  { value: 'GB', label: 'United Kingdom (+44)', flag: 'GB', shortLabel: '+44' },
  { value: 'IE', label: 'Ireland (+353)', flag: 'IE' },
];
const plans = [
  { value: 'team', label: 'Team', disabled: true },
  { value: 'free', label: 'Free' },
  { value: 'tide', label: 'Tide', disabled: true },
  { value: 'pro', label: 'Pro' },
  { value: 'trial', label: 'Trial', disabled: true },
];

/** The options as markup, with the attributes that the React component writes for the same data. */
const markup = (options) => {
  const one = ({ value, label, description, disabled, image, flag, shortLabel }) =>
    `<option value="${value}"${disabled ? ' disabled' : ''}${Object.entries({
      'data-description': description,
      'data-image': image,
      'data-flag': flag,
      'data-short-label': shortLabel,
    })
      .map(([name, text]) => (text === undefined ? '' : ` ${name}="${text}"`))
      .join('')}>${label}</option>`;
  const groups = [...new Set(options.map(({ group }) => group))];
  return groups
    .map((group) => {
      const all = options.filter((option) => option.group === group).map(one);
      return group ? `<optgroup label="${group}">${all.join('')}</optgroup>` : all.join('');
    })
    .join('');
};
const sent = (page) =>
  page.evaluate(() => String(new URLSearchParams(new FormData(document.querySelector('form')))));

async function checkSeveral(tools) {
  const { page, mode, expect } = tools;
  await mount(
    tools,
    `<form><div data-fui="select-menu" data-clearable data-placeholder="Choose people…">
      <label for="team">Reviewers</label>
      <select data-fui="select" id="team" name="team" multiple required>${markup(people)}</select>
    </div><button>Send</button><button type="reset">Reset</button></form>`,
    `<form><Forma.SelectMenu label="Reviewers" name="team" multiple required clearable
      placeholder="Choose people…" options={${JSON.stringify(people)}}
      onValueChange={(value) => (window.said ??= []).push(value)} />
      <button>Send</button><button type="reset">Reset</button></form>`,
  );
  // React may still be drawing the page here, so this waits for the form.
  await page
    .locator('form')
    .evaluate((form) => form.addEventListener('submit', (event) => event.preventDefault()));
  const root = page.locator('[data-fui="select-menu"]');
  const button = root.locator('[data-part="trigger"]');
  const list = root.getByRole('listbox');
  const active = root.locator('[role="option"][data-active]');
  await expect(root.locator('select')).toBeHidden();
  await expect(button).toHaveAccessibleName('Reviewers Choose people…');

  await page.getByRole('button', { name: 'Send' }).click();
  await expect(button).toBeFocused();
  await expect(root.locator('[data-part="error"]')).toBeVisible();
  await button.press('Enter');
  await expect(list).toHaveAttribute('aria-multiselectable', 'true');
  // A space ticks in an empty search, and the message goes with the first choice.
  await page.keyboard.press('Space');
  await expect(list).toBeVisible();
  await expect(button).toHaveAccessibleName('Reviewers Marta Rocha');
  await expect(root.locator('[data-part="error"]')).toHaveCount(0);
  await expect(button.locator('[data-fui="avatar"]')).toHaveCount(1);
  // Ana cannot be chosen: she is there with the reason, and the keys, a click and a letter pass by.
  const ana = root.getByRole('option', { name: 'Ana Freitas' });
  await expect(ana).toHaveAttribute('aria-disabled', 'true');
  await expect(ana).toContainText('On leave until June');
  await ana.click({ force: true });
  await expect(ana).toHaveAttribute('aria-selected', 'false');
  await expect(list).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(active).toContainText('João Costa');
  await page.keyboard.press('Enter');
  await expect(button).toHaveAccessibleName('Reviewers 2 selected');
  await expect(button.locator('[data-part="symbol"]')).toHaveCount(0);
  await root.getByRole('option', { name: 'Rui Melo' }).click();
  await expect(button).toHaveAccessibleName('Reviewers 3 selected');
  expect(await sent(page)).toBe('team=marta&team=joao&team=rui');
  // After a choice, the next letters look for another one.
  await page.keyboard.type('mar');
  await expect(root.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await page.keyboard.type('zz');
  await expect(root.getByRole('combobox')).toHaveValue('zz');
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  expect(await sent(page)).toBe('team=joao&team=rui');
  if (mode === 'React')
    expect(await page.evaluate(() => window.said)).toEqual([
      ['marta'],
      ['marta', 'joao'],
      ['marta', 'joao', 'rui'],
      ['joao', 'rui'],
    ]);

  await root.getByRole('button', { name: 'Clear Reviewers' }).click();
  await expect(button, 'the cross is gone, and the focus is not').toBeFocused();
  await expect(button).toHaveAccessibleName('Reviewers Choose people…');
  expect(await sent(page)).toBe('');
  await root.locator('select').evaluate((select) => {
    select.options[0].selected = select.options[2].selected = true;
    select.closest('[data-fui]:not(select)').dispatchEvent(new Event('fui:refresh'));
  });
  await expect(button, 'a script sets the value').toHaveAccessibleName('Reviewers 2 selected');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(button).toHaveAccessibleName('Reviewers Choose people…');
}

/** Short names on the button, flags, pictures that are missing, and a name without a label. */
async function checkSymbols(tools) {
  const { page, expect, assert } = tools;
  await mount(
    tools,
    `<div data-fui="select-menu"><select data-fui="select" aria-label="Calling code">
      ${markup(codes)}</select></div>
    <div data-fui="select-menu"><label for="editor">Editor</label>
      <select data-fui="select" id="editor">${markup(people)}</select></div>`,
    `<><Forma.SelectMenu aria-label="Calling code" defaultValue="PT" options={${JSON.stringify(codes)}} />
      <Forma.SelectMenu label="Editor" defaultValue="marta" options={${JSON.stringify(people)}} /></>`,
  );
  const code = page.locator('[data-fui="select-menu"]').first();
  const button = code.locator('[data-part="trigger"]');
  await expect(button).toHaveAccessibleName('Calling code Portugal (+351)');
  // What the button says is all that it shows as text, without the letters of the flag.
  await expect(button).toHaveText('+351');
  await expect(button.locator('[data-fui="flag"]')).toHaveAttribute('data-country', 'PT');
  await code.locator('select').evaluate((select) => {
    select.value = 'GB';
    select.closest('[data-fui]:not(select)').dispatchEvent(new Event('fui:refresh'));
  });
  await expect(button).toHaveAccessibleName('Calling code United Kingdom (+44)');
  await expect(button.locator('[data-part="value"]')).toHaveText('+44');
  await button.click();
  const search = code.getByRole('combobox', { name: 'Search Calling code' });
  await expect(code.getByRole('listbox', { name: 'Calling code' })).toBeVisible();
  // The list says the whole names, and the flags are not read with them.
  await expect(code.getByRole('option', { name: 'Portugal (+351)', exact: true })).toBeVisible();
  await search.fill('ire');
  await search.press('Enter');
  await expect(button).toHaveAccessibleName('Calling code Ireland (+353)');
  await expect(button.locator('[data-part="value"]')).toHaveText('Ireland (+353)');

  const editor = page.locator('[data-fui="select-menu"]').last();
  await editor.locator('[data-part="trigger"]').click();
  const letterOf = (name) =>
    editor
      .getByRole('option', { name, exact: true })
      .locator('[data-fui="avatar"]')
      .evaluate((symbol) => {
        const picture = symbol.querySelector('img');
        const shows = picture && getComputedStyle(picture).visibility === 'visible';
        const letter = getComputedStyle(symbol, '::before').content;
        return shows ? 'picture' : letter.match(/"(.)"/)?.[1];
      });
  await expect.poll(() => letterOf('João Costa'), 'a picture that does not load').toBe('J');
  assert.equal(await letterOf('Rui Melo'), 'R');
  assert.equal(await letterOf('Marta Rocha'), 'picture');
}

/** Without a search field, the letters and the ends of the list also pass what is disabled. */
async function checkDisabled(tools) {
  const { page, expect } = tools;
  await mount(
    tools,
    `<div data-fui="select-menu" data-search="never"><label for="plan">Plan</label>
      <select data-fui="select" id="plan"><option value="" disabled selected>Pick a plan</option>
      ${markup(plans)}</select></div>`,
    `<Forma.SelectMenu label="Plan" search="never" options={${JSON.stringify([
      { value: '', label: 'Pick a plan', disabled: true },
      ...plans,
    ])}} defaultValue="" />`,
  );
  const root = page.locator('[data-fui="select-menu"]');
  const button = root.locator('[data-part="trigger"]');
  const active = root.locator('[role="option"][data-active]');
  await expect(button).toHaveAccessibleName('Plan Pick a plan');
  await button.click();
  await expect(root.getByRole('option')).toHaveText(plans.map(({ label }) => label));
  await expect(active).toHaveText('Free');
  for (const [key, name] of [
    ['ArrowUp', 'Pro'],
    ['ArrowDown', 'Free'],
    ['ArrowDown', 'Pro'],
    ['Home', 'Free'],
    ['End', 'Pro'],
    ['t', 'Pro'],
  ]) {
    await page.keyboard.press(key);
    await expect(active, key).toHaveText(name);
  }
  await root.getByRole('option', { name: 'Tide' }).hover();
  await expect(active).toHaveText('Pro');
  await page.keyboard.press('Enter');
  await expect(root.locator('select')).toHaveValue('pro');
  await expect(root.locator('[data-part="picker"]')).toBeHidden();
}

export const fixture = ['autocomplete', 'filter-bar'];
export default {
  async select(tools) {
    const { page, example, expect } = tools;
    await showExample(page, 'several-choices');
    const status = example('several-choices').locator('[data-fui="select-menu"]').first();
    const button = status.locator('[data-part="trigger"]');
    await expect(button).toHaveAccessibleName('Status 2 selected');
    await expect(button).toHaveAttribute('data-active', '');
    await button.click();
    await expect(status.locator('input')).toBeHidden();
    await expect(status.locator('[role="option"][data-active]')).toHaveText('In review');
    await page.keyboard.press('Space');
    await expect(status.getByRole('listbox')).toBeVisible();
    await expect(button).toHaveAccessibleName('Status Scheduled');
    await page.keyboard.press('Escape');
    await status.getByRole('button', { name: 'Clear Status' }).click();
    // "All" is an answer in a toolbar, and not a faint request to choose.
    await expect(button).toHaveAccessibleName('Status All');
    await expect(button.locator('[data-placeholder]')).toHaveCount(0);

    await checkSeveral(tools);
    await checkSymbols(tools);
    await checkDisabled(tools);
  },

  async autocomplete(tools) {
    const { page, expect } = tools;
    const cities = [
      ['Lisbon', 'PT', true],
      ['Paris', 'FR'],
      ['Porto', 'PT', true],
      ['Pisa', 'IT'],
    ];
    await mount(
      tools,
      `<div data-fui="autocomplete"><label for="city">City</label>
        <input data-fui="input" id="city" list="cities"><datalist id="cities">${cities
          .map(
            ([name, flag, off]) =>
              `<option value="${name}" data-flag="${flag}"${off ? ' disabled' : ''}></option>`,
          )
          .join('')}</datalist></div>`,
      `<Forma.Autocomplete label="City" suggestions={${JSON.stringify(
        cities.map(([value, flag, disabled]) => ({ value, label: value, flag, disabled })),
      )}} />`,
    );
    const input = page.getByRole('combobox', { name: 'City' });
    const active = page.locator('[role="option"][aria-selected="true"]');
    await input.click();
    await expect(page.getByRole('option')).toHaveCount(4);
    await expect(page.getByRole('option').locator('[data-fui="flag"]')).toHaveCount(4);
    for (const [key, name] of [
      ['ArrowDown', 'Paris'],
      ['ArrowDown', 'Pisa'],
      ['ArrowDown', 'Paris'],
      ['ArrowUp', 'Pisa'],
    ]) {
      await input.press(key);
      await expect(active).toHaveAccessibleName(name);
    }
    await page.getByRole('option', { name: 'Porto' }).click({ force: true });
    await expect(input).toHaveValue('');
    await page.getByRole('option', { name: 'Paris' }).click();
    await expect(input).toHaveValue('Paris');
  },

  /** Several choices are one filter. It is counted, applied, put back and emptied as one. */
  async 'filter-bar'(tools) {
    const { page, expect } = tools;
    const options = [
      { value: 'draft', label: 'Draft' },
      { value: 'review', label: 'In review' },
      { value: 'live', label: 'Live' },
    ];
    const menu = (label, name) =>
      `<div data-fui="select-menu" data-layout="inline" data-placeholder="All">
        <label for="${name}">${label}</label>
        <select data-fui="select" id="${name}" name="${name}" multiple>${markup(options)}</select>
      </div>`;
    const menuJsx = (label, name) =>
      `<Forma.SelectMenu label="${label}" name="${name}" multiple layout="inline" placeholder="All"
        options={${JSON.stringify(options)}} />`;
    await mount(
      tools,
      `<form method="get" data-fui="filter-bar" data-layout="toolbar" data-auto-submit>
        ${menu('Status', 'status')}
        <div data-fui="popover" data-part="more">
          <button type="button" popovertarget="more" data-fui="button">More <span data-part="count" hidden></span></button>
          <div id="more" popover="auto" role="group" aria-label="More" data-part="surface">
            ${menu('Issue', 'issue')}<button data-fui="button">Apply</button>
          </div>
        </div>
        <button type="button" data-part="clear" data-fui="button" hidden>Clear filters</button>
      </form>`,
      `<Forma.FilterBar layout="toolbar" autoSubmit>
        ${menuJsx('Status', 'status')}
        <Forma.MoreFilters trigger="More">${menuJsx('Issue', 'issue')}</Forma.MoreFilters>
        <Forma.Button data-part="clear" hidden>Clear filters</Forma.Button>
      </Forma.FilterBar>`,
    );
    await page.evaluate(() => {
      window.asked = [];
      document.addEventListener('fui:filter-change', (event) => {
        event.preventDefault();
        window.asked.push(event.detail.count + ' ' + event.detail.params);
      });
    });
    const asked = () => page.evaluate(() => window.asked);
    const button = (name) => page.locator('[data-part="trigger"]', { hasText: name });
    await button('Status').click();
    await page.getByRole('option', { name: 'Draft' }).click();
    await page.getByRole('option', { name: 'Live' }).click();
    await expect(button('Status')).toHaveAccessibleName('Status 2 selected');
    expect(await asked(), 'nothing is asked while the list is open').toEqual([]);
    await page.keyboard.press('Escape');
    await expect.poll(asked).toEqual(['1 status=draft&status=live']);

    // What was not applied goes back to all that was there, not to the first of it.
    await page.locator('select[name="issue"]').evaluate((select) => {
      select.options[0].selected = select.options[1].selected = true;
      select.closest('form').dispatchEvent(new Event('fui:refresh'));
    });
    const more = page.getByRole('button', { name: /^More/ });
    await more.click();
    await expect(button('Issue')).toHaveAccessibleName('Issue 2 selected');
    await button('Issue').click();
    await page.getByRole('option', { name: 'Draft' }).click();
    await expect(button('Issue')).toHaveAccessibleName('Issue In review');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(button('Issue')).toBeHidden();
    await expect(more.locator('[data-part="count"]')).toHaveText('1');
    await more.click();
    await expect(button('Issue')).toHaveAccessibleName('Issue 2 selected');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(button('Status')).toHaveAccessibleName('Status All');
    await expect.poll(async () => (await asked()).at(-1)).toBe('0 ');
  },
};
