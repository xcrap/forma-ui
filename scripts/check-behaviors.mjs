import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { parseAst } from 'vite';
import { fixtureScripts } from './behavior-fixture.mjs';
import { isHarmless } from './engine.mjs';
import { expect, leave, lookOut, patience, watch } from './patience.mjs';
import {
  openComponent,
  previewRoot,
  selectLanguage,
  share,
  timings,
  workers,
  showExample,
  wideLetters,
  withCatalog,
} from './catalog-browser.mjs';

// A repeated key in an object literal silently drops the earlier test before Object.entries.
async function suite(file) {
  const url = new URL('./behaviors/' + file, import.meta.url);
  const ast = parseAst(await readFile(url, 'utf8'));
  const cases = ast.body.find((node) => node.type === 'ExportDefaultDeclaration')?.declaration;
  const seen = new Set();
  for (const { key, computed } of cases?.properties ?? []) {
    if (!key || computed) continue;
    const id = key.name ?? key.value;
    assert.ok(!seen.has(id), 'Duplicate behavior in ' + file + ': ' + id);
    seen.add(id);
  }
  return { file, ...(await import(url.href)) };
}

const directory = new URL('./behaviors/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.mjs')).sort();
const args = process.argv.slice(2);
const watching = args.includes('--watch');
if (watching) args.splice(args.indexOf('--watch'), 1);
const filter = args[0] === '--suite' ? args.splice(0, 2)[1] + '.mjs' : undefined;
if (watching)
  assert.ok(
    filter === 'narrow.mjs' && process.env.FUI_CHECK_SITE,
    'CSS watch needs check:changed --suite narrow',
  );
if (filter) assert.ok(files.includes(filter), 'Unknown behavior suite ' + filter);
const modules = await Promise.all((filter ? [filter] : files).map(suite));

// A standalone suite (true) also works with a library-only build. Lists identify
// cases that create their own scene but may still visit the docs in another tab.
// A blank fixture navigates directly to a document served at the supplied origin.
const wanted = modules.flatMap(({ file, fixture, default: checks }) =>
  Object.entries(checks)
    .filter(([id]) => !args.length || args.includes(id))
    .flatMap(([id, run]) =>
      (run.modes ?? ['HTML', 'React']).map((mode) => ({
        file,
        id,
        run,
        fixture: fixture === 'blank' ? 'blank' : fixture === true || fixture?.includes(id),
        mode,
      })),
    ),
);
const known = new Set(wanted.map(({ id }) => id));
assert.ok(
  args.every((id) => known.has(id)),
  'No behavior check for ' + args.filter((id) => !known.has(id)),
);
const selected = share(wanted);
// Start the longest checks early within each part so other workers needn't wait at the end.
const priority = ({ file, id }) => {
  if (file === 'uploads.mjs' || (file === 'finish.mjs' && id === 'dialog')) return 2;
  // Full server round trips and delayed hovers overlap better with the short
  // cases than with one another at the end of the queue.
  if (file === 'sent-forms.mjs' || id === 'hover-card') return 1;
  return 0;
};
const jobs = [...selected].sort((a, b) => priority(b) - priority(a));
const total = jobs.length;
const measure = timings(total);
const single = jobs.filter(({ run }) => run.modes).length;
const faults = [];

// A real origin for tests that create their own page, with the standalone stylesheet for React.
const fixturePage = {
  name: 'behavior-fixtures',
  configurePreviewServer(server) {
    server.middlewares.use('/__fixture', (_request, response) => {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end(
        '<!doctype html><html lang="en" data-fui="page"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fixture</title><link rel="stylesheet" href="/forma/styles/index.css"><body></body></html>',
      );
    });
  },
};
const plugins = [fixturePage, fixtureScripts, ...modules.flatMap((module) => module.plugins ?? [])];
await withCatalog(
  async (browser, origin) => {
    lookOut(browser);
    async function worker() {
      for (let job; (job = jobs.shift());) {
        const { id, mode, run, file, fixture } = job;
        const finished = measure(file + ' ' + id + '/' + mode);
        const page = await browser.newPage({
          viewport: { width: 1366, height: 900 },
          reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(patience);
        const watched = await watch(page);
        const report = (message) => faults.push(file + ' ' + id + '/' + mode + ': ' + message);
        page.on('pageerror', (error) => isHarmless(error.message) || report(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error' && !isHarmless(message.text())) report(message.text());
        });
        try {
          if (fixture === true) await page.goto(origin + '/__fixture');
          if (!fixture) {
            // Start in the requested language so a throwaway Tailwind preview never mounts.
            // Keep the real click and its checked-state assertion, and leave reloads untouched.
            const seed = await page.addInitScript((language) => {
              if (window === window.top) localStorage.setItem('forma-docs-language', language);
            }, mode.toLowerCase());
            await openComponent(page, origin, id);
            await seed.dispose();
            await selectLanguage(page, mode);
            await showExample(page, 'overview');
            await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
          }
          const example = (slug = 'overview') => {
            assert.ok(!fixture, 'A fixture cannot use a catalog example');
            return previewRoot(page.locator('[data-doc-example="' + slug + '"]'), mode);
          };
          await run({ page, mode, origin, example, expect, assert });
        } catch (error) {
          report(error.message);
          const frozen = await watched.frozen();
          if (frozen) report('the page ' + frozen);
        } finally {
          await leave(page);
          finished();
        }
      }
    }
    async function check() {
      await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, worker));
      assert.deepEqual(faults, [], 'Behavior failures');
      console.log(
        `Passed ${total} behavior checks in HTML and React, ${single} of them in one alone.`,
      );
    }
    if (!watching) return check();

    // Keep the browser and server, but open a fresh isolated page on every edit.
    const { watch: changes } = await import('node:fs');
    const { buildStyles } = await import('./build-styles.mjs');
    const { buildSheets } = await import('./build-forma.mjs');
    const { join } = await import('node:path');
    async function rerun() {
      const start = performance.now();
      try {
        await buildStyles();
        await buildSheets(join(process.env.FUI_CHECK_SITE, 'forma'));
        jobs.splice(0, jobs.length, ...selected);
        faults.length = 0;
        await check();
      } catch (error) {
        console.error(error);
      }
      console.log('Watching Forma styles (' + Math.round(performance.now() - start) + ' ms)');
    }
    // Subscribe before the first run. Coalesce editor saves and keep the last
    // change even when it arrives while a browser is still checking the previous one.
    let dirty = false;
    let running = false;
    async function refresh() {
      dirty = true;
      if (running) return;
      running = true;
      while (dirty) {
        dirty = false;
        await rerun();
      }
      running = false;
    }
    const done = Promise.withResolvers();
    const watcher = changes('packages', { recursive: true }, (_, file) => {
      const name = file?.replaceAll('\\', '/');
      if (
        !name ||
        /^(?:core\/tailwind|tailwind)\/.*\.css$/.test(name) ||
        /^core\/src\/essentials\/assets\/(?:icons|flags)\.css$/.test(name) ||
        /^core\/styles\/(?:base|index|tokens|typography)\.css$/.test(name)
      )
        refresh();
    });
    watcher.on('error', done.reject);
    process.once('SIGINT', done.resolve);
    try {
      await refresh();
      await done.promise;
    } finally {
      watcher.close();
    }
  },
  { plugins, assets: !watching, letters: wideLetters },
);
