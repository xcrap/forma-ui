import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { expect, patience } from '../patience.mjs';

async function download(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: patience }),
    page.getByRole('button', { name: 'Download ZIP' }).click(),
  ]);
  assert.match(file.suggestedFilename(), /^forma-ui-\d+\.\d+\.\d+\.zip$/);
  const bytes = await readFile(await file.path());
  const files = unzipSync(bytes);
  const css = strFromU8(files['forma.min.css']);
  for (const [, name] of css.matchAll(/\.\/(forma-assets\/[\w./-]+)/g))
    assert.ok(files[name], name);
  assert.ok(files['forma-assets/LICENSE']);
  return files;
}

async function picker({ open }) {
  let loaded = 0;
  const page = await open('guides/installation/#html');
  const prefix = 'component-downloads.json';
  assert.ok(
    !(await page.evaluate(
      (name) => performance.getEntriesByType('resource').some((r) => r.name.endsWith(name)),
      prefix,
    )),
  );
  page.on('request', (req) => {
    if (req.url().endsWith(prefix)) loaded++;
  });
  const choose = page.getByRole('button', { name: 'Choose components', exact: true });
  await choose.click();
  const dialog = page.getByRole('dialog', { name: 'Choose components' });
  const selected = dialog.getByRole('region', { name: 'Your selection' });
  const clear = selected.getByRole('button', { name: 'Clear', exact: true });
  const search = dialog.getByRole('searchbox');
  await expect(dialog.getByText('2 selected')).toBeVisible();
  const full = await download(page);
  assert.match(strFromU8(full['forma.min.js']), /dialogBehaviors/);
  assert.doesNotMatch(strFromU8(full['forma.min.js']), /galleryBehaviors/);
  await clear.click();
  await expect(dialog.getByRole('button', { name: 'Download ZIP' })).toBeDisabled();
  await search.fill('button');
  const row = dialog.getByRole('button', { name: 'Button', exact: true });
  await search.press('ArrowDown');
  await expect(row).toBeFocused();
  await row.press('Space');
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(selected.getByRole('button', { name: 'Remove Button' })).toBeVisible();
  const button = await download(page);
  assert.equal(button['forma.min.js'], undefined);
  assert.ok(button['forma.min.css'].length < full['forma.min.css'].length);
  assert.doesNotMatch(strFromU8(button['README.txt']), /script defer/);
  await search.fill('unmatched');
  await expect(dialog.getByRole('heading', { name: 'No results for “unmatched”' })).toBeVisible();
  await search.clear();
  await page.keyboard.press('Escape');
  await expect(choose).toBeFocused();
  await choose.click();
  await expect(dialog.getByText('1 selected')).toBeVisible();
  assert.equal(loaded, 1);
  await dialog.getByRole('button', { name: 'Category: All' }).click();
  await page.getByRole('menuitemradio', { name: 'Forms', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Checkbox', exact: true })).toBeVisible();
  await expect(row).toHaveCount(0);
  await selected.getByRole('button', { name: 'Remove Button' }).click();
  await expect(dialog.getByText('Nothing selected')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Autocomplete', exact: true })).toBeFocused();
  const live = await page.context().newPage();
  await live.setContent(
    '<button data-fui="button" data-dialog-open="article">Review</button><dialog id="article" data-fui="dialog" aria-label="Review"><button data-fui="button" data-dialog-close>Close</button></dialog>',
  );
  await live.addStyleTag({ content: strFromU8(full['forma.min.css']) });
  await live.addScriptTag({ content: strFromU8(full['forma.min.js']) });
  await live.getByText('Review').click();
  await expect(live.getByRole('dialog')).toBeVisible();
  await live.getByText('Close', { exact: true }).click();
  await expect(live.getByRole('dialog')).not.toBeVisible();
}

async function touch({ open }) {
  const page = await open('guides/installation/#html', {
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  await page.route(
    '**/component-downloads.json',
    (route) => route.fulfill({ status: 503, body: 'Later' }),
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Choose components', exact: true }).tap();
  const dialog = page.getByRole('dialog', { name: 'Choose components' });
  const search = dialog.getByRole('searchbox');
  await expect(dialog.getByRole('alert')).toContainText('The components did not load');
  await expect(search).not.toBeFocused();
  await dialog.getByRole('button', { name: 'Try again' }).tap();
  const row = dialog.getByRole('button', { name: 'Action bar', exact: true });
  await expect(row).toBeVisible();
  assert.ok((await row.boundingBox()).height >= 44);
  await row.tap();
  await expect(dialog.getByText('3 selected')).toBeVisible();
  const remove = dialog.getByRole('button', { name: 'Remove Action bar' });
  await expect(remove).toBeInViewport();
  assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await remove.tap();
  await expect(dialog.getByText('2 selected')).toBeVisible();
  await expect(row).toHaveAttribute('aria-pressed', 'false');
}
export const downloads = { 'download-picker': picker, 'download-picker-touch': touch };
