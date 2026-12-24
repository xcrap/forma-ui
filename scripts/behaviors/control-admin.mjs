import { showExample } from '../catalog-browser.mjs';

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  return example(slug);
}

export default {
  'action-bar': async (tools) => {
    const { expect, example } = tools;
    const form = example();
    const bar = form.locator('[data-fui="action-bar"]');
    const title = form.locator('[name="title"]');
    const cover = form.locator('[name="cover"]');
    await expect(bar).toBeHidden();
    // It has to know what the form held before it can tell a change.
    await expect(form.locator('[data-for="action-bar"]')).toBeAttached();

    await title.fill('Working the red sand');
    await expect(bar).toBeVisible();
    await expect(form.locator('[data-for="action-bar"]')).toHaveText('Unsaved changes');
    // Back to what it was by hand is no change.
    await title.fill('Working the black sand');
    await expect(bar).toBeHidden();

    await title.fill('Working the red sand');
    await cover.check();
    await title.focus();
    await bar.getByRole('button', { name: 'Discard' }).press('Enter');
    await expect(bar).toBeHidden();
    await expect(title).toHaveValue('Working the black sand');
    await expect(cover).not.toBeChecked();
    // The button with the focus is gone, so the focus is back in the form.
    await expect(title).toBeFocused();

    // After saving in the page, what is there now is the start.
    await title.fill('Working the red sand');
    await expect(bar).toBeVisible();
    await bar.evaluate((node) => node.dispatchEvent(new Event('fui:saved')));
    await expect(bar).toBeHidden();

    const table = await variant(tools, 'selected-rows');
    const actions = table.locator('[data-fui="action-bar"]');
    const rows = table.locator('tbody input');
    await expect(actions).toBeVisible();
    await expect(actions.locator('[data-part="count"]')).toHaveText('2');
    await rows.nth(2).check();
    await expect(actions.locator('[data-part="count"]')).toHaveText('3');
    await actions.getByRole('button', { name: 'Clear selection' }).click();
    await expect(actions).toBeHidden();
    await expect(rows.nth(0)).not.toBeChecked();
  },

  'filter-bar': async (tools) => {
    const { page, expect } = tools;
    const frame = await variant(tools, 'over-a-list');
    const form = frame.locator('form');
    const rows = frame.locator('tbody > tr:visible');
    const clear = form.locator('> [data-part="clear"]');
    const more = form.locator('[data-part="more"]');
    const count = more.locator('> button [data-part="count"]');
    await expect(rows).toHaveCount(3);
    await expect(clear).toBeHidden();

    // A search applies itself after a pause, and at once with Enter.
    await form.locator('[name="q"]').fill('map');
    await expect(rows).toHaveCount(1);
    await expect(clear).toBeVisible();
    await form.locator('[name="q"]').fill('harbor');
    await form.locator('[name="q"]').press('Enter');
    await expect(rows).toHaveText([/Tide tables/]);
    // The number of rows is said, and an empty table says why.
    const said = frame.locator('[data-part="footer"]').getByRole('status');
    await expect(said).toHaveText('1 story');
    await form.locator('[name="q"]').fill('nothing like this');
    await expect(said).toHaveText('0 stories');
    await expect(rows).toHaveText([/No stories found/]);
    await clear.click();
    await expect(rows).toHaveCount(3);
    await expect(clear).toBeHidden();
    await expect(form.locator('[name="q"]')).toBeFocused();

    // What is chosen in the panel waits for its button.
    await more.locator('> button').click();
    await more.locator('[name="cover"]').check();
    await expect(rows).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(more.locator('[name="cover"]')).not.toBeChecked();
    await more.locator('> button').click();
    await more.locator('[name="photos"]').check();
    await more.getByRole('button', { name: 'Show stories' }).click();
    await expect(rows).toHaveCount(2);
    await expect(count).toHaveText('1');
    await expect(more.locator('[data-part="surface"]')).toBeHidden();
    // The button that empties the panel is gone after it, so the focus goes to the first filter.
    await more.locator('> button').click();
    await more.locator('[data-part="clear"]').press('Enter');
    await expect(more.locator('[data-part="clear"]')).toBeHidden();
    await expect(more.locator('[name="photos"]')).not.toBeChecked();
    await expect(more.locator('[name="cover"]')).toBeFocused();
  },
};
