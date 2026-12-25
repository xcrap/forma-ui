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
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 1340, height: 900 },
  });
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
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      tab + ' installation steps and downloads fit beside the preview',
    );
    const steps = page.locator('.install pre code:visible');
    if (tab !== 'React') {
      await expect(steps.first()).toHaveText('bun install\nbun run install:cli');
      await expect(steps.nth(1)).toHaveText(
        tab === 'HTML'
          ? 'fui build -i "./templates/**/*.html" -o ./public/'
          : 'fui build -i ./sources/styles.css -o ./public/',
      );
    }
    const build = tab === 'HTML' ? 'build:forma' : 'pack:release';
    await expect(steps.filter({ hasText: 'bun install\nbun run ' + build })).toBeVisible();
    if (tab !== 'HTML') {
      await expect(steps.filter({ hasText: 'bun pm pkg set' })).toHaveText(
        install(tab.toLowerCase()),
      );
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
  await plain.goto(origin + '/guides/installation/#react');
  await expect(plain.locator('.without-script #react')).toBeInViewport();
  for (const name of ['standalone', ...packages]) {
    await expect(
      plain.locator(`.without-script a[download][href="/release/${archive(name)}"]`),
    ).toBeVisible();
  }
  const snippets = plain.locator('.without-script pre code');
  for (const name of ['react', 'tailwind']) {
    await expect(snippets.filter({ hasText: install(name) })).toBeVisible();
  }
  await expect(snippets.filter({ hasText: "from '@forma-ui/react'" })).toContainText(
    "import '@forma-ui/core/styles.css'",
  );
  await plain.close();
});
console.log(
  'Verified all downloads from the installation guide, including links without JavaScript.',
);
