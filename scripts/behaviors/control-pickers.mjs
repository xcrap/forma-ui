// What the newer options of the pickers, the upload, the composer and the editor promise: nights that
// are taken, the years for a birth date, presets that count from today, a color with its opacity,
// files in an order, names in a message, and an editor that knows how long a text can be.

import { showExample } from '../catalog-browser.mjs';
import { engine } from '../engine.mjs';

/**
 * Firefox has a calendar button of its own in every native date, and only the color of the field
 * reaches it. A field that cannot be changed has none, so the room for ours is all there.
 */
async function noButtonOfFirefox({ assert, page }, input) {
  const paint = () =>
    input.evaluate((element) => {
      const { color, webkitTextFillColor: text, paddingRight } = getComputedStyle(element);
      return { button: color, text, room: parseFloat(paddingRight) };
    });
  const { button, text, room } = await paint();
  assert.equal(button, 'rgba(0, 0, 0, 0)', 'the button of Firefox is out of sight');
  assert.notEqual(text, button, 'and the date is not');
  // High contrast gives a color back to everything that does not refuse it.
  await page.emulateMedia({ forcedColors: 'active' });
  const contrast = await paint();
  await page.emulateMedia({ forcedColors: 'none' });
  assert.equal(contrast.button, button, 'nor in high contrast');
  assert.notEqual(contrast.text, button, 'and there the date is not either');
  const last = input.locator('xpath=../..').locator('input').last();
  const locked = await last.evaluate((element) => {
    const open = parseFloat(getComputedStyle(element).paddingRight);
    element.readOnly = true;
    const locked = parseFloat(getComputedStyle(element).paddingRight);
    element.readOnly = false;
    return locked - open;
  });
  assert.ok(room < 20 && locked > 10, 'a locked field has room for ours: ' + locked);
}

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug, id) {
  await showExample(page, slug);
  return example(slug)
    .locator('[data-fui="' + id + '"]')
    .first();
}
const part = (root, name) => root.locator('[data-part="' + name + '"]');
const day = (root, date) => root.locator('[data-date="' + date + '"]:visible').first();
/** The day that is `offset` days from now, as a date field writes it. */
const fromToday = (offset) => {
  const now = new Date();
  now.setDate(now.getDate() + offset);
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((figure) => String(figure).padStart(2, '0'))
    .join('-');
};
const picture = (name) => ({ name, mimeType: 'image/png', buffer: Buffer.alloc(12) });

