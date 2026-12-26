import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect } from './patience.mjs';
import { withCatalog } from './catalog-browser.mjs';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const archive = (name) => `forma-ui-${name}-${version}.zip`;
const release = new URL('../dist/release/', import.meta.url).pathname;

/** What npm would give: the package with the fui program of this computer, and nothing else of ours. */
const project = await mkdtemp(join(tmpdir(), 'forma-release-'));
const run = (command, ...args) => execFileSync(command, args, { cwd: project, encoding: 'utf8' });
const systems = { darwin: 'macos', linux: 'linux', win32: 'windows' };
const program = `formafui-${systems[process.platform]}-${process.arch}`;

async function checkInstall() {
  const files = await readdir(release);
  const library = files.find((file) => file === `formafui-${version}.tgz`);
  assert.ok(library, 'dist/release has the package');
  const own = files.find((file) => file === `${program}-${version}.tgz`);
  await writeFile(join(project, 'package.json'), '{"private":true}');
  // The program first: npm has no copy of it before this version is published.
  const archives = [own, library].filter(Boolean).map((file) => join(release, file));
  run('npm', 'install', '--no-audit', '--no-fund', '--prefer-offline', ...archives);
  const installed = join(project, 'node_modules/formafui');
  const manifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
  const named = Object.keys(manifest.optionalDependencies);
  assert.deepEqual(
    named.map((name) => `${name}-${version}.tgz`).sort(),
    files.filter((file) => /^formafui-[a-z]/.test(file)).sort(),
    'The package names the programs that are there',
  );
  if (!own) return;
  const fui = join(project, 'node_modules/.bin/fui');
  assert.equal(run(fui, '--version').trim(), 'fui ' + version);
  assert.match(run(fui, 'docs', 'button', '--code'), /data-fui="button"/);
  assert.deepEqual(JSON.parse(run(fui, 'info', '--json')).mismatches ?? [], []);
}

/** The lines for a page without a build step work, with the files of the package behind the address. */
async function checkPaste(browser, codes) {
  const [head, body] = codes;
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const cdn = `https://cdn.jsdelivr.net/npm/formafui@${version}/`;
  await page.route(cdn + '**', (route) =>
    route.fulfill({
      path: join(project, 'node_modules/formafui', route.request().url().slice(cdn.length)),
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.route('http://forma.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en"><head>${head}</head><body>${body}</body></html>`,
    }),
  );
  await page.goto('http://forma.test/');
  await expect(page.locator('body')).toHaveCSS('font-family', /^system-ui/);
  await expect(page.locator('[data-fui="button"]').first()).toHaveCSS('font-family', /^system-ui/);
  assert.equal(await page.evaluate(() => document.fonts.size), 0);
  await page.getByRole('button', { name: 'Review article' }).click();
  await expect(page.getByRole('dialog', { name: 'Article review' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  assert.deepEqual(errors, []);
  await page.close();
}

// Follow the exact links a visitor sees. A redirect to a fallback page must never
// masquerade as a working archive, even when the response has a 200 status.
await withCatalog(async (browser, origin) => {
  await checkInstall();
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 1340, height: 900 },
  });
  await page.goto(origin);
  await expect(page.getByRole('link', { name: 'Made by Cesar Couto' })).toHaveAttribute(
    'href',
    'https://www.cesarcouto.com',
  );
  await page.getByRole('link', { name: 'Tailwind', exact: true }).click();
  const guides = {
    Tailwind: ['docs'],
    HTML: ['standalone', 'docs'],
    React: ['docs'],
  };
  const commands = {
    Tailwind: ['bunx formafui init'],
    HTML: ['bunx formafui install', 'fui build -i "./templates/**/*.html" -o ./public/'],
    React: ['bun add formafui'],
  };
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
    await expect(steps.filter({ hasText: 'fui search' })).toContainText(
      'fui docs alert-dialog --format ' + tab.toLowerCase(),
    );
    for (const command of commands[tab])
      await expect(steps.filter({ hasText: command }).first()).toBeVisible();
    if (tab === 'HTML') await checkPaste(browser, await steps.allTextContents());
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
  for (const name of ['standalone', 'docs']) {
    await expect(
      plain.locator(`.without-script a[download][href="/release/${archive(name)}"]`),
    ).toBeVisible();
  }
  const snippets = plain.locator('.without-script pre code');
  for (const command of Object.values(commands).flat())
    await expect(snippets.filter({ hasText: command }).first()).toBeVisible();
  // The stylesheet once where the app starts, and then the component.
  const steps = plain.locator('.without-script #react pre code');
  for (const line of ["import 'formafui/styles.css'", "from 'formafui/react'"])
    await expect(steps.filter({ hasText: line })).toBeVisible();
  const docs = 'dist/release/' + archive('docs');
  const listed = new Set(
    execFileSync('unzip', ['-Z1', docs], { encoding: 'utf8' }).trim().split('\n'),
  );
  for (const name of [
    'llms.txt',
    'components/dialog.md',
    'components/dialog/closes-after-saving.md',
    'guides/installation.md',
    'patterns/sign-in.md',
    'tokens.md',
    'changelog.md',
    'forma-ui-catalog.json',
    'skills/forma-ui/SKILL.md',
  ]) {
    const response = await plain.request.get(origin + '/' + name);
    assert.equal(response.status(), 200, name);
    const content = await response.body();
    assert.ok(
      content.equals(execFileSync('unzip', ['-p', docs, name], { maxBuffer: 8 * 1024 * 1024 })),
      name,
    );
    if (name === 'llms.txt') {
      assert.match(content.toString(), /\.\/components\/alert-dialog\.md/);
      for (const [, page] of content.toString().matchAll(/\]\(\.\/([^)]+)\)/g))
        assert.ok(listed.has(page), 'The docs ZIP has ' + page);
    }
    if (name === 'forma-ui-catalog.json') {
      const catalog = JSON.parse(content);
      assert.equal(catalog.version, version);
      for (const entry of catalog.components)
        for (const example of entry.examples) {
          const path =
            'components/' + entry.id + (example.id === 'default' ? '' : '/' + example.id) + '.md';
          assert.ok(listed.has(path), path);
          const page = await readFile('dist/' + path, 'utf8');
          for (const format of ['html', 'react', 'tailwind'])
            assert.ok(page.includes(example[format].trimEnd()), path + ' ' + format);
        }
    }
  }
  await plain.close();
});
await rm(project, { recursive: true, force: true });
console.log(
  'Verified the packed package and all downloads from the installation guide, including links without JavaScript.',
);
