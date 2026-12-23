import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import {
  catalogEntries,
  fitsViewport,
  languageButton,
  previewRoot,
  selectLanguage,
  snippets,
  variants,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

async function checkPreferences(root) {
  const group = root.getByRole('group', { name: 'Email notifications' });
  const all = group.getByRole('checkbox', { name: 'All optional updates' });
  const reviews = group.getByRole('checkbox', { name: 'Review requests' });
  const publication = group.getByRole('checkbox', { name: 'Publication updates' });
  const security = group.getByRole('checkbox', { name: 'Security notices' });
  await expect(all).toHaveJSProperty('indeterminate', true);
  await expect(reviews).toBeChecked();
  await expect(publication).not.toBeChecked();
  await expect(security).toBeDisabled();
  await all.check();
  await expect(publication).toBeChecked();
  await expect(all).toHaveJSProperty('indeterminate', false);
  await reviews.uncheck();
  await expect(all).toHaveJSProperty('indeterminate', true);
  await publication.uncheck();
  await expect(all).not.toBeChecked();
  await expect(all).toHaveJSProperty('indeterminate', false);
  await expect(security).toBeChecked();
}

async function checkAlternateBehavior(page, root, id, slug) {
  if (id === 'button' && slug === 'size-scale') {
    const heights = [];
    for (const size of ['Compact', 'Regular', 'Large']) {
      const button = root.getByRole('button', { name: size, exact: true });
      heights.push(await button.evaluate((element) => element.getBoundingClientRect().height));
      await button.click();
      await expect(root.getByRole('status')).toContainText(size + ' selected');
    }
    assert.ok(
      heights[0] < heights[1] && heights[1] < heights[2],
      'Expected increasing button heights: ' + heights,
    );
  }
  if (id === 'field' && slug === 'validation-message') {
    const email = root.getByRole('textbox', { name: 'Contact email' });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter the full email address.');
    await email.fill('desk@example.com');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Address is ready to use.');
    await email.fill('desk@');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter the full email address.');
  }
  if (id === 'toast' && slug === 'persistent-message') {
    const region = root.getByRole('status');
    const message = region.locator('[data-ui="toast"]');
    await root.getByRole('button', { name: 'Show notification' }).click();
    await expect(message).toHaveText('Proof ready for download.');
    // A regular notice expires after five seconds. This one requires dismissal.
    await page.clock.install();
    await page.clock.fastForward(6000);
    await expect(message).toBeVisible();
    await expect(message).not.toHaveAttribute('data-state', 'closing');
    await root.getByRole('button', { name: 'Dismiss', exact: true }).click();
    await expect(message).toHaveCount(0);
  }
}

async function checkSection(page, id, slug, mode) {
  const key = slug || 'introduction';
  const section = page.locator('[data-doc-section="' + key + '"]');
  const link = page
    .getByRole('navigation', { name: 'On this page' })
    .locator('a[href$="?section=' + key + '"]');
  const name = await link.innerText();
  await link.click();
  await expect(page).toHaveURL(new RegExp('section=' + key + '$'));
  await expect(section.getByRole('heading', { level: 2, name, exact: true })).toBeInViewport();
  const filename = (slug || id) + (mode === 'HTML' ? '.html' : '.tsx');
  const path = slug ? new URL(id + '/' + filename, variants) : new URL(filename, snippets);
  const source = (await readFile(path, 'utf8')).trim();
  // Beside its own styles, when it has any.
  const code = section.locator('.doc-example-frame > .code-block');
  await expect(code.locator('.code-header')).toContainText(filename);
  await expect.poll(() => code.locator('pre code').textContent()).toBe(source);
  const root = previewRoot(section, mode);
  await expect(root.locator('[data-ui]').first()).toBeAttached();
  if (mode === 'HTML') {
    const documentSource = await section.locator('iframe').getAttribute('srcdoc');
    assert.ok(documentSource.includes(source), 'HTML source differs from live example ' + filename);
  }
  for (const width of [320, 741, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await fitsViewport(page, root);
  }
  if (!slug && id === 'checkbox') await checkPreferences(root);
  if (!slug && id === 'tabs') {
    await root.getByRole('tab', { name: 'Details' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(root.getByRole('tabpanel', { name: 'History' })).toBeVisible();
  }
  if (!slug && id === 'toast') {
    await root.getByRole('button', { name: 'Preview notice' }).click();
    await expect(root.getByRole('status')).toContainText('Your draft');
  }
  await checkAlternateBehavior(page, root, id, slug);
}

const entries = await catalogEntries();
await withCatalog(async (browser, origin) => {
  await visitEntries(browser, origin, entries, async (page, { id, variants: slugs }) => {
    await expect(languageButton(page, 'HTML')).toHaveAttribute('aria-pressed', 'true');
    const sections = await page
      .locator('[data-doc-section]')
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.docSection));
    assert.deepEqual(
      sections,
      ['playground', 'introduction', ...slugs, 'reference'],
      'Documentation sections for ' + id,
    );
    await expect(
      page.getByRole('columnheader', { name: 'HTML', exact: true }).first(),
    ).toBeAttached();
    for (const [index, mode] of ['HTML', 'React'].entries()) {
      await page.setViewportSize({ width: index === 0 ? 320 : 1366, height: 900 });
      await selectLanguage(page, mode);
      for (const slug of ['', ...slugs]) await checkSection(page, id, slug, mode);
      const duplicateIds = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
        return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      });
      assert.deepEqual(duplicateIds, [], id + '/' + mode + ' has conflicting document IDs');
      const overlappingGroups = await page.evaluate(() => {
        const owners = new Map();
        const repeated = new Set();
        for (const radio of document.querySelectorAll(
          '[data-preview-content] input[type=radio][name]',
        )) {
          if (radio.form) continue;
          const example = radio.closest('[data-preview-content]');
          if (owners.has(radio.name) && owners.get(radio.name) !== example)
            repeated.add(radio.name);
          owners.set(radio.name, example);
        }
        return [...repeated];
      });
      assert.deepEqual(
        overlappingGroups,
        [],
        id + '/' + mode + ' radio selection leaks between examples',
      );
    }
  });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await page.goto(origin);
  const collection = page.getByRole('region', { name: 'Components' });
  if (!process.argv.slice(2).length)
    await expect(collection.locator('[data-catalog-entry]')).toHaveCount(entries.length - 2);
  await collection.getByRole('button', { name: 'Forms', exact: true }).click();
  await expect(collection.getByRole('heading', { name: 'Input', exact: true })).toBeVisible();
  await expect(collection.getByRole('heading', { name: 'Button', exact: true })).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox', { name: 'Search components and guides' }).fill('badge');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Badge', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Component library' })).toBeVisible();
  await page.goto(origin + '/examples/html/?status=draft');
  await expect(page.getByRole('heading', { name: 'Editorial desk' })).toBeVisible();
  await expect(page.locator('[data-record-count]')).toContainText('of');
  await page.close();
});
const count = entries.reduce((sum, entry) => sum + entry.variants.length + 1, 0);
console.log(
  'Verified ' +
    count +
    ' authored examples across ' +
    entries.length +
    ' families, in HTML and React.',
);
