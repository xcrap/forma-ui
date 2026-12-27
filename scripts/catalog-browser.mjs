import assert from 'node:assert/strict';
import { cp, glob, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

// The local coordinator owns one immutable site. A standalone check takes a snapshot
// because another command can replace dist while a page still needs its lazy chunks.
export const site =
  process.env.FUI_CHECK_SITE ?? fileURLToPath(new URL('../dist/', import.meta.url));

// The site under test is immutable. Serve its built assets byte for byte without
// compressing each stylesheet and module again for every new browser context.
// Routes, missing files and the loading checks keep Vite's normal preview server.
function builtAssets(build, letters) {
  return {
    name: 'built-check-assets',
    async configurePreviewServer(server) {
      const types = { js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
      const files = new Map();
      for await (const path of glob('{assets,forma}/**/*.{js,css,woff2}', { cwd: build })) {
        const type = types[path.split('.').at(-1)];
        files.set('/' + path.replaceAll('\\', '/'), { type, path: join(build, path) });
      }
      server.middlewares.use((request, response, next) => {
        const file = files.get(request.url);
        if (!file || request.method !== 'GET') return next();
        file.body ??= readFile(file.path).then((body) =>
          letters && request.url === '/forma/styles/index.css' ? body + letters : body,
        );
        file.body.then((body) => {
          response.setHeader('content-type', file.type);
          response.setHeader('cache-control', 'public, max-age=3600, immutable');
          response.end(body);
        }, next);
      });
    },
  };
}

/**
 * The letters of a page without a font of its own, as wide as the ones of Linux. So what has no
 * room there has none on a Mac either, and is found before GitHub finds it.
 */
export const wideLetters = '\n:root { font-family: Verdana, "DejaVu Sans", sans-serif }\n';

export async function withCatalog(run, { plugins = [], assets = true, letters = '' } = {}) {
  const snapshot = !process.env.FUI_CHECK_SITE;
  const build = snapshot ? await mkdtemp(join(tmpdir(), 'forma-catalog-check-')) : site;
  let server;
  let browser;
  try {
    if (snapshot) await cp(site, build, { recursive: true });
    server = await preview({
      configFile: false,
      appType: 'mpa',
      plugins: [unknownPage(), ...plugins, assets && builtAssets(build, letters)],
      build: { outDir: build },
      preview: { host: '127.0.0.1', port: 0 },
    });
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    browser = await launch();
    await run(browser, origin);
  } finally {
    await browser?.close();
    if (server) await new Promise((resolve) => server.httpServer.close(resolve));
    if (snapshot) await rm(build, { recursive: true, force: true });
  }
}

/**
 * Opens the page of a component. The page that was open stays until the next one can be drawn
 * whole, so the address alone does not say which of them is there.
 */
export async function openComponent(page, origin, id) {
  await page.goto(origin + addressOf(id));
  // Many pages start at once here. How fast one opens is a matter for check-loading.
  await page.waitForFunction(
    (name) => Boolean(document.querySelector(`.detail-stage[data-example="${name}"]`)),
    id,
    { timeout: patience },
  );
}

/** How many pages are open at once. The machines of GitHub have two processors. */
export const workers = Number(process.env.FUI_CHECK_WORKERS ?? Math.min(4, availableParallelism()));
assert.ok(Number.isInteger(workers) && workers > 0, 'Expected a positive worker count');

/** All of a list, or the part that CHECK_PART=2/3 names. GitHub checks the parts side by side. */
export function share(list) {
  const [part, of] = (process.env.CHECK_PART || '1/1').split('/').map(Number);
  assert.ok(
    Number.isInteger(part) && Number.isInteger(of) && part >= 1 && part <= of,
    'CHECK_PART is a part and how many there are, such as 2/3',
  );
  return list.filter((_, index) => index % of === part - 1);
}

// Report the slowest cases of a full run so later edits can be measured in isolation.
export function timings(total) {
  const name = process.env.FUI_CHECK_SUITE;
  if (!name || !total) return () => () => {};
  const measured = [];
  let last = performance.now();
  return (id) => {
    const start = performance.now();
    return () => {
      const now = performance.now();
      measured.push({ id, elapsed: now - start });
      if (measured.length === total) {
        const slow = measured.sort((a, b) => b.elapsed - a.elapsed).slice(0, 3);
        console.log(
          name + ' slowest',
          slow.map(({ id, elapsed }) => id + ' ' + (elapsed / 1000).toFixed(1) + 's').join(', '),
        );
      } else if (now - last >= 30000) {
        console.log(name + ' ' + measured.length + '/' + total);
        last = now;
      }
    };
  };
}

export async function visitEntries(browser, origin, entries, visit) {
  const measure = timings(entries.length);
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
        const finished = measure(entry.id);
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
        } finally {
          finished();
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
export async function showExample(page, slug, mode) {
  // Recenter during layout, without a separate Playwright round trip for every retry.
  // A mode change can leave the previous version mounted until the new one is ready.
  const selector =
    mode === 'HTML'
      ? '.native-preview[data-drawn] iframe[aria-label$=" HTML example"]'
      : mode === 'React'
        ? '.react-example [data-preview-content] [data-fui]'
        : 'iframe, .react-example [data-preview-content]';
  const ready = await page
    .waitForFunction(
      ({ slug, selector, single }) => {
        const sections = document.querySelectorAll(`[data-doc-example="${CSS.escape(slug)}"]`);
        if (sections.length !== 1) return false;
        const section = sections[0];
        // Only the preview starts its lazy frame. Centering the entire example can
        // put a long code block in the viewport while its preview stays above it.
        const stage = section.querySelector('.detail-stage') ?? section;
        const { top, bottom } = stage.getBoundingClientRect();
        if (top > innerHeight / 2 || bottom < innerHeight / 2)
          stage.scrollIntoView({ block: 'center', behavior: 'instant' });
        return single
          ? section.querySelectorAll(selector).length === 1
          : !!section.querySelector(selector);
      },
      { slug, selector, single: mode === 'HTML' },
      { timeout: patience },
    )
    .catch((cause) => {
      const where = `${page.url()}#${slug} ${mode ?? 'preview'} at ${page.viewportSize()?.width}px`;
      throw new Error('Could not show ' + where, { cause });
    });
  await ready.dispose();
}

export async function fitsViewport(page, root) {
  // Both the srcdoc preview and its catalog page are same origin. Measure both in
  // one browser turn, and keep retrying while WebKit still reports the old width.
  await expect
    .poll(
      () =>
        root.evaluate((element) => {
          if (!element.isConnected) throw new Error('Detached preview during viewport check');
          const view = element.ownerDocument.defaultView;
          const fits = (win) => win.document.documentElement.scrollWidth - win.innerWidth <= 1;
          return { preview: fits(view), catalog: fits(view.top) };
        }),
      'Preview and catalog fit ' + page.url(),
    )
    .toEqual({ preview: true, catalog: true });
}

export async function selectLanguage(page, name) {
  const option = languageOption(page, name);
  await option.click();
  await expect(option).toBeChecked();
}
