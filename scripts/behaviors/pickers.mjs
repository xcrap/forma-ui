import { typeParts } from '../engine.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { showExample } from '../catalog-browser.mjs';

/*
  The panels of the form pickers, with a real pointer and real keys. They stand in for the popups of
  the browser, so each check also makes sure that the browser was kept from opening its own.
*/

/** Counts what a form library or React would hear, and notes what the browser may still do. */
const listen = (control) =>
  control.evaluate((node) => {
    node.heard = { input: 0, change: 0, native: 0 };
    for (const type of ['input', 'change']) node.addEventListener(type, () => node.heard[type]++);
    // Last in line, after everything that could have stopped the browser.
    for (const type of ['click', 'keydown'])
      node.ownerDocument.defaultView.addEventListener(type, (event) => {
        const opens = type === 'click' || [' ', 'F4'].includes(event.key);
        if (event.target === node && opens && !event.defaultPrevented) node.heard.native++;
      });
  });
const heard = (control) => control.evaluate((node) => node.heard);

/** Puts a component inside a form of its own, for a real press on a reset button. */
async function resetForm(root) {
  const button = await root.evaluateHandle((node) => {
    const form = node.ownerDocument.createElement('form');
    form.id = 'picker-form';
    form.innerHTML = '<button type="reset">Reset</button><button>Send</button>';
    form.addEventListener('submit', (event) => event.preventDefault());
    node.after(form);
    for (const control of node.querySelectorAll('input, select'))
      control.setAttribute('form', form.id);
    return form.firstChild;
  });
  await button.click();
}

/**
 * Sends the form of resetForm() with nothing in a required control. The picker says so itself,
 * under the control, and keeps the browser from showing its bubble.
 */
async function sendEmpty({ expect }, root, control) {
  const send = await control.evaluateHandle((node) => {
    node.required = true;
    node.ownerDocument.addEventListener(
      'invalid',
      (event) => {
        // After every other listener has had its turn.
        setTimeout(() => (node.bubble = !event.defaultPrevented));
      },
      true,
    );
    return node.form.lastChild;
  });
  await send.click();
  const message = root.locator('[data-part="error"]');
  await expect(message).toBeVisible();
  await expect(message).not.toBeEmpty();
  await expect(control).toBeFocused();
  await expect(control).toHaveAttribute('aria-invalid', 'true');
  await expect.poll(() => control.evaluate((node) => node.bubble)).toBe(false);
  return message;
}

/** Variants further down the page mount when they come near the viewport. */
async function variant({ page, example }, slug, name) {
  await showExample(page, slug);
  return example(slug).locator('[data-fui="' + name + '"]');
}

/**
 * The chosen time stands in the middle of every column, so hours and minutes read as one line. Beside
 * a month the columns have the six lines of its weeks, and the middle is the third of them.
 */
async function readsAsOneLine({ expect }, panel, times) {
  const middles = () =>
    panel.locator('[data-part="times"]').evaluateAll((lists) =>
      lists.map((list) => {
        const cell = list.querySelector('[aria-pressed="true"]');
        if (!cell) return 'nothing chosen';
        const [column, row] = [list, cell].map((node) => node.getBoundingClientRect());
        const x = Math.abs(row.left + row.width / 2 - column.left - column.width / 2);
        // On a twelve-hour clock, 11 and PM are the last cells in their columns.
        const neighbor = cell.nextElementSibling ?? cell.previousElementSibling;
        const pitch = Math.abs(neighbor.offsetTop - cell.offsetTop);
        const even = Math.round(column.height / pitch) % 2 === 0;
        const middle = column.top + column.height / 2 - (even ? pitch / 2 : 0);
        const y = Math.abs(row.top + row.height / 2 - middle);
        return Math.max(x, y) <= 1 ? Number(cell.textContent) || 'half' : 'off by ' + x + ', ' + y;
      }),
    );
  await expect.poll(async () => (await middles()).slice(0, 2)).toEqual(times);
  // AM or PM, where the clock has them.
  await expect.poll(async () => (await middles()).slice(2).every((it) => it === 'half')).toBe(true);
}

/** A picker that no example shows, in place of the page: as markup or as JSX. */
export async function mount({ page, mode }, html, scene) {
  await runScene(
    page,
    mode,
    mode === 'HTML'
      ? `import { enhance } from 'formafui';
             window.unmount?.();
             document.body.innerHTML = ${JSON.stringify(html)};
             window.unmount = enhance();`
      : `import { createRoot } from 'react-dom/client';
             import * as Forma from 'formafui/react';
             const host = document.createElement('div');
             window.unmount?.();
             document.body.replaceChildren(host);
             const root = createRoot(host);
             root.render(${scene});
             window.unmount = () => root.unmount();`,
  );
}

const inView = async ({ expect }, ...parts) => {
  for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
};

