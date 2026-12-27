import assert from 'node:assert/strict';
import { expect } from '../patience.mjs';

const home = 'examples/html/cms/';
const photo = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function workspace({ open }) {
  const page = await open(home, { reducedMotion: 'reduce' });
  const move = (label) => page.getByRole('link', { name: label, exact: true }).click();
  const click = (name) => button(page, name).click();
  const dialog = page.getByRole('dialog');
  const pick = async (id, value) => {
    await page.locator('[popovertarget="' + id + '"]').click();
    await page.getByRole('menuitemradio', { name: value, exact: true }).click();
  };
  const rows = page.locator('#articles tbody tr');
  await expect(rows).toHaveCount(8);
  const alignment = await rows.evaluateAll(async (rows) => {
    await document.fonts.ready;
    return rows.map((row) => {
      const centers = ['input', 'img', '.status [data-fui="badge"]', '.author', '.reads'].map(
        (selector) => {
          const { top, height } = row.querySelector(selector).getBoundingClientRect();
          return top + height / 2;
        },
      );
      return Math.max(...centers) - Math.min(...centers);
    });
  });
  assert.ok(
    alignment.every((delta) => delta <= 1),
    'Article row controls and metadata share the same center',
  );
  const search = page.getByRole('searchbox');
  const clear = page.locator('#articles [data-part="clear"]');
  const cleared = async () => {
    await expect(search).toHaveValue('');
    await expect(clear).toBeHidden();
    await expect(rows).toHaveCount(8);
  };
  await search.fill('harbour');
  await page.reload();
  await expect(search).toHaveValue('harbour');
  await expect(rows).toHaveCount(1);
  await clear.click();
  await cleared();
  await search.fill('No matching headline');
  await expect(clear).toBeVisible();
  await expect(rows).toHaveCount(0);
  await click('Clear filters');
  await cleared();

  const selected = async (count) => {
    await expect(page.locator('#selection-total[role="status"]')).toHaveText(count + ' selected');
    // A second announcement from the table would count only the rows on this page.
    await expect(page.locator('#articles [data-part="announcement"]:not(:empty)')).toHaveCount(0);
  };
  const turn = async (name) => {
    await button(page, name).press('Enter');
    await expect(rows.first().locator('.headline button')).toBeFocused();
  };
  const first = rows.filter({ has: button(page, 'Where the ferries sleep') });
  const second = rows.filter({ has: button(page, 'A swim before breakfast') });
  await expect(first.locator('.status')).toHaveText('Published');
  await first.getByRole('checkbox').press('Space');
  await selected(1);
  await turn('Next');
  await selected(1);
  await expect(second.locator('.status')).toHaveText('Published');
  await second.getByRole('checkbox').press('Space');
  await selected(2);
  await expect(page.locator('#bulk')).toContainText('2 selected');
  await click('Move to review');
  await page.reload();
  await expect(second.locator('.status')).toHaveText('Review');
  await turn('Previous');
  await expect(first.locator('.status')).toHaveText('Review');

  await move('Team');
  await click('Add member');
  await dialog.getByLabel('Full name').fill('Maria Lima');
  await dialog.getByLabel('Email').fill('maria@example.com');
  await dialog.getByRole('radio', { name: 'Writer', exact: true }).check();
  await click('Save member');
  await expect(button(page, 'Edit Maria Lima')).toBeVisible();

  await move('Media');
  await click('Add image');
  await expect(page.locator('#preview')).toBeHidden();
  await page
    .locator('#file')
    .setInputFiles({ name: 'Bay.png', mimeType: 'image/png', buffer: photo });
  await dialog.getByLabel('Alternative text').fill('A small blue square');
  await click('Save image');
  await expect(button(page, 'Edit Bay')).toBeVisible();

  await move('Settings');
  await page.getByLabel('Publication name').fill('Notes from Pico');
  await page.getByRole('radio', { name: 'Review', exact: true }).check();
  await click('Save changes');
  await expect(page.locator('#publication')).toHaveText('Notes from Pico');
  await move('Articles');
  await expect(page.locator('#publication')).toHaveText('Notes from Pico');
  await search.fill('harbour');
  await expect(rows).toHaveCount(1);
  await expect(clear).toBeVisible();
  await click('New article');
  const title = 'Fish & chips <a>';
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByLabel('Article text').fill('A day at the port.');
  await expect(dialog.locator('input[value="Review"]')).toBeChecked();
  await dialog.getByRole('radio', { name: 'Published', exact: true }).check();
  await pick('author', 'Maria Lima');
  await click('Save article');
  await expect(dialog.getByRole('alert')).toContainText('Only editors');
  await pick('author', 'Ana Freitas');
  await click('Save article');
  await expect(dialog.getByRole('alert')).toContainText('Choose a cover');
  await pick('cover', 'Bay');
  await click('Save article');
  await cleared();
  await page.reload();
  await expect(button(page, title)).toBeVisible();
  await expect(page.getByAltText('A small blue square')).toHaveCount(1);

  await move('Media');
  await click('Edit Bay');
  await click('Remove');
  await expect(dialog.getByRole('alert')).toContainText('Remove this cover');
  await click('Cancel');
  await move('Analytics');
  await expect(page.locator('#best')).toContainText(title);
  await expect(page.locator('#chart tbody tr')).toHaveCount(7);
  await page.getByRole('radio', { name: '30 days', exact: true }).check();
  await expect(page.locator('#chart tbody tr')).toHaveCount(30);
  await expect(page.locator('#chart svg').first()).toBeVisible();
}

