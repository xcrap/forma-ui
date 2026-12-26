import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseBinary } from './cli-environment.mjs';
import { chromium } from '@playwright/test';
import { expect, patience } from './patience.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const binary = releaseBinary();
// Use exactly the output a developer or coding agent would paste into a template.
const examples = ['dialog', 'tabs', 'toast', 'alert-dialog'].map((name) =>
  execFileSync(binary, ['docs', name, '--format', 'html', '--code'], { encoding: 'utf8' }),
);
const contents = examples.join('\n');
const html = `<!doctype html>
<html lang="en" data-fui="page" data-theme="system">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/forma.min.css">
<script defer src="/forma.min.js"></script>
<style>
  body { margin: 0; background: var(--fui-bg); color: var(--fui-text); font-family: var(--fui-font) }
  main { display: grid; justify-items: center; margin: 10vh auto; padding: var(--fui-space-4); gap: var(--fui-space-4) }
</style>
<main>${contents}</main>
</html>`;

const origin = 'https://forma.test';
const screenshots = process.env.FUI_SCREENSHOTS;
const directory = await mkdtemp(join(tmpdir(), 'fui-browser-'));

async function styles(page) {
  // The dialog trigger can still be leaving its hover color after a click.
  await page.mouse.move(0, 0);
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map((animation) => animation.finished),
    );
    const properties = [
      'display',
      'width',
      'height',
      'padding',
      'gap',
      'border',
      'borderRadius',
      'color',
      'backgroundColor',
      'boxShadow',
      'fontFamily',
      'fontSize',
      'fontWeight',
      'lineHeight',
    ];
    return Array.from(document.querySelectorAll('main *'), (node) => {
      const css = getComputedStyle(node);
      return Object.fromEntries(properties.map((key) => [key, css[key]]));
    });
  });
}

async function inspect(browser, viewport, colorScheme, reference) {
  const phone = viewport.width < 600;
  const page = await browser.newPage({
    viewport,
    colorScheme,
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: 'reduce',
  });
  const errors = [];
  const scripts = [];
  page.setDefaultTimeout(patience);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) => errors.push(request.url()));
  // Serve static files directly. The generated page cannot fall back to the
  // workspace, a dev server, the network or a second behavior bundle.
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.resourceType() === 'script') scripts.push(path);
    if (url.origin === origin) {
      if (path === '/') {
        const body = reference ? html.replace('/forma.min.css', '/styles/index.css') : html;
        return route.fulfill({ contentType: 'text/html', body });
      }
      if (reference && /^\/(?:styles|src)\/.*\.(?:css|svg|woff2)$/.test(path))
        return route.fulfill({ path: join('packages/core', path) });
      if (
        path === '/forma.min.js' ||
        (!reference && (path === '/forma.min.css' || path.startsWith('/forma-assets/')))
      )
        return route.fulfill({ path: join(directory, path) });
    }
    errors.push(request.url());
    return route.abort();
  });
  const states = {};
  async function snapshot(state) {
    states[state] = await styles(page);
    if (screenshots && !reference) {
      const file = [phone ? 'phone' : 'wide', colorScheme, state].join('-') + '.png';
      await page.screenshot({ path: join(screenshots, file) });
    }
  }
  try {
    await page.goto(origin);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const trigger = page.getByRole('button', { name: 'View checklist' });
    const dialog = page.getByRole('dialog', { name: 'Before publishing' });
    for (const late of [false, true]) {
      // Replace the whole subtree after startup, as a server-rendered app would.
      if (late)
        await page.locator('main').evaluate((main, text) => {
          main.innerHTML = text;
        }, contents);
      else await snapshot('tabs');
      const history = page.getByRole('tab', { name: 'History' });
      await history.click();
      await expect(page.getByRole('tabpanel', { name: 'History' })).toContainText('Revision 2');
      await history.press('ArrowRight');
      await expect(page.getByRole('tab', { name: 'Team' })).toBeFocused();
      await expect(page.getByRole('tabpanel', { name: 'Team' })).toContainText('Ana Freitas');
      await trigger.click();
      await expect(dialog).toBeVisible();
      // A notice from the previous page must never follow a new page's dialog.
      if (late) await expect(dialog.locator('[data-fui="toast"]')).toHaveCount(0);
      if (!late) {
        await snapshot('dialog');
        await dialog.getByRole('button', { name: 'Done' }).click();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      const remove = page.getByRole('button', { name: 'Delete', exact: true });
      await remove.click();
      const confirm = page.getByRole('alertdialog');
      await expect(confirm).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(confirm).toBeHidden();
      await expect(remove).toBeFocused();
      await page.getByRole('button', { name: 'Preview notice' }).click();
      await expect(page.locator('#notices')).toContainText('Your draft is ready for review.');
    }
    assert.deepEqual(scripts, ['/forma.min.js']);
    assert.deepEqual(errors, []);
    return states;
  } finally {
    await page.close();
  }
}

