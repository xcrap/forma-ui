import { showExample } from '../catalog-browser.mjs';

// A change to one part of a mounted control must not leave the rest with stale state.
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
    for (const lock of ['readOnly', 'disabled']) {
      for (const action of [
        '[data-date="2026-11-10"]',
        '[data-part="clear"]',
        '[data-preset="last-7"]',
      ]) {
        await trigger.click();
        await expect(panel).toBeVisible();
        // Lock and press in the same task, before the observer can close the picker.
        await panel.evaluate(
          (node, [lock, action]) => {
            node.closest('[data-fui="date-picker"]').querySelectorAll('input')[1][lock] = true;
            node.querySelector(action).click();
          },
          [lock, action],
        );
        await expect(trigger).toBeDisabled();
        await expect(panel).toBeHidden();
        await expect(panel.locator('[data-preset="last-7"]')).toBeDisabled();
        expect(await values()).toEqual(dates);
        await fields.last().evaluate((input, lock) => (input[lock] = false), lock);
        await expect(trigger).toBeEnabled();
      }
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
    await expect(trigger).toBeDisabled();
    await expect(fields.last()).toHaveValue('2026-11-20');
  },
};