async function small({ open }) {
  const phone = { viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true };
  const page = await open(home, phone, [
    () => {
      localStorage.setItem('forma-theme', 'dark');
    },
  ]);
  const author = page.locator('#articles tbody .author').first();
  await expect(author).toBeVisible();
  assert.ok(
    await author.evaluate((cell) => {
      const current = cell.getBoundingClientRect();
      const label = cell.closest('tr').querySelector('.headline').getBoundingClientRect();
      return (
        current.width > 60 &&
        current.top >= label.bottom &&
        getComputedStyle(cell, '::before').content === 'none'
      );
    }),
    'Each article has room for its author under the headline',
  );
  for (const name of ['Articles', 'Media', 'Team', 'Analytics', 'Settings']) {
    if (name !== 'Articles') {
      await button(page, 'Menu').click();
      await page.getByRole('link', { name, exact: true }).click();
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + ' fits a small phone',
    );
  }
  const plain = await open(home, { ...phone, javaScriptEnabled: false });
  await expect(plain.getByRole('heading', { level: 1 })).toHaveText('Articles');
  await expect(plain.getByRole('link', { name: 'Team' })).toBeVisible();
  await expect(plain.getByRole('button', { name: 'New article' })).toHaveCount(0);
}

// Compare the text itself. A badge can sit too high even when its cell has the right height.
async function articleRows({ open }) {
  const page = await open(home, { reducedMotion: 'reduce', hasTouch: true });
  await expect(page.locator('#articles tbody tr')).toHaveCount(8);
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
    }, theme);
    for (const width of [320, 390, 544, 550, 600, 800, 1024, 1440]) {
      await page.setViewportSize({ width, height: 840 });
      const mistakes = await page.locator('#articles table').evaluate((table) => {
        const lines = (el) => {
          const text = document.createRange();
          text.selectNodeContents(el);
          return [...text.getClientRects()].filter((rect) => rect.width && rect.height);
        };
        const faults = [];
        if (table.parentElement.scrollWidth > table.parentElement.clientWidth + 1)
          faults.push('Horizontal scroll');
        if (getComputedStyle(table).display === 'table') {
          const label = Array.from(table.tHead.rows[0].cells).find(
            (th) => th.textContent.trim() === 'Author',
          );
          if (lines(label).length !== 1) faults.push('Author heading wraps');
        }
        for (const row of table.tBodies[0].rows) {
          const status = lines(row.querySelector('.status [data-fui="badge"]'))[0];
          const author = lines(row.querySelector('.author'));
          if (!status || author.length !== 1 || Math.abs(status.bottom - author[0].bottom) > 1)
            faults.push('Status and author at row ' + row.rowIndex);
        }
        return faults;
      });
      assert.deepEqual(mistakes, [], theme + ' article list at ' + width + 'px');
    }
  }
}
export const cms = {
  'showcase-cms': workspace,
  'showcase-cms-phone': small,
  'showcase-cms-rows': articleRows,
};
