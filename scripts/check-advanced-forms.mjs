import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome } from './engine.mjs';
import { expect } from './patience.mjs';
import { createServer } from 'vite';
import { openComponent, selectLanguage, showExample } from './catalog-browser.mjs';

// A native datalist exposes a combobox before the preview has attached its input handlers.
function previewOf(section, mode) {
  return mode === 'React'
    ? section.locator('.react-example')
    : section.frameLocator(`.native-preview[data-drawn] iframe[aria-label$=" ${mode} example"]`);
}

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  browser = await launchChrome();
  const snapshotDirectory = process.env.FORMA_SCREENSHOTS;
  if (snapshotDirectory) await mkdir(snapshotDirectory, { recursive: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // An observer that moves what another one watches ends up in the error log of the page.
  await page.addInitScript(() =>
    addEventListener('error', ({ message }) => {
      if (message.includes('ResizeObserver')) console.error(message);
    }),
  );
  page.on('console', (message) => {
    if (message.text().startsWith('ResizeObserver')) errors.push(message.text());
  });
  const ids = ['autocomplete', 'date-picker', 'otp-input', 'pillbox', 'color-picker', 'calendar'];
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const mode of ['HTML', 'Tailwind', 'React']) {
      for (const id of ids) {
        await openComponent(page, new URL(origin).origin, id);
        await selectLanguage(page, mode);
        const section = page.locator('[data-doc-example="overview"]');
        await showExample(page, 'overview', mode);
        const surface = previewOf(section, mode);
        const widget = surface.locator('[data-fui="' + id + '"]');
        await expect(widget).toBeVisible();
        async function capture() {
          if (!snapshotDirectory) return;
          await widget.scrollIntoViewIfNeeded();
          await page.screenshot({
            path: join(snapshotDirectory, id + '-' + mode + '-' + width + '.png'),
            animations: 'disabled',
          });
        }
        if (id === 'autocomplete') {
          const input = widget.getByRole('combobox', { name: 'Island' });
          await input.fill('sao');
          await expect(widget.getByRole('option')).toHaveCount(2);
          await input.press('ArrowDown');
          await capture();
          await input.press('Enter');
          await expect(input).toHaveValue('São Miguel');
          await input.fill('S');
          await input.press('Escape');
          await expect(input).toHaveAttribute('aria-expanded', 'false');
        } else if (id === 'date-picker') {
          const props = page.locator('#doc-reference .api-prop');
          await expect(props.filter({ hasText: /^typed$/ })).toHaveCount(1);
          await expect(props.filter({ hasText: /^typedLabel$/ })).toHaveCount(1);
          const trigger = widget.getByRole('button', { name: 'Choose date range' });
          await trigger.click();
          await expect(widget.getByRole('dialog')).toBeVisible();
          await capture();
          await widget.locator('button[data-date="2026-11-20"]').click();
          await page.keyboard.press('ArrowRight');
          await page.keyboard.press('Enter');
          await expect(widget.getByLabel('Start date')).toHaveValue('2026-11-20');
          await expect(widget.getByLabel('End date')).toHaveValue('2026-11-21');
          await expect(widget.getByRole('dialog')).toBeHidden();
          await expect(trigger).toBeFocused();
        } else if (id === 'otp-input') {
          const input = widget.getByRole('textbox');
          await input.fill('0027');
          await expect(widget.locator('[data-part="slots"] > span')).toHaveCount(6);
          await input.press('Shift+ArrowLeft');
          await expect(widget.locator('[data-selected]')).toHaveText('7');
          await capture();
          await page.keyboard.type('9');
          await expect(input).toHaveValue('0029');
        } else if (id === 'pillbox') {
          await expect(widget.locator('[data-part="option-search"]')).toBeAttached();
          await widget.locator('summary').click();
          const search = widget.getByRole('searchbox');
          await expect(search).toBeFocused();
          await search.fill('nat');
          await expect(widget.getByRole('checkbox')).toHaveCount(1);
          await capture();
          await search.press('ArrowDown');
          await expect(widget.getByRole('checkbox', { name: 'Nature' })).toBeFocused();
          await page.keyboard.press('Space');
          await expect(widget.getByRole('button', { name: 'Remove Nature' })).toBeVisible();
          await search.fill('');
          await search.press('Backspace');
          await expect(widget.getByRole('button', { name: 'Remove Nature' })).toHaveCount(0);
        } else if (id === 'color-picker') {
          await widget.getByRole('button', { name: 'Mix color' }).click();
          const hue = widget.getByRole('slider', { name: 'Hue' });
          const initial = await widget.getByLabel('Hex color').inputValue();
          await hue.focus();
          await hue.press('ArrowRight');
          await hue.press('ArrowRight');
          await expect(widget.getByLabel('Hex color')).not.toHaveValue(initial);
          await capture();
        } else {
          const current = widget.locator('[data-part="days"] [tabindex="0"]');
          await current.focus();
          await current.press('ArrowRight');
          await page.keyboard.press('Enter');
          await expect(widget.getByLabel('Edition date')).toHaveValue('2026-11-26');
          await capture();
        }
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
          id,
        );
      }
    }
  }
  for (const mode of ['HTML', 'Tailwind', 'React']) {
    await page.goto(new URL('/components/select/#clearable-choice', origin).href);
    await selectLanguage(page, mode);
    const section = page.locator('[data-doc-example="clearable-choice"]');
    await showExample(page, 'clearable-choice', mode);
    const preview = previewOf(section, mode);
    const picker = preview.locator('[data-fui="select-menu"]');
    const trigger = picker.locator('[data-part="trigger"]');
    const search = picker.getByRole('combobox');
    await trigger.click();
    await search.fill('photography');
    await expect(picker.getByRole('option')).toHaveCount(1);
    await search.press('Enter');
    await expect(picker.locator('select')).toHaveValue('marta');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(search).toBeHidden();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await search.fill('unavailable');
    await expect(picker.getByRole('status')).toHaveText('No matching options');
    await search.press('Escape');
    await expect(trigger).toBeFocused();
    await picker.getByRole('button', { name: 'Clear Assigned reviewer' }).click();
    await expect(picker.locator('select')).toHaveValue('');
  }
  assert.deepEqual(errors, []);
  const plain = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await plain.newPage();
    const nativeSelect = await readFile(
      new URL('../catalog/variants/select/clearable-choice.html', import.meta.url),
      'utf8',
    );
    await page.setContent('<form>' + nativeSelect + '</form>');
    await page.getByRole('combobox', { name: 'Assigned reviewer' }).selectOption('marta');
    assert.equal(
      await page.locator('form').evaluate((form) => new FormData(form).get('reviewer')),
      'marta',
    );
    // Several choices are a plain list then, and the form sends the name once for each.
    const several = await readFile(
      new URL('../catalog/variants/select/several-choices.html', import.meta.url),
      'utf8',
    );
    await page.setContent('<form>' + several + '</form>');
    await page.getByRole('listbox', { name: 'Status' }).selectOption(['draft', 'published']);
    assert.deepEqual(
      await page.locator('form').evaluate((form) => new FormData(form).getAll('status')),
      ['draft', 'published'],
    );
    // The button of the browser is about 300 px wide, and a zone can be narrower.
    const upload = await readFile(
      new URL('../catalog/snippets/file-upload.html', import.meta.url),
      'utf8',
    );
    const tile = '<li data-part="file" data-value="1"><span data-part="name">One</span></li>';
    for (const width of [320, 390, 1280])
      for (const layout of ['', 'inline', 'grid']) {
        await page.setViewportSize({ width, height: 900 });
        await page.setContent(
          '<!doctype html><html lang="en"><title>Native form</title><link rel="stylesheet" href="' +
            origin +
            'forma/styles/index.css"><form style="max-width: 16rem">' +
            upload
              .replace('data-fui="file-upload"', `$& data-layout="${layout}"`)
              .replace('data-part="files">', (start) => start + (layout === 'grid' ? tile : '')) +
            '</form></html>',
        );
        const out = await page.locator('[data-part="dropzone"]').evaluate((zone) => {
          const { left, right } = zone.getBoundingClientRect();
          return Array.from(zone.children, (part) => part.getBoundingClientRect())
            .filter((part) => part.width)
            .filter((part) => part.left < left || part.right > right).length;
        });
        assert.equal(out, 0, `${layout || 'zone'} at ${width} px: all of it is in its frame`);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${layout || 'zone'} at ${width} px: the page is no wider`,
        );
      }
    for (const id of ['autocomplete', 'date-picker', 'otp-input', 'pillbox']) {
      const source = await readFile(
        new URL('../catalog/snippets/' + id + '.html', import.meta.url),
        'utf8',
      );
      await page.setContent(
        '<!doctype html><html lang="en"><title>Native form</title><link rel="stylesheet" href="' +
          origin +
          'forma/styles/index.css"><form>' +
          source +
          '</form></html>',
      );
      if (id === 'autocomplete') {
        const input = page.getByLabel('Island');
        assert.equal(await input.evaluate((input) => input.list.options.length), 5);
        await input.fill('Corvo');
        assert.equal(
          await page.locator('form').evaluate((form) => new FormData(form).get('island')),
          'Corvo',
        );
      } else if (id === 'date-picker') {
        await page.getByLabel('Start date').fill('2026-12-02');
        assert.equal(
          await page.locator('form').evaluate((form) => new FormData(form).get('starts')),
          '2026-12-02',
        );
      } else if (id === 'otp-input') {
        await page.getByRole('textbox').fill('001234');
        assert.equal(
          await page.locator('form').evaluate((form) => new FormData(form).get('code')),
          '001234',
        );
      } else {
        await page.locator('summary').click();
        await page.getByLabel('Travel').check();
        assert.deepEqual(
          await page.locator('form').evaluate((form) => new FormData(form).getAll('topics')),
          ['culture', 'travel'],
        );
      }
    }
  } finally {
    await plain.close();
  }
  console.log('Verified 39 interactive previews and five JavaScript-free forms.');
} finally {
  await browser?.close();
  await server.close();
}
