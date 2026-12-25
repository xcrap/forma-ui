import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { withCatalog } from './catalog-browser.mjs';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const packages = ['core', 'tailwind', 'react'];
const archive = (name) => `forma-ui-${name}-${version}.${name === 'standalone' ? 'zip' : 'tgz'}`;

const install = (name) =>
  `bun pm pkg set overrides.@forma-ui/core=./${archive('core')}\nbun add ./${archive('core')} ./${archive(name)}`;

// Follow the exact links a visitor sees. A redirect to a fallback page must never
// masquerade as a working archive, even when the response has a 200 status.
await withCatalog(async (browser, origin) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(origin);
  await expect(page.getByRole('link', { name: 'Made by Cesar Couto' })).toHaveAttribute(
    'href',
    'https://www.cesarcouto.com',
  );
  await page.getByRole('link', { name: 'Tailwind setup' }).click();
  const guides = { Tailwind: packages, HTML: ['standalone'], React: ['core', 'react'] };
  for (const [tab, names] of Object.entries(guides)) {
    const option = page.getByRole('tab', { name: tab, exact: true });
    if (tab !== 'Tailwind') await option.click();
    await expect(option).toHaveAttribute('aria-selected', 'true');
    const steps = page.locator('.steps:visible pre code');
    const build = tab === 'HTML' ? 'build:forma' : 'pack:release';
    await expect(steps.first()).toContainText('bun install\nbun run ' + build);
    if (tab !== 'HTML') {
      await expect(steps.nth(1)).toHaveText(install(tab.toLowerCase()));
    }
    const links = page.locator('a[download][href^="/release/"]:visible');
    await expect(links).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      const file = archive(name);
      const link = links.nth(index);
      await expect(link).toHaveAttribute('href', '/release/' + file);
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
      assert.equal(download.suggestedFilename(), file);
      const expected = await readFile(new URL('../dist/release/' + file, import.meta.url));
      assert.ok(
        expected.equals(await readFile(await download.path())),
        'Wrong download for ' + file,
      );
    }
  }
  await page.close();
  const plain = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await plain.goto(origin + '/guides/installation/');
  for (const name of ['standalone', ...packages]) {
    await expect(
      plain.locator(`.without-script a[download][href="/release/${archive(name)}"]`),
    ).toBeVisible();
  }
  await expect(
    plain.locator('.without-script pre code').filter({ hasText: install('tailwind') }),
  ).toBeVisible();
  await plain.close();
});
console.log(
  'Verified all downloads from the installation guide, including links without JavaScript.',
);
