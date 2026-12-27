/*
  The site and the showcase as they were built. Each check stands alone, several run at the same time,
  and every one that fails is told at the end. A name runs one: `node scripts/check-site.mjs changelog`.
*/
import assert from 'node:assert/strict';
import { share, withCatalog, workers } from './catalog-browser.mjs';
import { patience } from './patience.mjs';
import { cms } from './site/cms.mjs';
import { code } from './site/code.mjs';
import { downloads } from './site/downloads.mjs';
import { documents } from './site/documents.mjs';
import { pages } from './site/pages.mjs';
import { promptdeck } from './site/promptdeck.mjs';
import { showcase } from './site/showcase.mjs';
import { texts } from './site/texts.mjs';

const groups = [texts, code, documents, pages, showcase, cms, promptdeck, downloads];
const checks = Object.assign({}, ...groups);
const all = Object.keys(checks);
assert.equal(all.length, groups.flatMap(Object.keys).length, 'Every check has a name of its own');
const asked = process.argv.slice(2);
const names = asked.length ? asked : share(all);
assert.ok(
  names.every((name) => Object.hasOwn(checks, name)),
  'The checks are ' + all.join(', '),
);

const failed = [];
await withCatalog(async (browser, origin) => {
  /** Runs one check with pages of its own, and closes those that it leaves open. */
  async function run(name) {
    const contexts = [];
    const open = async (path, { now, ...options } = {}, prepare) => {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        ...options,
      });
      contexts.push(context);
      if (prepare) await context.addInitScript(...prepare);
      if (now) await context.clock.setFixedTime(now);
      const page = await context.newPage();
      page.setDefaultTimeout(patience);
      await page.goto(origin + '/' + path);
      return page;
    };
    const start = performance.now();
    let result = 'ok  ';
    try {
      await checks[name]({ browser, origin, open });
    } catch (error) {
      result = 'FAIL';
      failed.push([name, error]);
    }
    await Promise.all(contexts.map((context) => context.close()));
    console.log(result, name, Math.round((performance.now() - start) / 1000) + ' s');
  }
  const waiting = [...names];
  const worker = async () => {
    while (waiting.length) await run(waiting.shift());
  };
  await Promise.all(Array.from({ length: Math.min(workers, names.length) }, worker));
});
for (const [name, error] of failed) console.error('\n' + name + '\n' + error.stack);
if (failed.length) {
  console.error(
    `\n${failed.length} of ${names.length} failed: ${failed.map(([name]) => name).join(' ')}`,
  );
  process.exitCode = 1;
} else console.log(`Passed ${names.length} checks of the site and the showcase.`);
