import assert from 'node:assert/strict';
import { addressOf } from '../../catalog/addresses.ts';
import { expect } from '../patience.mjs';
import { keepCopies } from './files.mjs';
import { storage } from './promptdeck-storage.mjs';

const home = 'examples/react/promptdeck/';
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const navigate = (page, name) => page.getByRole('navigation').getByRole('link', { name });

async function library({ open, origin }) {
  const page = await open(home, { reducedMotion: 'reduce' }, [keepCopies]);
  const unexpected = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!url.protocol.startsWith('http')) return;
    if (url.origin !== origin || request.method() !== 'GET' || /\/(api|auth)\//.test(url.pathname))
      unexpected.push(request.url());
  });
  const click = (name) => button(page, name).click();
  const field = (name) => page.getByLabel(name, { exact: true });
  const cards = page.getByRole('article');
  const dialog = page.getByRole('dialog');
  const title = 'Harbour studies';
  const body = 'Frame the boat between the two headlands.';
  await expect(button(page, 'Alpine Dreamscape')).toBeVisible();
  await click('New prompt');
  await field('Title').fill(title);
  await field('Prompt').fill(body);
  await field('Notes').fill('Indigo hour');
  await page.getByRole('button', { name: /Category Uncategorized/ }).click();
  await page.getByRole('option', { name: '+ New category' }).click();
  await field('Name').fill('Island journal');
  await click('Create category');
  await expect(page.getByRole('button', { name: /Category Island journal/ })).toBeVisible();
  const labels = page.getByRole('combobox', { name: 'Labels' });
  await labels.fill('headlands');
  await labels.press('Enter');
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  await page
    .locator('input[type=file]')
    .setInputFiles(
      ['first.png', 'cover.png'].map((name) => ({ name, mimeType: 'image/png', buffer })),
    );
  await click('Make cover cover.png');
  await expect(button(page, 'Cover cover.png')).toBeVisible();
  await click('Save prompt');
  await click('Favorite ' + title);
  await expect(button(page, 'Unfavorite ' + title)).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.reload();

  await navigate(page, /^Favorites/).click();
  await expect(button(page, 'Unfavorite ' + title)).toBeVisible();
  await navigate(page, /^Island journal/).click();
  await expect(cards).toHaveCount(1);
  await navigate(page, 'headlands').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('#headlands');
  await navigate(page, /^All prompts/).click();
  // Notes are searchable but stay out of the text copied to the clipboard.
  await field('Search prompts').fill('INDIGO HOUR');
  await expect(cards).toHaveCount(1);
  await button(cards, 'Copy prompt').click();
  await expect.poll(() => page.evaluate(() => window.copied)).toBe(body);
  await expect(dialog).toHaveCount(0);

  // The cover and text open the viewer. The title alone must not behave like a link.
  await page.mouse.move(0, 0);
  const background = await cards.evaluate((card) => getComputedStyle(card).backgroundColor);
  const cover = { position: { x: 30, y: 30 } };
  await cards.hover(cover);
  await expect(cards).not.toHaveCSS('background-color', background);
  await expect(cards).toHaveCSS('box-shadow', 'none');
  await expect(cards).toHaveCSS('transform', 'none');
  const heading = cards.getByRole('heading', { name: title });
  await expect(heading).toHaveCSS('text-decoration-line', 'none');
  await expect(heading.locator('a, button')).toHaveCount(0);
  await cards.click(cover);
  await expect(dialog).toContainText('Indigo hour');
  await expect(dialog.locator('img[alt="cover.png"]')).toHaveJSProperty('naturalWidth', 1);
  await click('Edit');
  await field('Notes').fill('Blue hour');
  await click('Save changes');
  await click('Options for ' + title);
  await expect(dialog).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
  await expect(button(page, title)).toHaveCount(0);
  await navigate(page, 'Trash').click();
  await button(cards.filter({ hasText: title }), 'Restore').click();
  await expect(button(page, title)).toHaveCount(0);
  await page.reload();
  await button(page, title).press('Enter');
  await expect(dialog).toContainText('Blue hour');
  await expect(dialog.locator('img[alt="cover.png"]')).toHaveJSProperty('naturalWidth', 1);
  assert.deepEqual(unexpected, [], 'Prompts and attachments stay in the browser');

  // The showcase thumbnail shares an origin with the editor but never shows a visitor's work.
  await page.goto(origin + addressOf('showcase'));
  const link = page.locator('.show h2 a', { hasText: 'Promptdeck' });
  await expect(link).toHaveAttribute('href', '/' + home);
  await link.scrollIntoViewIfNeeded();
  const preview = page.frameLocator('iframe[aria-label="Promptdeck"]').locator('.cards');
  await expect(preview).toContainText('Alpine Dreamscape');
  await expect(preview).not.toContainText(title);
  await expect(
    page
      .frameLocator('iframe[aria-label="Promptdeck"]')
      .getByText('Browser storage is blocked.', { exact: false }),
  ).toHaveCount(0);

  await link.click();
  await expect(button(page, title)).toBeVisible();
  await navigate(page, 'Settings').click();
  await click('Reset demo');
  await button(page.getByRole('alertdialog'), 'Reset demo').click();
  await expect(cards).toHaveCount(12);
  await page.reload();
  await expect(cards).toHaveCount(12);
  await expect(button(page, title)).toHaveCount(0);
  await expect(navigate(page, /^Island journal/)).toHaveCount(0);
}