function snippet(...args) {
  return execFileSync(binary, ['docs', ...args, '--format', 'html', '--code'], {
    encoding: 'utf8',
  });
}

// Exercise the shared module cache and a lazy import in the actual classic script.
async function checkEditor(browser) {
  const markup = snippet('editor') + snippet('field');
  await writeFile(join(directory, 'mixed.html'), markup);
  execFileSync(binary, ['build', '-i', 'mixed.html', '-o', 'mixed'], { cwd: directory });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => errors.push(request.url()));
  try {
    await page.setContent(markup);
    await page.addScriptTag({ path: join(directory, 'mixed', 'forma.min.js') });
    const text = page.locator('[data-part="document"]');
    await text.focus();
    await expect(text).toHaveClass(/ProseMirror/);
    await text.press('End');
    await page.keyboard.type(' Appended.');
    await expect(page.locator('textarea[name="story"]')).toHaveValue(/Appended\./);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkFields(browser) {
  const fields = `<form>${snippet('field')}${snippet('field', '--example', 'character-count')}${snippet('checkbox')}</form>`;
  await writeFile(join(directory, 'fields.html'), fields);
  execFileSync(binary, ['build', '-i', 'fields.html', '-o', 'fields'], { cwd: directory });
  const path = join(directory, 'fields', 'forma.min.js');
  const code = await readFile(path, 'utf8');
  assert.ok(Buffer.byteLength(code) < 36_000, 'Field should only include its own dependencies');
  assert.doesNotMatch(
    code,
    /data-warm|aria-keyshortcuts|data-broken|text\/plain|fui:before-open-change/,
  );

  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.setContent(fields);
    await page.addScriptTag({ path });
    const credit = page.locator('#field-example');
    await credit.fill('');
    await page.locator('form').evaluate((form) => form.requestSubmit());
    await expect(credit).toHaveAttribute('aria-invalid', 'true');
    await credit.fill('Ana');
    await expect(credit).toHaveAttribute('aria-invalid', 'false');
    const headline = page.locator('#headline');
    await headline.fill('a'.repeat(41));
    await expect(page.locator('[data-part="count"]')).toContainText('41/40');
    await expect(headline).toHaveJSProperty('willValidate', true);
    assert.equal(await headline.evaluate((input) => input.validity.customError), true);
    await headline.fill('Forma');
    await expect(page.locator('[data-part="count"]')).toContainText('5/40');
    assert.equal(await headline.evaluate((input) => input.validity.valid), true);
    const all = page.locator('[data-select-all]');
    await expect(all).toHaveJSProperty('indeterminate', true);
    await all.click();
    await expect(page.locator('[name="updates"]:checked')).toHaveCount(2);
    await page
      .locator('[name="updates"]')
      .evaluateAll((items) => items.forEach((item) => item.remove()));
    await expect(all).toBeDisabled();
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

let browser;
try {
  if (screenshots) await mkdir(screenshots, { recursive: true });
  await writeFile(join(directory, 'index.html'), html);
  const report = JSON.parse(
    execFileSync(binary, ['check', '-i', 'index.html', '--json'], {
      cwd: directory,
      encoding: 'utf8',
    }),
  );
  assert.deepEqual(report.diagnostics, []);
  assert.ok(report.behaviors.includes('dialog') && report.behaviors.includes('toast'));
  assert.ok(!report.behaviors.includes('editor'));
  execFileSync(binary, ['build', '-i', 'index.html', '-o', '.'], {
    cwd: directory,
    stdio: 'inherit',
  });
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  await checkFields(browser);
  await checkEditor(browser);
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    const backgrounds = new Set();
    for (const scheme of ['light', 'dark']) {
      const [generated, full] = await Promise.all(
        [false, true].map((reference) => inspect(browser, viewport, scheme, reference)),
      );
      assert.deepEqual(generated, full, `Computed styles at ${viewport.width}px in ${scheme} mode`);
      backgrounds.add(generated.tabs[0].backgroundColor);
    }
    assert.equal(backgrounds.size, 2, 'The first card should follow the system color scheme');
  }
  console.log('CLI dialog, tabs and toast passed in light and dark on desktop and phone.');
} finally {
  await browser?.close();
  await rm(directory, { force: true, recursive: true });
}
