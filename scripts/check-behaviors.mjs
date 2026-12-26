import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { isHarmless } from './engine.mjs';
import { expect, leave, patience, watch } from './patience.mjs';
import {
  openComponent,
  previewRoot,
  selectLanguage,
  share,
  workers,
  showExample,
  withCatalog,
} from './catalog-browser.mjs';

const directory = new URL('./behaviors/', import.meta.url);
const files = (await readdir(directory)).filter((file) => file.endsWith('.mjs')).sort();
const modules = await Promise.all(files.map((file) => import(new URL(file, directory))));
const requested = process.argv.slice(2);
const wanted = modules
  .flatMap((module) => Object.entries(module.default))
  .filter(([id]) => !requested.length || requested.includes(id));
const known = new Set(wanted.map(([id]) => id));
assert.ok(
  requested.every((id) => known.has(id)),
  'No behavior check for ' + requested.filter((id) => !known.has(id)),
);

const jobs = share(
  wanted.flatMap(([id, run]) =>
    (run.modes ?? ['HTML', 'React']).map((mode) => ({ id, mode, run })),
  ),
);
const total = jobs.length;
const single = jobs.filter(({ run }) => run.modes).length;
const faults = [];
await withCatalog(async (browser, origin) => {
  async function worker() {
    for (let job; (job = jobs.shift());) {
      const { id, mode, run } = job;
      const page = await browser.newPage({
        viewport: { width: 1366, height: 900 },
        reducedMotion: 'reduce',
      });
      page.setDefaultTimeout(patience);
      const watched = await watch(page);
      const report = (message) => faults.push(id + '/' + mode + ': ' + message);
      page.on('pageerror', (error) => isHarmless(error.message) || report(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && !isHarmless(message.text())) report(message.text());
      });
      try {
        await openComponent(page, origin, id);
        await selectLanguage(page, mode);
        // The first example comes with the reader, like all others. The page itself starts at the top.
        await showExample(page, 'overview');
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        const example = (slug = 'overview') =>
          previewRoot(page.locator('[data-doc-example="' + slug + '"]'), mode);
        await run({ page, mode, example, expect, assert });
      } catch (error) {
        report(error.message);
        const frozen = await watched.frozen();
        if (frozen) report('the page ' + frozen);
      } finally {
        await leave(page);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, worker));
});
assert.deepEqual(faults, [], 'Behavior failures');
console.log(`Passed ${total} behavior checks in HTML and React, ${single} of them in one alone.`);
