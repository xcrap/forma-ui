import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const editor = page.getByRole('dialog', { name: 'Theme editor' });
  const trigger = page.getByRole('button', { name: 'Theme', exact: true });
  await page.goto(url + '#/button');
  await page.getByRole('button', { name: 'HTML', exact: true }).click();
  const sample = page
    .frameLocator('[data-playground] iframe')
    .locator('[data-ui="button"]')
    .first();
  const photoDesk = await context.newPage();
  await photoDesk.goto(url + 'examples/html/');
  const deskButton = photoDesk.locator('[data-ui="button"]').first();
  for (const width of [741, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(trigger).toBeInViewport();
    await trigger.click();
    await expect(editor.getByRole('button', { name: 'Copy CSS' })).toBeInViewport();
    assert.ok(await editor.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth));
    await editor.getByRole('button', { name: 'Close theme editor' }).click();
    await expect(trigger).toBeFocused();
    assert.ok(
      await page
        .locator('.header-actions')
        .evaluate((actions) => actions.getBoundingClientRect().right <= innerWidth),
      'Header overflow at ' + width + 'px',
    );
  }
  await trigger.click();
  await editor.getByRole('radio', { name: 'Ocean' }).check();
  await editor.getByRole('slider', { name: 'Corner radius' }).fill('12');
  await editor.getByRole('slider', { name: 'Spacing unit' }).fill('6');
  await editor.getByRole('slider', { name: 'Control height' }).fill('48');
  await expect(sample).toHaveCSS('border-radius', '12px');
  await expect(sample).toHaveCSS('min-height', '48px');
  await expect(deskButton).toHaveCSS('border-radius', '12px');
  await expect(sample).toHaveCSS('--ui-space-unit', '0.375rem');
  await editor.getByRole('button', { name: 'Copy CSS' }).click();
  await expect(editor.getByText('Copied', { exact: true })).toBeVisible();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /--ui-control-height: 3rem;/,
  );
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(sample).toHaveCSS('--ui-accent', '#8acdf2');
  await expect(deskButton).toHaveCSS('--ui-accent', '#8acdf2');
  await page.reload();
  await trigger.click();
  await expect(editor.getByRole('radio', { name: 'Ocean' })).toBeChecked();
  await expect(editor.getByRole('slider', { name: 'Corner radius' })).toHaveValue('12');
  await editor.getByRole('button', { name: 'Reset defaults' }).click();
  await expect(sample).toHaveCSS('border-radius', '8px');
  await expect(deskButton).toHaveCSS('--ui-accent', '#e4e4e7');
  assert.equal(await page.evaluate(() => localStorage.getItem('forma-theme-settings-v1')), null);
  console.log(
    'Theme controls, CSS export, dark mode, persistence, reset, iframe/demo sync and mobile geometry passed.',
  );
} finally {
  await browser?.close();
  await server.close();
}
