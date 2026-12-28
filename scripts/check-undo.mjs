import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from './engine.mjs';
import { expect, patience } from './patience.mjs';

const { outputFiles } = await build({
  entryPoints: ['formafui/undo'],
  bundle: true,
  globalName: 'forma',
  write: false,
});
const browser = await launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true });
  page.setDefaultTimeout(patience);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.route('https://undo.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/styles/')) return route.fulfill({ path: 'packages/core' + path });
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/styles/index.css"><body>',
    });
  });
  await page.goto('https://undo.test/');
  await page.addScriptTag({ content: outputFiles[0].text });
  const toast = page.locator('[data-fui="toast"]');
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
  const offer = (words = {}) =>
    page.evaluate((words) => {
      window.calls = 0;
      window.failures = [];
      window.dismiss = forma.notifyUndo('Article deleted', {
        ...words,
        undo() {
          window.calls++;
          return new Promise((resolve, reject) => {
            window.finish = resolve;
            window.fail = () => reject(new Error('Offline'));
          });
        },
        onError: (error) => window.failures.push(error.message),
      });
      window.action = document.querySelector('[data-part="action"]');
    }, words);
  const result = () => page.evaluate(() => [window.calls, window.failures]);

  // Neither expiry nor the handle should allow even a queued click to run Undo.
  for (const close of [
    () => page.clock.fastForward(10_001),
    () => page.evaluate(() => window.dismiss()),
  ]) {
    await offer();
    await expect(undo).toBeVisible();
    await close();
    await expect(toast).toHaveCount(0);
    await page.evaluate(() => window.action.click());
    assert.deepEqual(await result(), [0, []]);
  }

  await offer();
  await undo.press('Enter');
  await page.evaluate(() => window.action.click());
  await page.clock.fastForward(30_000);
  await expect(toast).toHaveText('Undoing…');
  await expect(toast).toHaveAttribute('data-loading', '');
  await expect(toast.getByRole('button')).toHaveCount(0);
  await page.evaluate(() => window.finish());
  await expect(toast).toHaveText('Undone');
  await expect(toast).toHaveAttribute('data-tone', 'success');
  await expect(toast).not.toHaveAttribute('data-loading');
  assert.deepEqual(await result(), [1, []]);
  await dismiss.press('Enter');
  await expect(toast).toHaveCount(0);

  await offer({ label: 'Restore', pending: 'Restoring', error: 'Could not restore' });
  await page.getByRole('button', { name: 'Restore' }).tap();
  await expect(toast).toHaveText('Restoring');
  await page.evaluate(() => window.fail());
  await page.clock.fastForward(30_000);
  await expect(toast).toHaveText('Could not restore');
  await expect(toast).toHaveAttribute('data-tone', 'danger');
  await expect(toast).not.toHaveAttribute('data-loading');
  assert.deepEqual(await result(), [1, ['Offline']]);
  await dismiss.tap();
  await expect(toast).toHaveCount(0);

  // Late results still reach the app, but must never recreate a dismissed toast.
  for (const failed of [false, true]) {
    await offer();
    await undo.press('Enter');
    await page.evaluate(() => window.dismiss());
    await expect(toast).toHaveCount(0);
    await page.evaluate((failed) => (failed ? window.fail() : window.finish()), failed);
    assert.deepEqual(await result(), [1, failed ? ['Offline'] : []]);
    await expect(toast).toHaveCount(0);
  }
  assert.deepEqual(errors, []);
  console.log('Verified Undo expiry, dismissal, single activation, pending and late results.');
} finally {
  await browser.close();
}
