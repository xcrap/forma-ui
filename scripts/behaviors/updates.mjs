import { showExample } from '../catalog-browser.mjs';
import { mount } from './pickers.mjs';
import { plain } from './standards.mjs';

// A change to one part of a mounted control must not leave the rest with stale state.
export const fixture = ['composer', 'select'];
export default {
  async checkbox({ page, example, expect, assert }) {
    // A browser can suspend animation frames in an offscreen preview.
    await showExample(page, 'overview');
    const group = example().locator('[data-fui="checkbox-group"]');
    await expect(group.locator('[data-select-all]')).toHaveJSProperty('indeterminate', true);
    const states = await group.evaluate(async (root) => {
      const [all, ...boxes] = root.querySelectorAll('input');
      const states = [];
      let changes = 0;
      const observer = new MutationObserver((records) => {
        changes += records.length;
        // Break a loop before it can starve the next frame and hang the entire browser check.
        if (changes > 10) {
          observer.disconnect();
          root.disabled = boxes[0].disabled = false;
          root.append(boxes[0]);
        }
      });
      observer.observe(all, { attributeFilter: ['disabled'] });
      const frame = async () => {
        await new Promise((done) => requestAnimationFrame(done));
        if (changes > 10) throw new Error('Select All did not stop writing disabled');
        states.push([all.matches(':disabled'), all.checked, all.indeterminate, changes]);
      };
      for (const box of boxes) box.disabled = true;
      await frame();
      boxes[0].disabled = false;
      await frame();
      root.disabled = true;
      await frame();
      root.disabled = false;
      await frame();
      for (const box of boxes) box.remove();
      await frame();
      await frame();
      root.append(boxes[0]);
      await frame();
      observer.disconnect();
      return states;
    });
    assert.deepEqual(states, [
      [true, false, false, 1],
      [false, true, false, 2],
      // Disabling the fieldset leaves the selection alone and needs no attribute writes.
      [true, true, false, 2],
      [false, true, false, 2],
      [true, false, false, 3],
      [true, false, false, 3],
      [false, true, false, 4],
    ]);
  },

  async dropdown({ page, example, expect }) {
    await showExample(page, 'nested-menus');
    const root = example('nested-menus').locator('#story-menu');
    const trigger = root.locator(':scope > button');
    const panel = root.locator('[data-part="panel"]');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await root.evaluate((node) => {
      node.chosen = [];
      node.addEventListener('fui:dropdown-select', ({ detail }) => node.chosen.push(detail.value));
      node.saved = node.querySelector('[data-part="panel"]');
      node.saved.remove();
    });
    await root.evaluate((node) => node.append(node.saved.cloneNode(true)));
    await trigger.press('ArrowDown');
    await expect(panel.locator('[data-value="edit"]')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(panel.locator('[data-value="copy"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(trigger).toBeFocused();
    expect(await root.evaluate((node) => node.chosen)).toEqual(['copy']);

    await panel.evaluate((node) => node.replaceWith(node.cloneNode(true)));
    await trigger.click();
    const row = panel.locator('[data-value="edit"]');
    await row.hover();
    await expect(row).toBeFocused();
    await row.click();
    await expect(panel).toBeHidden();
    expect(await root.evaluate((node) => node.chosen)).toEqual(['copy', 'edit']);
  },

  async calendar({ page, example, expect }) {
    const root = example().locator('[data-fui="calendar"]');
    const title = root.locator('[data-part="month-title"]');
    const stop = root.locator('[data-date][tabindex="0"]');
    await expect(title).toBeVisible();
    for (const [from, year, last] of [
      ['2028-01-31', 2028, 29],
      ['2029-01-31', 2029, 28],
      ['2028-02-29', 2029, 28],
    ]) {
      await root.locator('input').evaluate((input, from) => {
        input.value = from;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, from);
      await title.press('Enter');
      if (from.endsWith('02-29')) {
        await root.locator('[data-unit="year"] [data-time="2029"]').press('Enter');
        await page.keyboard.press('Enter');
      } else await root.locator('[data-unit="month"] [data-time="' + year + '-02"]').press('Enter');
      await expect(stop).toHaveAttribute('data-date', year + '-02-' + last);
      await expect(stop).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(stop).toHaveAttribute('data-date', year + '-03-01');
      await expect(stop).toBeFocused();
    }
  },

  async 'date-picker'({ page, example, expect }) {
    await showExample(page, 'report-period');
    const root = example('report-period').locator('[data-fui="date-picker"]');
    const trigger = root.locator('[data-part="trigger"]');
    const panel = root.locator('[data-part="date-surface"]');
    const fields = root.locator('input[type="date"]');
    const values = () => fields.evaluateAll((inputs) => inputs.map((input) => input.value));
    const dates = ['2026-11-25', '2026-11-28'];
    await expect(trigger).toBeVisible();
    await fields.evaluateAll((inputs, dates) => {
      inputs.forEach((input, i) => (input.value = dates[i]));
      inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
    }, dates);
    // A locked date is never written. The free one can still be chosen, alone.
    const set = (index, lock, on) =>
      fields.nth(index).evaluate((input, [lock, on]) => (input[lock] = on), [lock, on]);
    const reset = (index, lock) =>
      fields.evaluateAll(
        (inputs, [dates, index, lock]) => {
          inputs[index][lock] = false;
          inputs.forEach((input, i) => (input.value = dates[i]));
          inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
        },
        [dates, index, lock],
      );
    for (const lock of ['readOnly', 'disabled']) {
      for (const [index, action, after] of [
        [1, '[data-date="2026-11-10"]', ['2026-11-10', dates[1]]],
        [0, '[data-date="2026-11-30"]', [dates[0], '2026-11-30']],
        // The two together would run backwards.
        [1, '[data-date="2026-11-30"]', dates],
        [0, '[data-date="2026-11-10"]', dates],
        [1, '[data-part="clear"]', ['', dates[1]]],
        [0, '[data-part="clear"]', [dates[0], '']],
        // A preset is about both.
        [1, '[data-preset="last-7"]', dates],
      ]) {
        await trigger.click();
        await expect(panel).toBeVisible();
        // Lock and press in the same task, before the observer can draw the picker again.
        await panel.evaluate(
          (node, [index, lock, action]) => {
            node.closest('[data-fui="date-picker"]').querySelectorAll('input')[index][lock] = true;
            node.querySelector(action).click();
          },
          [index, lock, action],
        );
        await expect.poll(values, { message: lock + ' ' + index + ' ' + action }).toEqual(after);
        await expect(trigger).toBeEnabled();
        await expect(panel.locator('[data-preset="last-7"]')).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await reset(index, lock);
        await expect(panel.locator('[data-preset="last-7"]')).toBeEnabled();
      }
      // With both of them locked there is nothing to choose.
      await trigger.click();
      for (const index of [0, 1]) await set(index, lock, true);
      await expect(trigger).toBeDisabled();
      await expect(panel).toBeHidden();
      for (const index of [0, 1]) await reset(index, lock);
      await expect(trigger).toBeEnabled();
    }
    await trigger.click();
    await panel.locator('[data-date="2026-11-10"]').click();
    await panel.locator('[data-date="2026-11-20"]').click();
    expect(await values()).toEqual(['2026-11-10', '2026-11-20']);

    // The first write can lock the second field before a preset finishes.
    await trigger.click();
    await fields.evaluateAll(([start, end]) => {
      start.addEventListener('input', () => (end.readOnly = true), { once: true });
    });
    await panel.locator('[data-preset="year-to-date"]').click();
    await expect(panel.locator('[data-preset="year-to-date"]')).toBeDisabled();
    await expect(fields.last()).toHaveValue('2026-11-20');
    await checkWaiting(page, expect);
  },

  async composer(tools) {
    const { page, expect } = tools;
    // Without a way to stop it, the button that sends says that it is working.
    await mount(
      tools,
      `<form data-fui="composer"><textarea data-part="message" aria-label="Note">Hello</textarea>
        <button type="submit" data-fui="button">Send</button></form>`,
      `<Forma.Composer label="Note" onSend={() => new Promise((done) => (window.answer = done))} />`,
    );
    const root = page.locator('[data-fui="composer"]');
    const send = root.locator('[type="submit"]');
    await expect(send).not.toHaveAttribute('aria-busy', 'true');
    if (tools.mode === 'HTML') await root.evaluate((node) => (node.dataset.busy = ''));
    else {
      await root.getByRole('textbox').fill('Hello');
      await send.click();
    }
    await expect(send).toHaveAttribute('aria-busy', 'true');
    await expect(send).toHaveAttribute('aria-disabled', 'true');
    if (tools.mode === 'HTML') await root.evaluate((node) => delete node.dataset.busy);
    else await page.evaluate(() => window.answer());
    await expect(send).not.toHaveAttribute('aria-busy');
    await expect(send).not.toHaveAttribute('aria-disabled');
  },

  select: Object.assign(checkSavedPage, { modes: ['HTML'] }),
};

/** A visit has no end before it has a start: the page opens the second date after the first. */
async function checkWaiting(page, expect) {
  const context = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 390, height: 800 },
      hasTouch: true,
      isMobile: true,
    });
  try {
    const phone = await context.newPage();
    for (const layout of ['', 'data-layout="button" data-label="Stay"']) {
      await plain(
        phone,
        `<div data-fui="date-picker" ${layout} data-month="2027-03"><label for="from">Arrival</label>
          <div data-part="control"><input type="date" id="from" name="from" min="2027-03-02">
          <input type="date" name="to" aria-label="Departure" disabled></div></div>
          <script>
            const [from, to] = document.querySelectorAll('input');
            from.addEventListener('input', () => (to.disabled = !from.value));
          </script>`,
        { origin: new URL(page.url()).origin },
      );
      const panel = phone.locator('[data-part="date-surface"]');
      if (layout) await phone.locator('[data-part="trigger"]').tap();
      else await phone.locator('#from').tap();
      await expect(panel).toBeVisible();
      await panel.locator('[data-date="2027-03-10"]').tap();
      // The second one is free by now, and is chosen in the same panel.
      await expect(panel).toBeVisible();
      await panel.locator('[data-date="2027-03-13"]').tap();
      await expect(panel).toBeHidden();
      const sent = () =>
        phone.locator('input').evaluateAll((inputs) => inputs.map(({ value }) => value));
      expect(await sent()).toEqual(['2027-03-10', '2027-03-13']);
    }
  } finally {
    await context.close();
  }
}

/** Turbo and htmx keep a copy of the page, with what the scripts have made of it. */
async function checkSavedPage({ page, expect }) {
  const options = '<option value="a">Autumn</option><option value="b">Winter</option>';
  await plain(
    page,
    `<form>
      <div data-fui="field"><label for="one">Issue</label>
        <div data-fui="select-menu"><select id="one" name="one">${options}</select></div></div>
      <p><label for="two">Section</label></p>
      <div data-fui="select-menu"><select id="two" name="two">${options}</select></div>
      <label>Desk <span data-fui="select-menu"><select name="three">${options}</select></span></label>
      <div data-fui="select-menu"><label for="four">Page</label>
        <select id="four" name="four">${options}</select></div>
    </form>`,
  );
  const labels = () =>
    page.locator('label').evaluateAll((all) => all.map((label) => label.htmlFor.split('-').at(-1)));
  for (let visit = 0; visit < 3; visit++) {
    for (const name of ['Issue', 'Section', 'Desk', 'Page']) {
      const button = page.getByRole('button', { name });
      await expect(button, name + ', visit ' + visit).toBeVisible();
      await expect(button).toHaveCount(1);
      await button.click();
      const list = page.getByRole('listbox', { name });
      await list.getByRole('option', { name: visit % 2 ? 'Autumn' : 'Winter' }).click();
      await expect(list).toBeHidden();
      await expect(button).toContainText(visit % 2 ? 'Autumn' : 'Winter');
    }
    expect(await labels()).toEqual(Array(4).fill('trigger'));
    await page.evaluate(() => {
      const copy = document.body.cloneNode(true);
      // What was chosen is not part of a copy.
      document.body.replaceWith(copy);
    });
  }
  await expect(page.getByRole('button', { name: 'Issue' })).toBeVisible();
}