/** A picker in a modal dialog, on a page that could scroll behind it. */
async function mountInDialog(tools, html, scene) {
  const around = (inner) => `<dialog data-fui="dialog"><h2>Edit story</h2>${inner}</dialog>`;
  await mount(tools, around(html), around(scene));
  await tools.page.addStyleTag({ content: 'body { min-height: 200vh }' });
  const dialog = tools.page.locator('dialog');
  await dialog.evaluate((node) => node.showModal());
  return dialog;
}

/**
 * A picker in the middle of a form: opening its panel moves neither the field nor what is around
 * it, whether the panel goes below or above.
 */
async function staysPut(tools, html, jsx, trigger) {
  const { page, expect, assert } = tools;
  const around = (inner, center) =>
    `<main style=${center}><p>Before</p>${inner}<p>After</p></main>`;
  await mount(
    tools,
    around(html, '"display: grid; justify-items: center"'),
    around(jsx, "{{ display: 'grid', justifyItems: 'center' }}"),
  );
  const button = page.locator(trigger);
  const panel = page.locator('main [data-placement]');
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main > *, main label, main [data-fui="input"]')].map(
        (node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width, height].map(Math.round).join(' ');
        },
      ),
    );
  for (const [offset, side] of [
    [0, 'below'],
    [600, 'above'],
  ]) {
    await page.locator('main').evaluate((node, top) => (node.style.marginTop = top + 'px'), offset);
    await expect(button).toBeVisible();
    const before = await places();
    await button.click();
    await expect(panel).toHaveAttribute('data-placement', 'floating');
    assert.deepEqual(await places(), before, 'It moves what is around it');
    const [box, field, label] = await Promise.all(
      [panel, button, page.locator('main label').first()].map((part) => part.boundingBox()),
    );
    if (side === 'below') assert.ok(box.y >= field.y + field.height, 'It covers its field');
    else assert.ok(box.y + box.height <= label.y, 'It covers its label');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  }
}

/**
 * The key that an input method takes for the word it is writing, first the way of Chrome and
 * Firefox, then the way of Safari, which has ended the word by then. A picker leaves both alone.
 */
async function writeWord({ assert }, control, key = 'Enter') {
  const taken = await control.evaluate(
    (node, name) =>
      [{ isComposing: true }, { keyCode: 229 }].map((mark) => {
        const event = { key: name, ...mark, bubbles: true, cancelable: true };
        return !node.dispatchEvent(new KeyboardEvent('keydown', event));
      }),
    key,
  );
  assert.deepEqual(taken, [false, false], key + ' belongs to the input method');
}

const isValid = (control) => control.evaluate((node) => node.validity.valid);

/** An example mounts when it comes near the window, and a tall playground can keep it away. */
const inSight = (checks) =>
  Object.fromEntries(
    Object.entries(checks).map(([id, run]) => [
      id,
      async (tools) => {
        await tools.page.locator('[data-doc-example="overview"]').scrollIntoViewIfNeeded();
        await run(tools);
      },
    ]),
  );

