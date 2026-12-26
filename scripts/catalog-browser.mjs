import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';
import { addressOf } from '../catalog/addresses.ts';
import { unknownPage } from './build-pages.mjs';
import { isHarmless, launch } from './engine.mjs';
import { expect, leave, patience, watch } from './patience.mjs';

export const snippets = new URL('../catalog/snippets/', import.meta.url);
export const variants = new URL('../catalog/variants/', import.meta.url);

async function pairs(directory) {
  const files = await readdir(directory);
  const stems = (extension) =>
    files
      .filter((file) => file.endsWith(extension))
      .map((file) => file.slice(0, -extension.length))
      .sort();
  assert.deepEqual(
    stems('.html'),
    stems('.tsx'),
    'Missing HTML/React counterpart in ' + directory.pathname,
  );
  return stems('.html');
}

export const componentIds = () => pairs(snippets);

export async function catalogEntries() {
  const ids = await componentIds();
  const variantDirs = await readdir(variants);
  assert.ok(
    variantDirs.every((id) => ids.includes(id)),
    'Unknown variant directory',
  );
  const entries = await Promise.all(
    ids.map(async (id) => ({
      id,
      variants: variantDirs.includes(id) ? await pairs(new URL(id + '/', variants)) : [],
    })),
  );
  const requested = process.argv.slice(2);
  assert.ok(
    requested.every((id) => ids.includes(id)),
    'Unknown component argument',
  );
  return requested.length ? entries.filter(({ id }) => requested.includes(id)) : entries;
}

export async function withCatalog(run) {
  // A second check can rebuild dist while an earlier browser still needs its lazy chunks.
  const build = await mkdtemp(join(tmpdir(), 'forma-catalog-check-'));
  let server;
  let browser;
  try {
    await cp(new URL('../dist/', import.meta.url), build, { recursive: true });
    server = await preview({
      configFile: false,
      appType: 'mpa',
      plugins: [unknownPage()],
      build: { outDir: build },
      preview: { host: '127.0.0.1', port: 0 },
    });
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await launch();
    await run(browser, origin);
  } finally {
    await browser?.close();
    if (server) await new Promise((resolve) => server.httpServer.close(resolve));
    await rm(build, { recursive: true, force: true });
  }
}

/**
 * Opens the page of a component. The page that was open stays until the next one can be drawn
 * whole, so the address alone does not say which of them is there.
 */
export async function openComponent(page, origin, id) {
  await page.goto(origin + addressOf(id));
  // Many pages start at once here. How fast one opens is a matter for check-loading.
  await expect(page.locator(`.detail-stage[data-example="${id}"]`).first()).toBeAttached();
}

/** How many pages are open at once. The machines of GitHub have two processors. */
export const workers = Math.min(4, availableParallelism());

/** All of a list, or the part that CHECK_PART=2/3 names. GitHub checks the parts side by side. */
export function share(list) {
  const [part, of] = (process.env.CHECK_PART || '1/1').split('/').map(Number);
  assert.ok(part >= 1 && part <= of, 'CHECK_PART is a part and how many there are, such as 2/3');
  return list.filter((_, index) => index % of === part - 1);
}

export async function visitEntries(browser, origin, entries, visit) {
  const pending = [...entries];
  const faults = [];
  async function open() {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 900 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(patience);
    page.on(
      'pageerror',
      ({ message }) => isHarmless(message) || faults.push(page.url() + ' ' + message),
    );
    page.on('response', (response) => {
      if (response.status() >= 400) faults.push(response.status() + ' ' + response.url());
    });
    return { page, watched: await watch(page) };
  }
  async function worker() {
    let { page, watched } = await open();
    try {
      while (pending.length) {
        const entry = pending.shift();
        try {
          await openComponent(page, origin, entry.id);
          await visit(page, entry);
        } catch (error) {
          faults.push(entry.id + ': ' + error.message);
          const frozen = await watched.frozen();
          if (!frozen) continue;
          faults.push(entry.id + ': the page ' + frozen);
          // The others are not to blame, so they get a page that answers.
          await leave(page);
          ({ page, watched } = await open());
        }
      }
    } finally {
      await leave(page);
    }
  }
  await Promise.all(Array.from({ length: Math.min(workers, entries.length) }, worker));
  assert.deepEqual(faults, [], 'Catalog failures');
}

/** A behavior check for 'HTML' or 'React' alone. The other one is not run and not counted. */
export const only = (mode, run) => Object.assign(run, { modes: [mode] });

/** One option at the top of a component page. */
export function languageOption(page, language) {
  return page
    .getByRole('group', { name: 'Example language' })
    .getByRole('radio', { name: language, exact: true });
}

export function previewRoot(section, language) {
  return language !== 'React'
    ? section.frameLocator('iframe').locator('[data-preview-content]')
    : section.locator('.react-example [data-preview-content]');
}

/**
 * Examples load when they come near the window, and the ones above push the next ones away as they
 * grow. So this goes back to the example until it is there, and leaves it in the middle. A busy
 * machine with four pages open can take a while for that.
 */
export async function showExample(page, slug) {
  const section = page.locator('[data-doc-example="' + slug + '"]');
  await revealPreview(
    section,
    section.locator('iframe, .react-example [data-preview-content]').first(),
  );
}

export async function revealPreview(section, loaded) {
  const center = () =>
    section.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(async () => {
    await center();
    await expect(loaded).toBeAttached({ timeout: 250 });
  }).toPass({ timeout: patience, intervals: [50] });
  await center();
}

export async function fitsViewport(page, root) {
  const overflow = (element) =>
    Math.max(
      0,
      element.ownerDocument.documentElement.scrollWidth -
        element.ownerDocument.defaultView.innerWidth,
    );
  // Safari still gives the width of the window before for a moment.
  for (const [name, shown] of [
    ['Preview', root],
    ['Catalog', page.locator('html')],
  ])
    await expect
      .poll(() => shown.evaluate(overflow), name + ' overflows its viewport')
      .toBeLessThanOrEqual(1);
}

export async function selectLanguage(page, name) {
  const option = languageOption(page, name);
  await option.click();
  await expect(option).toBeChecked();
}
