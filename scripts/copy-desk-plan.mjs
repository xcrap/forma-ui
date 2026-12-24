/*
  The editorial desk in examples/html shows its plan before its script runs, and without it. That
  plan is a copy of what demo.js draws from plan.js and the story register. This script draws it
  from the built site and saves it in index.html. With --check it writes nothing, and fails when
  the saved copy is out of date.

  Both read dist, so build first: npm run build && node scripts/copy-desk-plan.mjs [--check]
*/
import assert from 'node:assert/strict';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { withCatalog } from './catalog-browser.mjs';

const name = 'examples/html/index.html';
const file = fileURLToPath(new URL('../' + name, import.meta.url));
const register = 'tbody[id="stories"]';

// What demo.js fills in, as tag[attribute]. The same words find an element in the page and here.
const drawings = ['div[data-plan]', 'div[data-proof-spread]', 'span[class="thumb"]'];
const copies = [
  ...drawings,
  'strong[data-to-send]',
  'a[data-status-filter]',
  'span[data-proof-pages]',
  'h2[data-proof-title]',
  'p[data-proof-summary]',
  'div[data-proof-facts]',
  'span[class="row-pages"]',
  'td[data-pages]',
];

/** Replaces the content of every element that matches, in document order. */
function fill(html, copy, contentOf) {
  const [, tag, attribute] = copy.match(/^(\w+)\[(.+)\]$/);
  const openings = new RegExp(`<${tag}\\b[^>]*\\s${attribute}(?:="[^"]*")?(?=[\\s>])[^>]*>`, 'g');
  const tags = new RegExp(`<(/?)${tag}\\b`, 'g');
  let filled = '';
  let from = 0;
  let count = 0;
  for (const opening of html.matchAll(openings)) {
    const start = opening.index + opening[0].length;
    tags.lastIndex = start;
    let end;
    for (let depth = 1; depth; depth += end[1] ? -1 : 1) {
      end = tags.exec(html);
      assert.ok(end, name + ': ' + copy + ' is not closed');
    }
    filled += html.slice(from, start) + contentOf(count++, html.slice(start, end.index));
    from = end.index;
  }
  assert.ok(count, name + ' has no ' + copy);
  return { html: filled + html.slice(from), count };
}

/** Runs in the page: what the script drew, without what it adds for people who use it. */
function readCopies(copies) {
  const live = ['role', 'tabindex', 'aria-selected', 'aria-describedby', 'draggable'];
  const own = ['data-face', 'data-movable'];
  const contentOf = (element) => {
    const copy = element.cloneNode(true);
    for (const child of copy.querySelectorAll('*')) {
      for (const attribute of [...live, ...own]) child.removeAttribute(attribute);
      if (child.matches('div[aria-labelledby]')) child.removeAttribute('aria-labelledby');
      // The build adds a hash to the names of the photographs.
      if (child.matches('img')) {
        const photo = new URL(child.src).pathname.split('/').pop();
        child.setAttribute('src', './art/' + photo.replace(/-[\w-]{8}(?=\.\w+$)/, ''));
      }
    }
    return (
      copy.innerHTML
        .replace(/ (data-[\w-]+)=""/g, ' $1')
        // The words come from the register, with the line breaks they happen to have there.
        .replace(/\s+/g, ' ')
        // One spread on a line, so a change to the plan reads well in a diff.
        .replace(/<ol\b[^>]*>|<\/(?:header|li|ol|section)>/g, '$&\n')
        .trim()
    );
  };
  return {
    rows: [...document.querySelectorAll('#stories > tr')].map((row) => row.dataset.story),
    parts: copies.map((copy) => [...document.querySelectorAll(copy)].map(contentOf)),
  };
}

/** An old build would draw the old plan, and call the old copy up to date. */
async function requireFreshBuild() {
  const root = new URL('../', import.meta.url);
  const built = await stat(new URL('dist/' + name, root)).catch(() => null);
  assert.ok(built, 'There is no dist/' + name + '. Run npm run build first.');
  const directory = new URL('examples/html/', root);
  for (const script of (await readdir(directory)).filter((entry) => entry.endsWith('.js'))) {
    const { mtimeMs } = await stat(new URL(script, directory));
    assert.ok(
      mtimeMs <= built.mtimeMs,
      'dist is older than examples/html/' + script + '. Run npm run build first.',
    );
  }
}

async function draw(source) {
  let stories;
  fill(source, register, (_, rows) => (stories = rows));
  let drawn;
  await withCatalog(async (browser, origin) => {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const faults = [];
    page.on('pageerror', (error) => faults.push(error.message));
    // A plan or drafts kept by an earlier visit are someone's own, not the issue in plan.js.
    await page.addInitScript(() => localStorage.clear());
    // demo.js keeps the drawings it finds in the page, so it starts from a page without them.
    await page.route('**/examples/html/', async (route) => {
      const response = await route.fetch();
      let body = fill(await response.text(), register, () => stories).html;
      for (const drawing of drawings) body = fill(body, drawing, () => '').html;
      await route.fulfill({ response, body });
    });
    await page.goto(origin + '/examples/html/');
    await page
      .locator('html[data-ready]')
      .waitFor({ state: 'attached', timeout: 10_000 })
      .catch(() => faults.push('demo.js did not finish'));
    assert.deepEqual(faults, [], 'The desk has errors');
    drawn = await page.evaluate(readCopies, copies);
  });
  return drawn;
}

const options = { ...(await resolveConfig(file)), filepath: file };
const source = await readFile(file, 'utf8');
await requireFreshBuild();
const { rows, parts } = await draw(source);

// The register reads in page order, so a story that moves in the plan takes its row along.
let { html } = fill(source, register, (_, body) => {
  const saved = new Map(
    [...body.matchAll(/<tr\b[^>]*\sdata-story="([^"]+)"[\s\S]*?<\/tr>/g)].map(([row, story]) => [
      story,
      row,
    ]),
  );
  return '\n' + rows.map((story) => saved.get(story)).join('\n') + '\n';
});
copies.forEach((copy, index) => {
  const contents = parts[index];
  const filled = fill(html, copy, (position) => contents[position]);
  assert.equal(filled.count, contents.length, 'dist does not match ' + name + ' for ' + copy);
  html = filled.html;
});

// Both sides are formatted, so only a difference in the copy itself counts.
const [saved, current] = await Promise.all([format(source, options), format(html, options)]);
if (saved === current) {
  console.log('The saved plan in ' + name + ' is up to date.');
} else if (process.argv.includes('--check')) {
  console.error(
    'The saved plan in ' +
      name +
      ' is out of date: plan.js, pages.js or the register changed after it was copied.\n' +
      'Run npm run build && node scripts/copy-desk-plan.mjs, and commit the result.',
  );
  process.exitCode = 1;
} else {
  await writeFile(file, current);
  console.log('Saved the plan in ' + name + '.');
}