export default inSight({
  async 'time-picker'(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="time-picker"]');
    const field = root.locator('input');
    const trigger = root.getByRole('button', { name: 'Choose time' });
    const panel = root.getByRole('dialog', { name: 'Choose time' });
    const cell = (time) => panel.locator('button[data-time="' + time + '"]');
    const group = (name) => panel.getByRole('group', { name });
    await listen(field);

    await expect(panel).toBeHidden();
    await trigger.click();
    await expect(panel).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(group('Hour').locator('[aria-pressed="true"]')).toHaveText(/^0?9$/);
    await readsAsOneLine(tools, panel, [9, 30]);
    const faces = await panel
      .locator('small, button')
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fontFamily));
    assert.equal(new Set(faces).size, 1);
    await group('Minute').locator('button', { hasText: '31' }).click();
    await expect(field).toHaveValue('09:31');
    assert.deepEqual(await heard(field), { input: 1, change: 1, native: 0 });
    // The hour may be next, so the panel stays until it is dismissed.
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Done' }).click();
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();

    // From the keys: the field opens the panel, Enter goes on from column to column.
    await field.focus();
    await page.keyboard.press('Space');
    await expect(cell('09:31').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('10:31');
    await expect(group('Minute').locator('[tabindex="0"]')).toBeFocused();
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('10:00');
    // A clock with AM and PM has one more column.
    if (await panel.isVisible()) await page.keyboard.press('Enter');
    await expect(panel).toBeHidden();
    await expect(field).toBeFocused();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(field).toBeFocused();
    assert.equal((await heard(field)).native, 0);

    // Typing is left to the browser, and an open panel goes along with it.
    await trigger.click();
    await field.evaluate((node) => node.focus());
    await typeParts(page, '11', '05');
    await expect(field).toHaveValue('11:05');
    await expect(panel).toBeVisible();
    await readsAsOneLine(tools, panel, [11, 5]);
    await panel.getByRole('button', { name: 'Clear' }).click();
    await expect(field).toHaveValue('');
    await expect(panel).toBeHidden();
    await resetForm(root);
    await expect(field).toHaveValue('09:30');

    await trigger.click();
    await panel.getByRole('button', { name: 'Clear' }).click();
    const message = await sendEmpty(tools, root, field);
    await trigger.click();
    await group('Hour').getByRole('button').first().click();
    await expect(message).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Long steps come as one list, which only has the times that the field takes.
    const slots = await variant(tools, 'appointment-slots', 'time-picker');
    const slot = slots.locator('input');
    await slots.getByRole('button', { name: 'Choose time' }).click();
    const times = slots.getByRole('dialog').locator('button[data-time]');
    assert.deepEqual(await times.evaluateAll((cells) => cells.map(({ dataset }) => dataset.time)), [
      '10:00',
      '10:15',
      '10:30',
      '10:45',
      '11:00',
    ]);
    await times.nth(3).click();
    await expect(slot).toHaveValue('10:45');
    await expect(slots.getByRole('dialog')).toBeHidden();
    assert.ok(await isValid(slot));

    // A time out of bounds is marked, and the keys start from the closest one that the field takes.
    await mount(
      tools,
      `<div data-fui="time-picker">
        <label for="opens">Opens</label>
        <input data-fui="input" id="opens" type="time" min="09:15" max="17:45" value="07:00">
      </div>`,
      '<Forma.TimePicker label="Opens" min="09:15" max="17:45" defaultValue="07:00" />',
    );
    const opens = page.getByLabel('Opens', { exact: true });
    await expect(page.getByRole('button', { name: 'Choose time' })).toBeVisible();
    await opens.focus();
    await page.keyboard.press('Alt+ArrowDown');
    const hours = page.getByRole('group', { name: 'Hour' });
    await expect(hours.locator('[aria-pressed="true"]')).toHaveText(/^0?7$/);
    await expect(hours.locator('button:focus')).toHaveText(/^0?9$/);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Minute' }).locator('button:focus')).toHaveText(
      '15',
    );
    await page.keyboard.press('Enter');
    await expect(opens).toHaveValue('09:15');
  },

  async 'datetime-picker'(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="datetime-picker"]');
    const field = root.locator('input');
    const trigger = root.getByRole('button', { name: 'Choose date and time' });
    const panel = root.getByRole('dialog', { name: 'Choose date and time' });
    const day = (date) => panel.locator('button[data-date="' + date + '"]');
    await listen(field);

    await trigger.click();
    await expect(day('2026-11-30')).toBeFocused();
    await readsAsOneLine(tools, panel, [9, 30]);
    // On a narrow screen the columns are rows under the month.
    const size = page.viewportSize();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 360, height: 800 });
    await trigger.click();
    await readsAsOneLine(tools, panel, [9, 30]);
    await page.keyboard.press('Escape');
    await page.setViewportSize(size);
    await trigger.click();
    await day('2026-11-24').click();
    await expect(field).toHaveValue('2026-11-24T09:30');
    assert.deepEqual(await heard(field), { input: 1, change: 1, native: 0 });
    // The day keeps the time, and the time keeps the day.
    await panel.getByRole('group', { name: 'Hour' }).locator('button[data-time^="10:"]').click();
    await expect(field).toHaveValue('2026-11-24T10:30');
    await panel.press('Escape');
    await expect(panel).toBeHidden();

    await field.focus();
    await page.keyboard.press('F4');
    await expect(day('2026-11-24')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('2026-11-25T10:30');
    await expect(
      panel.getByRole('group', { name: 'Hour' }).locator('[aria-pressed="true"]'),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(field).toBeFocused();
    await resetForm(root);
    await expect(field).toHaveValue('2026-11-30T09:30');

    // One day is open here, from 09:00 to 18:00.
    const slots = await variant(tools, 'release-slots', 'datetime-picker');
    await slots.getByRole('button', { name: 'Choose date and time' }).click();
    const dialog = slots.getByRole('dialog');
    await expect(dialog.locator('button[data-date]:enabled')).toHaveCount(1);
    const times = dialog.locator('button[data-time]:enabled');
    await expect(times.first()).toHaveAttribute('data-time', /09:00$/);
    await expect(times.last()).toHaveAttribute('data-time', /18:00$/);
    await times.nth(3).click();
    await expect(slots.locator('input')).toHaveValue('2027-04-12T10:30');
    assert.ok(await isValid(slots.locator('input')));

    // The units come in the language of the page, and the page can bring the other words.
    const words =
      'data-choose-label="Escolher data e hora" data-clear-label="Limpar" data-done-label="Concluir"';
    await mount(
      tools,
      `<div lang="pt-BR"><div data-fui="datetime-picker" ${words}>
        <label for="inicio">Início</label>
        <input data-fui="input" id="inicio" type="datetime-local" value="2026-11-30T17:05">
      </div></div>`,
      `<div lang="pt-BR">
        <Forma.DatetimePicker label="Início" defaultValue="2026-11-30T17:05" ${words} />
      </div>`,
    );
    await page.getByRole('button', { name: 'Escolher data e hora' }).click();
    const own = page.getByRole('dialog', { name: 'Escolher data e hora' });
    for (const name of ['Hora', 'Minuto'])
      await expect(own.getByRole('group', { name, exact: true })).toBeVisible();
    await expect(own.getByRole('button', { name: 'Concluir' })).toBeVisible();
    await own.getByRole('button', { name: 'Limpar' }).click();
    await expect(page.getByLabel('Início')).toHaveValue('');
    await staysPut(
      tools,
      `<div data-fui="datetime-picker"><div data-part="fields"><div>
        <label for="start">Start</label>
        <input data-fui="input" id="start" type="datetime-local" value="2026-11-30T17:05">
      </div></div></div>`,
      '<Forma.DatetimePicker label="Start" defaultValue="2026-11-30T17:05" />',
      '[data-part="calendar-trigger"]',
    );
  },

  async 'date-picker'(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="date-picker"]');
    const fields = root.locator('input[type="date"]');
    const panel = root.getByRole('dialog', { name: 'Choose date range' });
    const day = (date) => panel.locator('button[data-date="' + date + '"]');
    // The keys belong to the browser until the picker has mounted.
    await expect(root.getByRole('button', { name: 'Choose date range' })).toBeVisible();
    await listen(fields.first());

    await fields.first().focus();
    await page.keyboard.press('Space');
    await expect(panel).toBeVisible();
    assert.equal((await heard(fields.first())).native, 0);
    // While one end is open the range follows the pointer and changes no value.
    await day('2026-11-10').click();
    await expect(fields.nth(1)).toHaveValue('');
    await day('2026-11-13').hover();
    await expect(panel.locator('[data-in-range]')).toHaveCount(2);
    await expect(fields.nth(1)).toHaveValue('');
    await day('2026-11-13').click();
    await expect(fields.nth(1)).toHaveValue('2026-11-13');
    await expect(panel).toBeHidden();

    // Opened from the end, a day changes the end alone. One before the start moves the start, and
    // the panel waits for the end.
    await fields.nth(1).focus();
    await page.keyboard.press('Alt+ArrowDown');
    await day('2026-11-20').click();
    const run = () => fields.evaluateAll((all) => all.map(({ value }) => value));
    assert.deepEqual(await run(), ['2026-11-10', '2026-11-20']);
    await expect(panel).toBeHidden();
    await expect(fields.nth(1)).toBeFocused();
    await page.keyboard.press('Alt+ArrowDown');
    await day('2026-11-05').click();
    assert.deepEqual(await run(), ['2026-11-05', '2026-11-20']);
    await expect(panel).toBeVisible();
    await day('2026-11-12').click();
    assert.deepEqual(await run(), ['2026-11-05', '2026-11-12']);
    await expect(panel).toBeHidden();

    // In a low window the panel opens in the flow, and what is chosen comes into view with it.
    const markup = `<div data-fui="date-picker">
      <label for="day">Day</label>
      <input data-fui="input" id="day" type="date" value="2026-12-25">
    </div>`;
    const jsx = '<Forma.DatePicker label="Day" defaultValue="2026-12-25" />';
    const size = page.viewportSize();
    await page.setViewportSize({ width: 720, height: 420 });
    const low = (inner, style) => `<div style=${style}>${inner}</div>`;
    await mount(
      tools,
      low(markup, '"padding:360px 0 900px"'),
      low(jsx, '{{ padding: "360px 0 900px" }}'),
    );
    const open = page.getByRole('button', { name: 'Choose date' });
    const surface = page.getByRole('dialog', { name: 'Choose date' });
    const christmas = surface.locator('[data-date="2026-12-25"]');
    const clear = surface.getByRole('button', { name: 'Clear' });
    await open.click();
    await expect(christmas).toBeFocused();
    await inView(tools, christmas, clear);

    // In a dialog only the dialog scrolls, and Escape closes one layer at a time, also after a
    // press on plain text, which leaves focus on the dialog.
    const dialog = await mountInDialog(
      tools,
      low(markup, '"padding-top:300px"'),
      low(jsx, '{{ paddingTop: 300 }}'),
    );
    await open.click();
    await expect(christmas).toBeFocused();
    await inView(tools, christmas, clear);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await surface.getByText('December 2026').click();
    await page.keyboard.press('Escape');
    await expect(surface).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(open).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.setViewportSize(size);
    await staysPut(
      tools,
      `<div data-fui="date-picker"><div data-part="fields"><div>
        <label for="day">Day</label>
        <input data-fui="input" id="day" type="date" value="2026-12-25">
      </div></div></div>`,
      jsx,
      '[data-part="calendar-trigger"]',
    );

    // One button in the place of the field says itself that the date is missing.
    await mount(
      tools,
      `<form><div data-fui="date-picker" data-layout="button" data-label="Day">
        <div data-part="fields"><div>
          <label for="day">Day</label>
          <input data-fui="input" id="day" type="date" name="day" required>
        </div></div></div><button>Send</button></form>`,
      `<form>
        <Forma.DatePicker label="Day" name="day" layout="button" required />
        <button>Send</button>
      </form>`,
    );
    const shown = page.locator('form [data-part="trigger"]');
    await expect(shown).toBeVisible();
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator('form [data-part="error"]')).toBeVisible();
    await expect(shown).toBeFocused();
    await expect(shown).toHaveAttribute('aria-invalid', 'true');

    // Two presets can mean the same days, as today and the year to date do on 1 January.
    const same = ['First', 'Second'];
    await mount(
      tools,
      `<div data-fui="date-picker" data-layout="button" data-label="Period">
        <div data-part="fields">
          <input type="date" name="from" aria-label="From"><input type="date" name="to" aria-label="To">
        </div>
        <div data-part="presets">${same.map((name) => `<button type="button" data-preset="2027-01-01" data-end="2027-01-01">${name}</button>`).join('')}</div>
      </div>`,
      `<Forma.DatePicker layout="button" buttonLabel="Period" label="From" name="from" end={{ label: 'To', name: 'to' }}
        presets={${JSON.stringify(same.map((label) => ({ label, value: '2027-01-01', end: '2027-01-01' })))}} />`,
    );
    const period = page.locator('[data-fui="date-picker"] [data-part="trigger"]');
    for (const name of [...same].reverse()) {
      await period.click();
      await page.getByRole('dialog').getByRole('button', { name }).click();
      await expect(period).toHaveText('Period' + name);
    }
  },

  async 'color-picker'(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="color-picker"]');
    const swatch = root.locator('input[type="color"]');
    const hex = root.getByLabel('Hex color');
    const slider = (name) => root.getByRole('slider', { name });
    await expect(root.locator('[data-part="mixer-trigger"]')).toBeVisible();
    await expect(root.locator('[data-part="mixer"]')).toBeHidden();
    await listen(swatch);

    await swatch.click();
    assert.equal((await heard(swatch)).native, 0);
    await expect(slider('Saturation')).toBeFocused();
    const plane = root.locator('[data-part="plane"]');
    await plane.scrollIntoViewIfNeeded();
    const box = await plane.boundingBox();
    // The middle of the right edge is the pure hue.
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 30, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(slider('Saturation')).toHaveValue('100');
    await expect(slider('Lightness')).toHaveValue('50');
    const pure = await swatch.inputValue();
    await expect(hex).toHaveValue(pure.toUpperCase());
    await page.keyboard.press('Shift+ArrowUp');
    await expect(slider('Lightness')).toBeFocused();
    await expect(slider('Lightness')).toHaveAttribute('aria-valuetext', '60%');
    await expect(swatch).not.toHaveValue(pure);
    await swatch.click();
    await expect(plane).toBeHidden();
    await resetForm(root);
    await expect(swatch).toHaveValue('#5146b7');
    await expect(hex).toHaveValue('#5146B7');

    // Escape closes the mixer and leaves the dialog around it alone.
    const dialog = await mountInDialog(
      tools,
      `<div data-fui="color-picker">
        <label for="ink">Ink</label>
        <div data-part="color-fields">
          <input id="ink" type="color" value="#5146b7">
          <input data-fui="input" data-part="hex" aria-label="Hex color" value="#5146b7">
        </div>
      </div>`,
      '<Forma.ColorPicker label="Ink" defaultValue="#5146b7" />',
    );
    const ink = dialog.locator('input[type="color"]');
    const mixer = dialog.locator('[data-part="plane"]');
    await expect(dialog.locator('[data-part="mixer-trigger"]')).toBeVisible();
    await ink.click();
    await expect(mixer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mixer).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(ink).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await staysPut(
      tools,
      `<div data-fui="color-picker">
        <label for="ink">Ink</label>
        <div data-part="color-fields">
          <input id="ink" type="color" value="#5146b7">
          <input data-fui="input" data-part="hex" aria-label="Hex color" value="#5146b7">
        </div>
      </div>`,
      '<Forma.ColorPicker label="Ink" defaultValue="#5146b7" />',
      '[data-part="mixer-trigger"]',
    );
  },

  async pillbox(tools) {
    const { page, mode, example, expect, assert } = tools;
    const shown = example().locator('[data-fui="pillbox"] > details');
    await expect(shown.locator('[data-part="option-search"]')).toBeAttached();
    await shown.locator('summary').click();
    // The frame of an example makes room for the whole list.
    if (mode === 'HTML')
      await expect
        .poll(() =>
          shown.locator('[data-part="choices"]').evaluate((node) => {
            const { bottom } = node.getBoundingClientRect();
            return bottom <= node.ownerDocument.defaultView.innerHeight;
          }),
        )
        .toBe(true);

    const pills = shown.locator('xpath=..').locator('[data-part="pills"] button');
    const typed = shown.locator('[data-part="option-search"]');
    await expect(typed).toBeFocused();
    const count = await pills.count();
    assert.ok(count > 0);
    // An input method has letters of its own to take back while the field still looks empty.
    for (const key of ['Enter', 'Backspace']) await writeWord(tools, typed, key);
    await expect(pills).toHaveCount(count);
    await expect(typed).toBeVisible();
    await typed.press('Backspace');
    await expect(pills).toHaveCount(count - 1);

    // Opening the list and filtering it move nothing on the page.
    const rows = ['Culture', 'Nature', 'Travel'];
    const options = rows.map((label) => ({ value: label.toLowerCase(), label }));
    await mount(
      tools,
      `<main><p>Before</p><fieldset data-fui="pillbox"><legend>Topics</legend><details>
        <summary>Choose topics</summary><div data-part="choices">${rows
          .map(
            (row) =>
              `<label><input data-fui="checkbox" type="checkbox" value="${row}">${row}</label>`,
          )
          .join('')}</div></details><div data-part="pills"></div></fieldset><p>After</p></main>`,
      `<main><p>Before</p>
        <Forma.Pillbox name="topics" label="Topics" summary="Choose topics"
          options={${JSON.stringify(options)}} />
        <p>After</p></main>`,
    );
    const details = page.locator('main details');
    const search = details.locator('[data-part="option-search"]');
    await expect(search).toBeAttached();
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('main > *, main summary')].map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width, height].map(Math.round).join(' ');
        }),
      );
    const before = await places();
    // In the very next frame, not only once everything has settled.
    const next = await details.evaluate(async (node) => {
      node.querySelector('summary').click();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return document.querySelector('main > p:last-child').getBoundingClientRect().y;
    });
    assert.equal(Math.round(next), Number(before.at(-1).split(' ')[1]), 'The page jumps');
    await expect(details.getByText('Travel')).toBeVisible();
    assert.deepEqual(await places(), before, 'The list moves what is around it');
    // Measured in the same step, before an observer could put it right.
    const filtered = await search.evaluate((node) => {
      node.value = 'cul';
      node.dispatchEvent(new Event('input', { bubbles: true }));
      return document.querySelector('main > p:last-child').getBoundingClientRect().y;
    });
    assert.equal(Math.round(filtered), Math.round(next), 'Filtering moves the page for a moment');
    await expect(details.getByText('Travel')).toBeHidden();
    assert.deepEqual(await places(), before, 'Filtering moves what is around the list');
    await page.keyboard.press('Escape');
    await expect(search).toBeHidden();
    assert.deepEqual(await places(), before, 'The page stays moved');

    // Let the first arrow key land before the browser delivers the opening toggle.
    await details.evaluate(async (node) => {
      const opened = new Promise((done) => node.addEventListener('toggle', done, { once: true }));
      node.querySelector('summary').click();
      const input = node.querySelector('[data-part="option-search"]');
      input.focus();
      input.value = 'nat';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      );
      await opened;
    });
    const nature = details.getByRole('checkbox', { name: 'Nature' });
    await expect(nature).toBeFocused();
    await page.keyboard.press('Space');
    await expect(nature).toBeChecked();
  },

  async 'file-picker'(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="file-picker"]');
    const input = root.locator('input[type="file"]');
    const summary = root.locator('[data-part="summary"]');
    const rows = root.locator('[data-file-list] > li');
    const file = (name, size) => ({ name, mimeType: 'image/png', buffer: Buffer.alloc(size) });
    const names = () => input.evaluate((node) => Array.from(node.files, ({ name }) => name));

    await expect(summary).toHaveText('No files chosen');
    // The page hears of a choice once, with the files that count.
    await input.evaluate((node) => {
      node.heard = [];
      node.ownerDocument.addEventListener('change', ({ target }) => {
        if (target === node) node.heard.push(node.files.length);
      });
    });
    const heard = () => input.evaluate((node) => node.heard.splice(0));
    // The whole field is the native input, so a press anywhere opens the chooser.
    const chooser = page.waitForEvent('filechooser');
    await input.click();
    const long = 'sete-cidades-at-first-light-from-the-north-ridge-final-edit.png';
    await (await chooser).setFiles([file(long, 1500), file('pico.png', 500), file('faial.png', 0)]);
    await expect(rows).toHaveCount(3);
    await expect(summary).toHaveText('3 files, 2 kB');
    assert.deepEqual(await heard(), [3]);
    // A file that does not fit changes nothing, so the page hears nothing.
    await input.setInputFiles({
      name: 'pico.txt',
      mimeType: 'text/plain',
      buffer: Buffer.alloc(9),
    });
    await expect(root.locator('[data-part="status"]')).toContainText('pico.txt');
    await expect(rows).toHaveCount(3);
    assert.deepEqual(await heard(), []);
    // The end of a long name is never cut.
    const fits = await rows
      .first()
      .evaluate(
        (row) => row.scrollWidth <= row.clientWidth && row.textContent.includes('edit.png'),
      );
    assert.ok(fits);

    await rows.nth(1).getByRole('button', { name: 'Remove pico.png' }).focus();
    await page.keyboard.press('Enter');
    assert.deepEqual(await names(), [long, 'faial.png']);
    await expect(rows.nth(1).getByRole('button')).toBeFocused();

    // Dropped files join the others. Those in another format are named and left out.
    await input.evaluate((node) => {
      const files = new DataTransfer();
      files.items.add(new File(['a'], 'corvo.png', { type: 'image/png' }));
      files.items.add(new File(['a'], 'notes.txt', { type: 'text/plain' }));
      const send = (type) =>
        node.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: files }),
        );
      send('dragover');
      send('drop');
    });
    assert.deepEqual(await names(), [long, 'faial.png', 'corvo.png']);
    await expect(root.getByRole('status')).toHaveText('notes.txt is not in an accepted format.');
    await resetForm(root);
    await expect(rows).toHaveCount(0);
    await expect(summary).toHaveText('No files chosen');
    await expect(root.locator('[data-part="status"]')).toHaveText('');
    const message = await sendEmpty(tools, root, input);
    await input.setInputFiles([file('pico.png', 500)]);
    await expect(message).toHaveCount(0);
  },

  async select(tools) {
    const { page, example, expect, assert } = tools;
    // The label of a group is drawn on the edge of its options, in every browser.
    const label = await example()
      .locator('optgroup')
      .first()
      .evaluate((group) => getComputedStyle(group, '::before').content);
    assert.match(label, /Journal/);

    // The arrow is really painted, in the ink of the theme, or as the picture that a page sets.
    const native = example().locator('select');
    await native.scrollIntoViewIfNeeded();
    const { x, y, width, height: tall } = await native.boundingBox();
    const shot = (left) =>
      page.screenshot({ clip: { x: left, y: y + tall / 2 - 8, width: 16, height: 16 } });
    const paint = (name, value) =>
      native.evaluate((node, [name, value]) => node.style.setProperty(name, value), [name, value]);
    const blank = await shot(x + width - 56);
    const arrow = await shot(x + width - 26);
    assert.ok(!arrow.equals(blank), 'The select has no arrow');
    await paint('--fui-muted', 'red');
    const red = await shot(x + width - 26);
    assert.ok(!red.equals(arrow), 'The arrow does not follow the ink of the theme');
    await paint('--fui-select-indicator', 'linear-gradient(red, red)');
    const picture = await shot(x + width - 26);
    assert.ok(![red, blank].some((other) => picture.equals(other)), 'The picture does not show');
    for (const name of ['--fui-muted', '--fui-select-indicator'])
      await native.evaluate((node, name) => node.style.removeProperty(name), name);

    const menu = await variant(tools, 'searchable-list', 'select-menu');
    const trigger = menu.locator('[data-part="trigger"]');
    const search = menu.getByRole('combobox');
    const select = menu.locator('select');
    await select.evaluate((node) => {
      const group = node.ownerDocument.createElement('optgroup');
      group.label = 'Archive';
      group.append(new Option('Old maps', 'old-maps'), new Option('Old letters', 'old-letters'));
      node.append(group);
    });
    await trigger.click();
    await search.pressSequentially('old');
    const archive = menu.getByRole('group', { name: 'Archive' });
    await expect(archive.getByRole('option')).toHaveCount(2);
    const height = () => menu.getByRole('dialog').evaluate((node) => node.offsetHeight);
    const before = await height();
    await search.pressSequentially(' letters');
    await expect(archive.getByRole('option')).toHaveCount(1);
    if (await menu.locator('[data-placement="floating"]').count())
      assert.equal(await height(), before);
    await page.keyboard.press('Enter');
    await expect(select).toHaveValue('old-letters');
    await expect(trigger).toBeFocused();
    await menu.evaluate((node) => node.setAttribute('data-loading', ''));
    await trigger.click();
    await search.fill('zzz');
    await expect(menu.getByRole('status')).toHaveText('Loading options…');

    // The Enter that ends a word is not a choice yet.
    await menu.evaluate((node) => node.removeAttribute('data-loading'));
    await search.fill('');
    const chosen = await select.inputValue();
    await search.press('ArrowDown');
    await writeWord(tools, search);
    await expect(search).toBeVisible();
    await expect(select).toHaveValue(chosen);
    await search.press('Enter');
    await expect(search).toBeHidden();
    await expect(select).not.toHaveValue(chosen);

    // An app may ask whether the form is complete on every key. That says nothing and moves
    // nothing. Sending it does, from the first field on.
    await mount(
      tools,
      `<form>
        <label for="mail">Email</label>
        <input data-fui="input" id="mail" required>
        <div data-fui="select-menu">
          <label for="editor">Editor</label>
          <select data-fui="select" id="editor" required>
            <option value="">Choose</option>
            <option>Ana</option>
          </select>
        </div>
        <button>Save</button>
      </form>`,
      `<form>
        <Forma.FormField label="Email"><Forma.Input id="mail" required /></Forma.FormField>
        <Forma.SelectMenu label="Editor" required options={[{ value: 'Ana', label: 'Ana' }]} />
        <button>Save</button>
      </form>`,
    );
    const mail = page.locator('#mail');
    const editor = page.locator('[data-fui="select-menu"]');
    const button = editor.locator('[data-part="trigger"]');
    const problem = editor.locator('[data-part="error"]:visible');
    await expect(button).toBeVisible();
    await page.evaluate(() => {
      const form = document.querySelector('form');
      form.addEventListener('submit', (event) => event.preventDefault());
      form.addEventListener('input', () => form.checkValidity());
    });
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(problem).toHaveCount(1);
    await expect(mail).toBeFocused();
    await page.keyboard.type('ana');
    await expect(mail).toHaveValue('ana');
    await expect(mail).toBeFocused();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-invalid', 'true');
    // What is switched off has nothing to fix.
    await editor.locator('select').evaluate((node) => (node.disabled = true));
    await expect(problem).toHaveCount(0);
    await expect(button).toHaveAttribute('aria-invalid', 'false');

    // The wheel stays in a long list, also past its end, and over a short one it scrolls the page.
    const names = (count) => Array.from({ length: count }, (_, index) => 'Story ' + (index + 1));
    const story = (label, count) => `<div data-fui="select-menu">
      <label>${label}</label>
      <select aria-label="${label}">
        ${names(count).map((name) => `<option>${name}</option>`)}
      </select>
    </div>`;
    const storyJsx = (label, count) =>
      `<Forma.SelectMenu label="${label}" options={${JSON.stringify(
        names(count).map((name) => ({ value: name, label: name })),
      )}} />`;
    await mount(
      tools,
      `<div style="padding:80px 0 2400px">${story('Long', 40)}${story('Short', 2)}</div>`,
      `<div style={{ padding: '80px 0 2400px' }}>${storyJsx('Long', 40)}${storyJsx('Short', 2)}</div>`,
    );
    const wheelOver = async (index) => {
      await page.evaluate(() => scrollTo(0, 0));
      const menu = page.locator('[data-fui="select-menu"]').nth(index);
      await menu.locator('[data-part="trigger"]').click();
      const list = menu.getByRole('listbox');
      await expect(list).toBeVisible();
      const { x, y, width, height } = await list.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      for (let turn = 0; turn < 12; turn++) {
        await page.mouse.wheel(0, 300);
        await page.waitForTimeout(30);
      }
      return list;
    };
    const long = await wheelOver(0);
    await expect(long.getByRole('option').last()).toBeInViewport();
    assert.equal(await page.evaluate(() => scrollY), 0, 'The wheel left a long list');
    await page.keyboard.press('Escape');
    await wheelOver(1);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  },

  async autocomplete(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="autocomplete"]');
    const input = root.locator('input');
    const panel = root.locator('[data-part="suggestions"]');
    await expect(input).toHaveRole('combobox');
    await expect(panel).toBeAttached();
    await input.click();
    await expect(root.getByRole('option').first()).toBeVisible();
    // The frame of a preview is short. The list leaves the field in sight all the same.
    const [field, list] = [await input.boundingBox(), await panel.boundingBox()];
    assert.ok(list.y >= field.y + field.height || list.y + list.height <= field.y);
    await input.fill('zzz');
    await expect(panel).toBeHidden();
    // Suggestions can come later, or not at all.
    await root.evaluate((node) => node.setAttribute('data-loading', ''));
    await page.keyboard.type('z');
    await expect(panel.getByRole('status')).toHaveText('Loading suggestions…');
    await root.evaluate((node) => {
      node.dataset.emptyLabel = 'No island by that name';
      node.removeAttribute('data-loading');
    });
    await expect(panel.getByRole('status')).toHaveText('No island by that name');

    // The Enter that ends a word picks nothing. The next one does.
    await input.fill('a');
    await input.press('ArrowDown');
    await writeWord(tools, input);
    await expect(input).toHaveValue('a');
    await expect(panel).toBeVisible();
    await input.press('Enter');
    await expect(input).not.toHaveValue('a');
    await expect(panel).toBeHidden();
  },

  async 'phone-input'(tools) {
    const { example, expect } = tools;
    const input = example().locator('[data-fui="phone-input"] input[type="tel"]');
    await input.fill('+351 912 345 678');
    await writeWord(tools, input);
    await expect(input, 'nothing is rewritten under a word').toHaveValue('+351 912 345 678');
    await input.press('Enter');
    await expect(input, 'the code is on the button').toHaveValue('912 345 678');

    // A long code is whole on the button, also where all of it is larger.
    await input.evaluate(({ ownerDocument }) => {
      ownerDocument.documentElement.dataset.density = 'comfortable';
    });
    await input.fill('+353 1 234 5678');
    await input.press('Enter');
    const code = example().locator('[data-fui="phone-input"] [data-part="value"]').first();
    await expect(code).toHaveText('+353');
    expect(await code.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  },
});