// Posters and gallery navigation work even when the browser cannot decode the sample clip.
async function media(page) {
  const prompt = button(page, 'Tokyo After Dark');
  const cover = page
    .getByRole('article')
    .filter({ has: prompt })
    .locator('[data-part="cover"] img');
  await expect.poll(() => cover.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  const poster = await cover.getAttribute('src');
  await prompt.click();
  const play = page.getByRole('link', { name: 'Play city.mp4' });
  await expect(play.locator('img')).toHaveAttribute('src', poster);
  await button(page, 'neon.jpg').click();
  await expect(page.getByAltText('neon.jpg')).toBeVisible();
  await button(page, 'city.mp4').click();
  await play.click();
  const gallery = page.getByRole('dialog', { name: 'Gallery' });
  await expect(gallery).toBeVisible();
  await expect(
    gallery.locator('[data-part="slide"][data-kind="video"]:not([inert])'),
  ).toBeVisible();
  await expect(page.locator('video[controls]')).toHaveCount(0);
  await button(gallery, 'Next').click();
  await expect(gallery.getByRole('link', { name: 'Download' })).toHaveAttribute(
    'download',
    'neon.jpg',
  );
}

async function layouts({ open }) {
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const page = await open(home, { reducedMotion: 'reduce' });
  await expect(button(page, 'Brand Voice Architect')).toBeVisible();
  for (const [width, count] of [
    [1440, 4],
    [1920, 5],
    [2560, 6],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('navigation')).toBeVisible();
    await checkColumns(page, count);
  }
  await media(page);
  const small = await open(home, { ...phone, reducedMotion: 'reduce' });
  await expect(button(small, 'Alpine Dreamscape')).toBeVisible();
  await checkColumns(small, 1);
  await button(small, 'Toggle navigation').tap();
  await navigate(small, /^Favorites/).tap();
  await expect(small.getByRole('heading', { level: 1 })).toHaveText('Favorites');
  await button(small, 'Alpine Dreamscape').tap();
  await expect(small.getByRole('dialog')).toBeVisible();
  const plain = await open(home, { ...phone, javaScriptEnabled: false });
  await expect(plain.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(button(plain, 'New prompt')).toHaveCount(0);
}

// Count the cards in the first row with the navigation in its usual place.
async function checkColumns(page, count) {
  const grid = page.locator('.cards.grid');
  await expect(grid).toHaveCSS('row-gap', '24px');
  await expect(grid).toHaveCSS('column-gap', '24px');
  const columns = await page
    .getByRole('article')
    .evaluateAll((cards) => cards.filter((card) => card.offsetTop === cards[0].offsetTop).length);
  assert.equal(columns, count, 'Grid columns at ' + page.viewportSize().width + 'px');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

export const promptdeck = {
  ...storage,
  'showcase-promptdeck': library,
  'showcase-promptdeck-layouts': layouts,
};
