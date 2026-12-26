import { build } from 'esbuild';
import { selectLanguage, showExample } from '../catalog-browser.mjs';
import { engine, inChromium, isHarmless } from '../engine.mjs';

/*
  Each key is a catalog id. The function runs once in HTML and once in React, on a fresh page.
  example() is the default example, example('slug') a variant, both as a Playwright locator.
*/

/** A variant mounts when it comes near the window. In the middle, what it opens has room to show. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  return example(slug);
}

/**
 * A scene that no example shows: `scene` is JSX, or `html` for the plain library. It takes the place
 * of the page, because generated ids start again in this copy of the library.
 */
async function mount(page, { scene, html }) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { StrictMode } from 'react';
        import { createRoot } from 'react-dom/client';
        import { enhance } from 'formafui';
        import * as Forma from 'formafui/react';
        const { ${[...new Set((scene ?? '').match(/(?<=<)[A-Z]\w+/g))].join(', ')} } = Forma;
        const host = document.createElement('div');
        host.id = 'scene';
        document.body.replaceChildren(host);
        ${
          html
            ? 'host.innerHTML = ' + JSON.stringify(html) + '; enhance(host);'
            : 'createRoot(host).render(<StrictMode>' + scene + '</StrictMode>);'
        }`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  return page.locator('#scene');
}

/** The rows that look highlighted, by their text. */
const highlighted = (rows) =>
  rows.evaluateAll((all) =>
    all
      .filter((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)')
      .map((row) => row.textContent.trim()),
  );

/** Mix the pointer and the arrow keys in an open list: one row is highlighted at every step. */
async function checkOneHighlight({ page, expect, assert }, input, rows) {
  const text = async (index) => (await rows.nth(index).textContent()).trim();
  await expect(rows.nth(2)).toBeVisible();
  await rows.nth(2).hover();
  await page.mouse.move(...(await center(rows.nth(1))), { steps: 4 });
  assert.deepEqual(await highlighted(rows), [await text(1)], 'The pointer takes the highlight');
  await input.press('ArrowDown');
  assert.deepEqual(await highlighted(rows), [await text(2)], 'The keys go on from the pointer');
  const active = await input.getAttribute('aria-activedescendant');
  assert.equal(active, await rows.nth(2).getAttribute('id'));
}
/** Turn the pointer into a finger, for the page and for the frames in it. */
async function useFinger(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  return client;
}
async function center(target) {
  const { x, y, width, height } = await target.boundingBox();
  return [x + width / 2, y + height / 2];
}

/** Load the page again as a server template with `<html lang="en_US">` would send it. */
async function reloadInUnderscoreLocale({ page, mode, expect }) {
  await page.addInitScript(() => {
    // The page of the React samples. Firefox has the element before its attributes.
    new MutationObserver((_, observer) => {
      if (!document.documentElement?.lang) return;
      document.documentElement.lang = 'en_US';
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
    // The frames of the HTML samples, which bring their markup along.
    const set = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (name.toLowerCase() === 'srcdoc')
        value = value.replace('<html lang="en"', '<html lang="en_US"');
      set.call(this, name, value);
    };
  });
  await page.reload();
  await selectLanguage(page, mode);
}
const language = (root) => root.evaluate(({ ownerDocument }) => ownerDocument.documentElement.lang);

/** One file, chosen on a page in en_US, is listed with its size. */
async function checkFileSize(tools, size) {
  await reloadInUnderscoreLocale(tools);
  await showExample(tools.page, 'overview');
  const root = tools.example();
  await root
    .locator('input[type="file"]')
    .setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: Buffer.alloc(1500) });
  await tools.expect(root.locator(size)).toHaveText('1.5 kB');
  tools.assert.equal(await language(root), 'en_US');
}

/**
 * Change a component and click a reset button: the values come back, and what is drawn from them
 * is up to date, so asking for a refresh changes nothing. It has to be a click. The browser runs
 * microtasks between the listeners of a click, before it restores the values, and form.reset()
 * hides that. A controlled component keeps the value of its state.
 */
async function checkReset({ mode, assert }, root, change, { controlled = false } = {}) {
  await root.evaluate((element) => {
    const form = element.ownerDocument.createElement('form');
    form.id = 'reset-check';
    form.innerHTML = '<button type="reset">Reset</button>';
    element.after(form);
    for (const control of [element, ...element.querySelectorAll('input, select')])
      control.setAttribute('form', form.id);
  });
  const read = () =>
    root.evaluate(async (element) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      const state = () => ({
        markup: element.outerHTML,
        values: Array.from(element.querySelectorAll('input, select, output'), (control) =>
          ['checkbox', 'radio'].includes(control.type) ? control.checked : control.value,
        ),
      });
      const found = state();
      element.dispatchEvent(new Event('fui:refresh'));
      return { ...found, refreshed: state() };
    });
  const { values: initial } = await read();
  await change(root);
  const { values: changed } = await read();
  assert.notDeepEqual(changed, initial);
  const form = root.locator('xpath=following-sibling::form[1]');
  await form.locator('button').click();
  const { markup, values, refreshed } = await read();
  assert.deepEqual(values, controlled && mode === 'React' ? changed : initial);
  assert.deepEqual({ markup, values }, refreshed);
  await form.evaluate((element) => element.remove());
}
/** FormField names and describes whatever it holds, and says so when it cannot. */
async function checkFormField({ page, expect, assert }) {
  const warnings = [];
  page.on('console', (message) => {
    if (message.type() === 'warning' && !isHarmless(message.text())) warnings.push(message.text());
  });
  const field = (content) =>
    '<FormField label="Press" hint="Pico" error="Late">' + content + '</FormField>';
  const options = 'options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]}';
  const controls = {
    input: '<Input id="own" />',
    'input-group': '<InputGroup><InputAddon>€</InputAddon><Input id="own" /></InputGroup>',
    'number-input': '<NumberInput />',
    'number-input in a group':
      '<InputGroup><Icon name="search" /><NumberInput id="own" /></InputGroup>',
    'password-input': '<PasswordInput />',
    'phone-input': '<PhoneInput id="own" />',
    'tags-input': '<TagsInput defaultValue={["a"]} />',
    'select-menu': '<SelectMenu ' + options + ' />',
    tooltip: '<Tooltip content="From the desk"><Input id="own" /></Tooltip>',
    fragment: '<><Text>Note</Text><div><div><Textarea id="own" /></div></div></>',
  };
  const groups = {
    'radio-group':
      '<RadioGroup><label><Radio name="r" /> A</label><label><Radio name="r" /> B</label></RadioGroup>',
    'checkbox-group': '<CheckboxGroup><label><Checkbox /> A</label></CheckboxGroup>',
    pillbox: '<Pillbox ' + options + ' name="p" />',
    segmented: '<Segmented legend="Kind" hideLegend id="own" ' + options + ' />',
    'segmented without a legend': '<Segmented id="own" ' + options + ' />',
    rating: '<Rating legend="Stars" hideLegend />',
  };
  for (const [kinds, find] of [
    [controls, (scene) => scene.getByLabel('Press', { exact: true })],
    [groups, (scene) => scene.getByRole('group', { name: 'Press', exact: true })],
  ])
    for (const [kind, content] of Object.entries(kinds)) {
      const scene = await mount(page, { scene: field(content) });
      // The input with the commas has the same name, but is only there for the form.
      const role = { 'select-menu': 'button', 'tags-input': 'textbox' }[kind];
      const found = role ? scene.getByRole(role) : find(scene);
      const target = found.first();
      await expect(target, kind).toBeVisible();
      await expect(target, kind).toHaveAccessibleName(/^Press/);
      await expect(target, kind).toHaveAccessibleDescription(/Pico.*Late/);
      if (content.includes('id="own"')) await expect(target, kind).toHaveId('own');
      const lost = await scene.evaluate((root) =>
        ['for', 'aria-labelledby', 'aria-describedby'].flatMap((name) =>
          Array.from(root.querySelectorAll('[' + name + ']'), (element) =>
            element.getAttribute(name),
          )
            .flatMap((ids) => ids.split(' '))
            .filter((id) => !document.getElementById(id)),
        ),
      );
      assert.deepEqual(lost, [], kind + ' points at ids that are not there');
    }
  assert.deepEqual(warnings, []);
  await mount(page, { scene: field('<Text>Only words</Text>') });
  await expect.poll(() => warnings.length).toBe(1);
  assert.match(warnings[0], /^FormField found no control.*Press/);
}

const picker = `
  <div data-fui="select-menu">
    <select name="island"><option value="">Choose</option><option>Faial</option><option>Pico</option></select>
  </div>`;

/** A label around the component does not press its button again after a click inside the list. */
async function checkSelectMenuInLabel({ page, mode, expect }) {
  const options = '{[{ value: "Faial", label: "Faial" }, { value: "Pico", label: "Pico" }]}';
  const scene = await mount(page, {
    [mode === 'HTML' ? 'html' : 'scene']:
      mode === 'HTML'
        ? '<label><span>Island</span>' + picker + '</label>'
        : '<SettingsRow><span>Island</span><SelectMenu options=' + options + ' /></SettingsRow>',
  });
  const trigger = scene.locator('[data-part="trigger"]');
  await expect(trigger).toHaveAccessibleName(/^Island Choose/);
  await trigger.click();
  await scene.getByRole('option', { name: 'Pico' }).click();
  await expect(scene.locator('select')).toHaveValue('Pico');
  await expect(trigger).toBeFocused();
  await expect(scene.locator('[data-part="picker"]')).toBeHidden();
  await expect(trigger).toHaveAccessibleName('Island Pico');
  await scene.getByText('Island', { exact: true }).click();
  await expect(trigger).toBeFocused();
  // The words of the label can change, for instance with the language of the page.
  await scene.evaluate((root) => {
    root.querySelector('span').textContent = 'Ilha';
    root.querySelector('[data-fui="select-menu"]').dispatchEvent(new Event('fui:refresh'));
  });
  await expect(trigger).toHaveAccessibleName('Ilha Pico');
}

/** The parts that a script adds follow a fieldset around them. */
async function checkFieldset({ page, expect }) {
  const scene = await mount(page, {
    html:
      '<fieldset disabled><div>' +
      picker.replace('<select', '<label for="island">Island</label><select id="island"') +
      '<div data-fui="date-picker"><label for="day">Day</label><input id="day" type="date" /></div>' +
      '</div></fieldset>',
  });
  const fieldset = scene.locator('fieldset');
  const disable = (value) =>
    fieldset.evaluate((element, disabled) => {
      element.disabled = disabled;
    }, value);
  const triggers = scene.locator('[data-part="trigger"], [data-part="calendar-trigger"]');
  await expect(triggers).toHaveCount(2);
  for (const trigger of await triggers.all()) await expect(trigger).toBeDisabled();
  await disable(false);
  for (const trigger of await triggers.all()) await expect(trigger).toBeEnabled();
  await triggers.first().click();
  await expect(scene.locator('[data-part="picker"]')).toBeVisible();
  await disable(true);
  await expect(scene.locator('[data-part="picker"]')).toBeHidden();
}
const part = (root, name) => root.locator('[data-fui="' + name + '"]');
const choosePreset = (root) => root.locator('button[data-preset]').last().click();
const pickThird = async (root) => {
  await root.locator('summary').click();
  // On its words, with a real mouse: the press hands focus to a focusable parent such as <main>.
  const row = root.locator('[data-part="choices"] label').nth(2);
  const { width, height } = await row.boundingBox();
  await row.click({ position: { x: width - 12, y: height / 2 } });
  await root.locator('[data-part="choices"] input:checked').nth(1).waitFor();
  await root.page().keyboard.press('Escape');
  await root.locator('[data-part="choices"]').waitFor({ state: 'hidden' });
};
const slideBack = (root) => root.locator('input').press('ArrowLeft');

export default {
  async slider(tools) {
    await checkReset(tools, part(tools.example(), 'slider'), slideBack);
    const entry = await variant(tools, 'precise-entry');
    await checkReset(tools, part(entry, 'slider'), slideBack, { controlled: true });
  },
  'otp-input': (tools) =>
    checkReset(tools, part(tools.example(), 'otp-input'), (root) =>
      root.locator('input').fill('482015'),
    ),
  'phone-input': (tools) =>
    checkReset(tools, part(tools.example(), 'phone-input'), (root) =>
      root.locator('input[type="tel"]').fill('+447700900123'),
    ),
  async 'color-picker'(tools) {
    // Its playground is tall, and an example mounts when it comes near the window.
    await showExample(tools.page, 'overview');
    const root = part(tools.example(), 'color-picker');
    // On a busy computer the example shows before its script has run.
    await tools.expect(root.locator('[data-part="mixer"]')).toBeAttached();
    await checkReset(tools, root, () => root.locator('button[data-color]').last().click());
    // The sliders of the mixer stand in the form too, and a color that stays leaves them in place.
    const [before, after] = await root.evaluate(async (element) => {
      const form = document.createElement('form');
      form.id = 'untouched';
      element.after(form);
      const inputs = Array.from(element.querySelectorAll('input'));
      for (const input of inputs) input.setAttribute('form', form.id);
      const values = () => inputs.map(({ value }) => value);
      const all = [values()];
      form.reset();
      await new Promise((resolve) => setTimeout(resolve, 20));
      return [...all, values()];
    });
    tools.assert.deepEqual(after, before);
  },
  async pillbox(tools) {
    await checkReset(tools, part(tools.example(), 'pillbox'), pickThird);
    const root = part(tools.example(), 'pillbox');
    const row = root.locator('[data-part="choices"] label').first();
    await row.evaluate((element) => element.lastChild.replaceWith(' Évora'));
    await root.locator('summary').click();
    await root.locator('[data-part="option-search"]').fill('evo');
    await tools.expect(row, 'accents do not matter').toBeVisible();
    await root.locator('[data-part="option-search"]').fill('zzz');
    await tools.expect(row).toBeHidden();
    await root.locator('[data-part="option-search"]').press('Escape');
    await checkReset(tools, part(await variant(tools, 'selection-limit'), 'pillbox'), pickThird);
  },
  segmented: (tools) =>
    checkReset(tools, part(tools.example(), 'segmented'), (root) =>
      root.locator('label').last().click(),
    ),
  'number-input': (tools) =>
    checkReset(tools, part(tools.example(), 'number-input'), (root) =>
      root.locator('input').fill('200'),
    ),
  'password-input': (tools) =>
    checkReset(tools, part(tools.example(), 'password-input'), (root) =>
      root.locator('input').fill('paper-boat-1987'),
    ),
  'time-picker': async (tools) =>
    checkReset(tools, part(await variant(tools, 'appointment-slots'), 'time-picker'), choosePreset),
  'datetime-picker': async (tools) =>
    checkReset(tools, part(await variant(tools, 'release-slots'), 'datetime-picker'), choosePreset),
  async calendar(tools) {
    await reloadInUnderscoreLocale(tools);
    const root = tools.example();
    await tools.expect(root.getByText('November 2026')).toBeVisible();
    tools.assert.equal(await language(root), 'en_US');
    await checkReset(tools, part(root, 'calendar'), (calendar) =>
      calendar.locator('button[data-date="2026-11-12"]').click(),
    );
  },
  async 'file-upload'(tools) {
    await checkFileSize(tools, '[data-part="files"] small');
    const cover = part(await variant(tools, 'single-cover'), 'file-upload');
    await checkReset(tools, cover, (root) =>
      root
        .locator('input')
        .setInputFiles({ name: 'cover.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(1500) }),
    );
  },
  'file-picker': (tools) => checkFileSize(tools, '[data-file-list] small'),

  async field(tools) {
    const { page, mode, example, expect } = tools;
    const cases = [
      ['overview', 'Photo credit', 'Displayed beneath the cover photograph.', true, false],
      ['required-field', 'Photo credit', 'Add the photographer’s name.', true, true],
      ['optional-field', 'Note to the photographer Optional', 'Sent with the commission.'],
      [
        'hint-and-error',
        'Page budget',
        'A feature runs from 4 to 24 pages. Enter 24 pages or fewer.',
        false,
        true,
      ],
      ['inline-label', 'Photo credit', 'Shown below the photograph.'],
    ];
    for (const [slug, name, description, required = false, invalid = false] of cases) {
      const root = await variant(tools, slug);
      const control = root.locator('input, textarea');
      await expect(control).toHaveAccessibleName(name);
      await expect(control).toHaveAccessibleDescription(description);
      await expect(control).toHaveJSProperty('required', required);
      if (invalid) await expect(control).toHaveAttribute('aria-invalid', 'true');
      else await expect(control).not.toHaveAttribute('aria-invalid', 'true');
      await root.locator('label').click({ position: { x: 4, y: 4 } });
      await expect(control).toBeFocused();
    }
    await page.emulateMedia({ forcedColors: 'active' });
    const group = example('hint-and-error').locator('[data-fui="input-group"]');
    await expect(group).toHaveCSS('outline-style', 'dashed');
    await group.locator('input').focus();
    await expect(group).toHaveCSS('outline-style', 'solid');
    if (mode === 'React') await checkFormField(tools);
  },

  async input(tools) {
    const { page, example, expect } = tools;
    const input = (await variant(tools, 'invalid-email')).locator('input');
    await expect(input).not.toHaveCSS('outline-style', 'dashed');
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(input).toHaveCSS('outline-style', 'dashed');
    await input.focus();
    await expect(input).toHaveCSS('outline-style', 'solid');
    await expect(example().locator('input')).not.toHaveCSS('outline-style', 'dashed');
    await page.emulateMedia({ forcedColors: 'none' });

    // The label of a disabled field steps back with it, also around a group.
    const label = example().locator('label').first();
    const color = () => label.evaluate((element) => getComputedStyle(element).color);
    const enabled = await color();
    await example()
      .locator('input')
      .first()
      .evaluate((element) => {
        element.disabled = true;
      });
    await expect.poll(color).not.toBe(enabled);

    // A finger gets the full height in every size.
    if (!inChromium) return;
    await useFinger(page);
    for (const size of ['sm', 'lg']) {
      const field = example().locator('input').first();
      await field.evaluate((element, value) => element.setAttribute('data-size', value), size);
      await expect.poll(async () => (await field.boundingBox()).height).toBeGreaterThanOrEqual(48);
    }
  },

  async radio({ example, expect }) {
    const group = example().locator('[data-fui="radio-group"]');
    for (const variant of [null, 'inline', 'cards']) {
      await group.evaluate((element, value) => {
        if (value) element.dataset.variant = value;
        else delete element.dataset.variant;
      }, variant);
      await expect(group.locator('small').first()).toHaveCSS('font-weight', '400');
    }
  },

  async button({ example, assert }) {
    // `hidden` hides every component the stylesheets know, whatever display it sets for itself.
    const shown = await example().evaluate((root) => {
      const doc = root.ownerDocument;
      const text = Array.from(doc.styleSheets, (sheet) =>
        Array.from(sheet.cssRules, (rule) =>
          rule.styleSheet
            ? Array.from(rule.styleSheet.cssRules, (inner) => inner.cssText).join('')
            : rule.cssText,
        ).join(''),
      ).join('');
      const names = new Set(Array.from(text.matchAll(/data-fui="([\w-]+)"/g), ([, name]) => name));
      const display = (name, hidden) => {
        const element = doc.createElement('div');
        element.dataset.fui = name;
        element.setAttribute('hidden', hidden);
        root.append(element);
        const value = getComputedStyle(element).display;
        element.remove();
        return value;
      };
      return {
        count: names.size,
        visible: [...names].filter((name) => display(name, '') !== 'none'),
        // The browser keeps this one laid out, so that find in page can reveal it.
        lost: [...names].filter((name) => display(name, 'until-found') === 'none'),
      };
    });
    assert.ok(shown.count > 50, 'Read ' + shown.count + ' component names from the stylesheets');
    assert.deepEqual(shown.visible, []);
    assert.deepEqual(shown.lost, []);
  },

  async pagination({ example, expect, assert }) {
    // The pages before the current one are hidden, and leave no space behind.
    const root = example();
    const top = () => root.locator('[data-page]:not(a):visible').evaluate((page) => page.offsetTop);
    const first = await top();
    await root.getByRole('link', { name: 'Page 3' }).click();
    await expect(root.locator('[data-page="3"]:not(a)')).toBeVisible();
    assert.equal(await top(), first);
  },

  async card({ page, example, expect, assert }) {
    const card = example().locator('[data-fui="card"]').first();
    const surface = (theme) =>
      card.evaluate((element, theme) => {
        const probe = document.createElement('div');
        probe.dataset.theme = theme[0];
        probe.innerHTML = `<div data-theme="${theme[1]}"></div>`;
        element.append(probe);
        const read = (node) => getComputedStyle(node).getPropertyValue('--fui-surface');
        const values = [read(probe), read(probe.firstChild)];
        probe.remove();
        return values;
      }, theme);
    const [light, dark] = await surface(['light', 'dark']);
    assert.notEqual(light, dark);
    assert.deepEqual(await surface(['dark', 'light']), [dark, light]);
    // Firefox gives a frame the scheme of the page around it, so that one takes both.
    await page.evaluate(() => (document.documentElement.style.colorScheme = 'light dark'));
    for (const [colorScheme, now] of [
      ['light', light],
      ['dark', dark],
      ['light', light],
    ]) {
      await page.emulateMedia({ colorScheme });
      // It reaches a frame a moment later.
      await expect.poll(() => surface(['system', 'light'])).toEqual([now, light]);
      assert.deepEqual(await surface(['dark', 'system']), [dark, now]);
    }
    await expect(card).toBeVisible();
  },

  async select(tools) {
    // The labels of the groups line up with the options, and each group stands apart.
    const groups = tools.example().locator('optgroup');
    await tools.expect(groups.first()).toHaveCSS('margin-block-start', '0px');
    // Firefox draws the list outside of the page, and keeps this one.
    if (engine !== 'firefox')
      await tools.expect(groups.nth(1)).toHaveCSS('margin-block-start', '8px');

    const root = await variant(tools, 'searchable-list');
    await root.locator('[data-part="trigger"]').click();
    const search = root.locator('[data-part="search"]');
    await checkOneHighlight(tools, search, root.locator('[role="option"]'));
    await search.press('Enter');
    await tools.expect(root.locator('select')).toHaveValue('culture');

    // A list box, which no example shows: the last of the rows that `size` asks for is whole.
    const { height, needed } = await tools.example().evaluate((root) => {
      const list = root.appendChild(root.ownerDocument.createElement('select'));
      list.innerHTML = '<option>Culture<option>Travel<option>Nature<option>Food';
      Object.assign(list, { multiple: true, size: 4 }).dataset.fui = 'select';
      const { clientHeight: height, scrollHeight: needed } = list;
      list.remove();
      return { height, needed };
    });
    tools.assert.ok(height > 0);
    tools.assert.equal(height, needed);

    const menu = part(await variant(tools, 'with-icons-and-descriptions'), 'select-menu').first();
    await checkReset(tools, menu, async () => {
      await menu.locator('[data-part="trigger"]').click();
      await menu.locator('[role="option"]').nth(1).click();
    });
    // The message about a missing choice goes with the reset too.
    const error = menu.locator('[data-part="error"]');
    await checkReset(tools, menu, async () => {
      await menu.locator('select').evaluate((select) => {
        select.required = true;
        select.value = '';
        // Sending the form tells. A silent checkValidity() may not.
        const send = select.ownerDocument.createElement('button');
        select.form.append(send);
        send.click();
        send.remove();
      });
      await tools.expect(error).toBeVisible();
    });
    await tools.expect(error).toBeHidden();
    await checkSelectMenuInLabel(tools);
    await checkFieldset(tools);
  },

  async autocomplete(tools) {
    const { page, example, expect, assert } = tools;
    const root = example();
    const input = root.locator('input').first();
    await input.click();
    await input.fill('');
    const rows = root.locator('[role="option"]');
    await checkOneHighlight(tools, input, rows);
    // A row that the pointer has left is not picked by Enter.
    await page.mouse.move(...(await center(rows.nth(0))), { steps: 3 });
    await page.mouse.move(2, 2, { steps: 3 });
    assert.deepEqual(await highlighted(rows), []);
    await expect(input).not.toHaveAttribute('aria-activedescendant');

    // In a label, a click also reaches the input, which would open the list again.
    await input.press('Escape');
    await root
      .locator('[data-fui="autocomplete"]')
      .first()
      .evaluate((element) => {
        const label = element.ownerDocument.createElement('label');
        element.before(label);
        label.append(element);
      });
    await input.fill('');
    await input.press('ArrowDown');
    await rows.nth(1).click();
    await expect(input).not.toHaveValue('');
    await page.waitForTimeout(150);
    await expect(rows.first()).toBeHidden();
  },

  async 'date-picker'(tools) {
    const { example, expect } = tools;
    const range = part(await variant(tools, 'range-presets'), 'date-picker');
    await checkReset(tools, range, choosePreset);

    // Movement stops for a reader who asks for that. A short fade stays.
    const root = example().locator('[data-fui="date-picker"]');
    const seconds = (name) =>
      root.evaluate(
        (element, name) => parseFloat(getComputedStyle(element).getPropertyValue(name)),
        name,
      );
    await expect.poll(() => seconds('--fui-motion-duration')).toBe(0);
    await expect.poll(() => seconds('--fui-duration-fade')).toBe(0.1);
  },

  async chart({ example, expect }) {
    const chart = example().locator('[data-fui="chart"]');
    /** The space between the nearest value label and the lines, on whichever side it is. */
    const gap = () =>
      chart.evaluate((root) => {
        const line = root.querySelector('[data-mark="grid"]')?.getBoundingClientRect();
        if (!line) return 0;
        const spaces = Array.from(root.querySelectorAll('[data-axis="value"]'), (label) => {
          const { left, right } = label.getBoundingClientRect();
          return Math.max(line.left - right, left - line.right);
        });
        return Math.min(...spaces);
      });
    await expect.poll(gap).toBeGreaterThan(8);
    for (const direction of ['rtl', 'ltr']) {
      await chart.evaluate((root, dir) => {
        root.ownerDocument.documentElement.dir = dir;
      }, direction);
      await expect.poll(gap).toBeGreaterThan(8);
    }
  },

  async kanban({ page, mode, example, expect, assert }) {
    if (!inChromium) return;
    const client = await useFinger(page);
    const finger = (type, point, timestamp) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: point ? [{ x: point[0], y: point[1] }] : [],
        timestamp,
      });
    const drag = async (from, to, began) => {
      for (let step = 1; step <= 8; step++)
        await finger(
          'touchMove',
          from.map((start, axis) => start + ((to[axis] - start) * step) / 8),
          began && began + step * 0.016,
        );
    };
    const board = example().locator('[data-fui="kanban"]');
    await board.scrollIntoViewIfNeeded();
    const card = board.locator('[data-card]').first();
    const id = await card.getAttribute('data-card');
    const target = board.locator('[data-lane]').nth(1);
    const grip = async () => {
      const { x, y } = await board.locator(`[data-card="${id}"]`).boundingBox();
      return [x + 24, y + 16];
    };

    // A finger that moves right away scrolls, so the card stays.
    let from = await grip();
    // With the times of a quick finger, however long a busy computer takes to send them.
    const began = Date.now() / 1000;
    await finger('touchStart', from, began);
    await drag(from, [from[0], from[1] - 60], began);
    await expect(board.locator('[data-lifted]')).toHaveCount(0);
    await finger('touchEnd');
    await page.waitForTimeout(400);
    await expect(board.locator('[data-lane]').first().locator(`[data-card="${id}"]`)).toHaveCount(
      1,
    );

    // One that rests first picks the card up and carries it to another lane.
    await board.scrollIntoViewIfNeeded();
    from = await grip();
    await finger('touchStart', from);
    await expect(board.locator('[data-lifted]')).toHaveCount(1);
    await drag(from, await center(target));
    await expect(target).toHaveAttribute('data-drop-target');
    await finger('touchEnd');
    await expect(target.locator(`[data-card="${id}"]`)).toHaveCount(1);
    await expect(board.locator('[data-lifted], [data-dragging], [data-drop-target]')).toHaveCount(
      0,
    );
    await expect(board.getByRole('status')).toContainText(/ is now \d of \d in /);

    // The buttons stay as the way that needs no dragging.
    await board.locator(`[data-card="${id}"] [data-move="previous"]`).click();
    await expect(board.locator('[data-lane]').first().locator(`[data-card="${id}"]`)).toHaveCount(
      1,
    );
    assert.equal(await card.evaluate((element) => element.draggable), true);

    // A held card can leave the page, and takes the end of the touch with it. The scrolling stops.
    if (mode === 'HTML') return;
    from = await grip();
    await finger('touchStart', from);
    await expect(board.locator('[data-lifted]')).toHaveCount(1);
    const scrolled = () => page.evaluate(() => scrollY);
    const before = await scrolled();
    await drag(from, [from[0], page.viewportSize().height - 4]);
    await expect.poll(scrolled).toBeGreaterThan(before);
    await board.locator('[data-lifted]').evaluate((element) => element.remove());
    await page.waitForTimeout(100);
    const after = await scrolled();
    await page.waitForTimeout(200);
    assert.equal(await scrolled(), after);
  },

  async navbar({ example, expect }) {
    const bar = example().locator('[data-fui="navbar"]');
    const links = await bar.locator('[data-part="links"]').getAttribute('id');
    await expect(bar.locator('[data-part="trigger"]')).toHaveAttribute('aria-controls', links);
  },
};