export default {
  calendar: async (tools) => {
    const { expect, page } = tools;
    const root = await variant(tools, 'island-stay', 'calendar');
    const [arrive, leave] = [root.locator('input').first(), root.locator('input').last()];
    const status = part(root, 'range-status');
    await expect(part(root, 'pane').filter({ visible: true })).toHaveCount(2);
    await expect(status).toContainText('5 nights');

    // A day that is taken says why, and stays unchosen.
    await day(root, '2027-05-11').click({ force: true });
    await expect(status).toContainText('Taken');
    await expect(arrive).toHaveValue('2027-05-14');

    // A stay ends on the morning of a taken night, and never runs across one.
    await day(root, '2027-05-25').click();
    await day(root, '2027-05-28').click();
    await expect(arrive).toHaveValue('2027-05-25');
    await expect(leave).toHaveValue('2027-05-28');
    await expect(status).toContainText('3 nights');
    await day(root, '2027-05-25').click();
    await day(root, '2027-06-05').click();
    await expect(arrive).toHaveValue('2027-06-05');
    await expect(leave).toHaveValue('');

    // The name of the month opens every other one, by keyboard as well.
    const title = part(root, 'month-title');
    await title.press('Enter');
    await expect(part(root, 'jump')).toBeVisible();
    await expect(root.locator('[data-unit="year"] [aria-pressed="true"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(part(root, 'jump')).toBeHidden();
    await expect(title).toBeFocused();
    await title.click();
    await root.locator('[data-unit="month"] button').nth(8).click();
    await expect(title).toHaveText('September 2027');

    // The name of a day starts with what it shows, so it can be said aloud as it is read.
    const prices = await variant(tools, 'crossing-prices', 'calendar');
    await expect(day(prices, '2027-06-12')).toHaveAccessibleName(
      /^12 €48, .+ 2027, Horta to Velas, weekend$/,
    );
  },

  'date-picker': async (tools) => {
    const { expect, page } = tools;
    const born = await variant(tools, 'date-of-birth', 'date-picker');
    await born.getByRole('button').last().click();
    await born.locator('[data-unit="year"] button', { hasText: '1984' }).click();
    await born.locator('[data-unit="month"] button').nth(2).click();
    await day(born, '1984-03-09').click();
    await expect(born.locator('input')).toHaveValue('1984-03-09');

    // One button, with the days in words. Its presets count from today.
    const period = await variant(tools, 'report-period', 'date-picker');
    const trigger = part(period, 'trigger');
    await expect(trigger).toHaveText('PeriodAll time');
    await trigger.click();
    await part(period, 'date-surface').getByRole('button', { name: 'Last 7 days' }).click();
    await expect(period.locator('input').first()).toHaveValue(fromToday(-6));
    await expect(period.locator('input').last()).toHaveValue(fromToday(0));
    await expect(trigger).toHaveText('PeriodLast 7 days');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('data-active', '');
    await trigger.click();
    await part(period, 'clear').click();
    await expect(trigger).toHaveText('PeriodAll time');
    await trigger.click();
    await part(period, 'date-surface').getByRole('button', { name: 'Year to date' }).click();
    await expect(period.locator('input').first()).toHaveValue(/-01-01$/);
    await expect(trigger).toHaveText('PeriodYear to date');

    // A stay has a shortest and a longest length, and says so while its end is open.
    const stay = await variant(tools, 'guesthouse-stay', 'date-picker');
    const [arrive, leave] = [stay.locator('input').first(), stay.locator('input').last()];
    if (engine === 'firefox') await noButtonOfFirefox(tools, arrive);
    await part(stay, 'calendar-trigger').click();
    await expect(part(stay, 'range-status')).toContainText('4 nights');
    await day(stay, '2027-07-12').click();
    await expect(part(stay, 'range-status')).toHaveText('Choose 2 to 14 nights');
    await expect(day(stay, '2027-07-13')).toHaveAttribute('aria-disabled', 'true');
    await expect(day(stay, '2027-07-27')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Escape');
    await expect(arrive).toHaveValue('2027-07-05');
    await expect(leave).toHaveValue('2027-07-09');
  },

  'color-picker': async (tools) => {
    const { expect, page } = tools;
    const root = await variant(tools, 'caption-color', 'color-picker');
    const value = part(root, 'hex');
    const opacity = part(root, 'alpha');
    await expect(value).toHaveValue('#1F4D3CE6');
    await opacity.press('Home');
    await expect(value).toHaveValue('#1F4D3C00');

    // Every notation that CSS knows can be typed, with or without an opacity.
    await value.fill('teal');
    await value.press('Tab');
    await expect(value).toHaveValue('#008080');
    await expect(opacity).toHaveValue('100');
    // 4.77, and never rounded up.
    await expect(part(root, 'contrast')).toContainText('4.7:1');
    await value.fill('no color');
    await value.press('Tab');
    await expect.poll(() => value.evaluate((node) => node.checkValidity())).toBe(false);

    await part(root, 'mixer-trigger').click();
    await expect(part(root, 'plane')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(part(root, 'plane')).toBeHidden();
    await expect(part(root, 'mixer-trigger')).toBeFocused();
  },

  'file-upload': async (tools) => {
    const { assert, expect, page } = tools;
    const root = await variant(tools, 'photo-grid', 'file-upload');
    const tiles = part(root, 'files').locator('li');
    const order = () =>
      root.locator('input[name="order"]').evaluateAll((all) => all.map(({ value }) => value));
    await expect(tiles).toHaveCount(3);
    await expect(tiles.first()).toHaveAttribute('data-badge', 'Cover');

    // The handle takes the arrow keys. The form sends the order, and the first one is the cover.
    const handle = part(tiles.nth(1), 'handle');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(order).toEqual(['sunset', 'horizon', 'dusk']);
    await expect(tiles.first()).toHaveAttribute('data-badge', 'Cover');
    await expect(part(tiles.first(), 'handle')).toBeFocused();

    // New files join the ones that are there, up to the limit.
    const input = root.locator('input[type="file"]');
    await input.evaluate((node) => {
      node.heard = [];
      node.ownerDocument.addEventListener('change', ({ target }) => {
        if (target === node) node.heard.push(node.files.length);
      });
    });
    await input.setInputFiles([picture('one.png'), picture('two.png')]);
    await input.setInputFiles([picture('three.png'), picture('four.png'), picture('five.png')]);
    await input.setInputFiles([picture('six.png')]);
    await expect(tiles).toHaveCount(8);
    await expect(part(root, 'status')).toContainText('six.png');
    const names = await input.evaluate((node) => Array.from(node.files, ({ name }) => name));
    assert.deepEqual(names, ['one.png', 'two.png', 'three.png', 'four.png', 'five.png']);
    // The page hears of each choice once, with all the files, and not of the one that was too many.
    assert.deepEqual(await input.evaluate((node) => node.heard), [2, 5]);
    // A stored video can become the cover without opening the menu or dragging it.
    const media = await variant(tools, 'media-cover', 'file-upload');
    const chosen = media.locator('[data-kind="video"]');
    await expect(chosen.getByRole('img', { name: 'Video, 0:06' })).toBeVisible();
    const make = chosen.getByRole('button', { name: 'Make cover Crossing.webm' });
    await make.focus();
    await expect(make).toHaveCSS('opacity', '1');
    await page.keyboard.press('Enter');
    const cover = chosen.getByRole('button', { name: 'Cover Crossing.webm' });
    await expect(cover).toBeFocused();
    await expect(cover).toHaveAttribute('aria-disabled', 'true');
    await expect(cover).toHaveAttribute('tabindex', '-1');
    await expect(part(media, 'status')).toContainText('Crossing.webm is now 1 of 3.');
    await expect(part(media, 'files').locator('li').first()).toHaveAttribute(
      'data-value',
      'crossing',
    );
    await expect(media.locator('input[name="order"]').first()).toHaveValue('crossing');
    // Ordinary sorting gives the same badge to the new first item.
    await part(chosen, 'handle').press('End');
    await expect(part(media, 'first')).toHaveText(['Cover', 'Make cover', 'Make cover']);
    await expect(chosen.getByRole('button', { name: 'Make cover Crossing.webm' })).toBeEnabled();
  },

  composer: async (tools) => {
    const { expect, page, example } = tools;
    const root = await variant(tools, 'internal-note', 'composer');
    const message = part(root, 'message');
    await message.click();
    await message.pressSequentially('Ask @joao');
    await expect(root.getByRole('option')).toHaveText(['João CostaPhotography']);
    await page.keyboard.press('Enter');
    await expect(message).toHaveValue('Ask @João Costa ');
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(example('internal-note').getByRole('status')).toContainText('Ask @João Costa');

    // While a message is on its way, the way to stop it takes the place and the focus of Send.
    const send = root.locator('[type="submit"]');
    await root.evaluate((node) => {
      const stop = node.ownerDocument.createElement('button');
      Object.assign(stop, { type: 'button', hidden: true });
      stop.dataset.part = 'stop';
      stop.setAttribute('aria-label', 'Stop');
      node.querySelector('[type="submit"]').after(stop);
      node.addEventListener('fui:stop', () => node.removeAttribute('data-busy'));
    });
    await message.fill('One more');
    await send.focus();
    await root.evaluate((node) => node.setAttribute('data-busy', ''));
    await expect(part(root, 'stop')).toBeFocused();
    await expect(send).toBeHidden();
    await part(root, 'stop').press('Enter');
    await expect(send).toBeFocused();
  },

  editor: async (tools) => {
    const { expect, page } = tools;
    const summary = await variant(tools, 'character-limit', 'editor');
    const text = part(summary, 'document');
    await expect(text).toHaveClass(/ProseMirror/);
    await text.click();
    await page.keyboard.press('ControlOrMeta+a');
    // Typing stops at the limit, and what is pasted is cut there.
    await text.evaluate((node) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', 'ferry '.repeat(40));
      node.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
      );
    });
    await expect(part(summary, 'character-count')).toHaveText('160 / 160');

    // The tools come with a selection. An address becomes a link, and a script never does.
    const story = await variant(tools, 'bubble-toolbar', 'editor');
    const toolbar = part(story, 'toolbar');
    await expect(part(story, 'document')).toHaveClass(/ProseMirror/);
    await expect(toolbar).toBeHidden();
    await story
      .locator('p')
      .first()
      .dblclick({ position: { x: 14, y: 12 } });
    await expect(toolbar).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await page.keyboard.type('javascript:alert(1)');
    await page.keyboard.press('Enter');
    await expect(story.locator('p a')).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('islandjournal.example');
    await page.keyboard.press('Enter');
    await expect(story.locator('p a')).toHaveAttribute('href', 'https://islandjournal.example');

    // A slash in an empty paragraph lists what can go there.
    await story.locator('p').last().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('/he');
    await expect(story.getByRole('option').first()).toHaveText('Heading');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Night ferry');
    await expect(story.locator('h2')).toHaveText('Night ferry');
  },
};
