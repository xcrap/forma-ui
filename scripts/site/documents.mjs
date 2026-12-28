/* The files that a server sends: their heads, their links, and what they say without JavaScript. */
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';
import { expect } from '../patience.mjs';
import { addressOf, guideIds } from '../../catalog/addresses.ts';
import { catalogData } from '../catalog-data.mjs';
import { files, read } from './files.mjs';

/** Every page is a file with its own title, so a search engine and a plain browser find them all. */
async function checkFiles(browser, origin) {
  const { intros } = await catalogData();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const about = new Map();
  const linked = new Set();
  for (const route of ['overview', ...Object.keys(intros)]) {
    const answer = await page.goto(origin + addressOf(route));
    assert.equal(answer.status(), 200, route);
    const { title, description, headings, links, words } = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]').content,
      headings: Array.from(
        document.querySelectorAll('h1:not(.without-script-example h1)'),
        (node) => node.textContent,
      ),
      links: [...document.querySelectorAll('main a')].map((link) =>
        link.origin === location.origin ? link.pathname : link.href,
      ),
      words: document.querySelector('main').innerText.length,
    }));
    if (route !== 'overview') {
      assert.equal(title, intros[route].name + ' · Forma UI');
      assert.deepEqual(headings, [intros[route].name], 'The heading of ' + route);
    }
    assert.ok(description.length > 30 && !/[<>]/.test(description), route + ': ' + description);
    for (const text of [title, description]) {
      assert.ok(!about.has(text), `${route} and ${about.get(text)} are both "${text}"`);
      about.set(text, route);
    }
    assert.ok(words > 100, route + ' says something without JavaScript');
    for (const link of links) {
      if (link.startsWith('/')) linked.add(link);
      else
        assert.ok(
          [
            'https://github.com/xcrap/forma-ui/releases',
            'https://tus.io/protocols/resumable-upload',
            'https://www.cesarcouto.com/',
            'https://xcrap.github.io/waka-sans/#download',
          ].includes(link),
          'Unexpected external link ' + link,
        );
    }
  }
  // Without JavaScript too, every component can be reached.
  for (const route of Object.keys(intros))
    if (addressOf(route).startsWith('/components/'))
      assert.ok(linked.has(addressOf(route)), 'A plain link leads to ' + route);
  // Every other link that is written into a file leads somewhere as well.
  for (const link of linked)
    assert.equal((await page.request.get(origin + link)).status(), 200, 'A link leads to ' + link);
  assert.equal((await page.request.get(origin + '/nothing-here/')).status(), 404);
  await context.close();
}

/** Every page says all it has to say without JavaScript, and once more as Markdown. */
async function checkPlainPages(browser, origin) {
  const { guides, recipes, reference, entries } = await catalogData({ agent: true });
  const { guideSections } = await import('../../catalog/guide-sections.ts');
  const page = await browser.newPage({ javaScriptEnabled: false });
  const text = async (path) => {
    const answer = await page.request.get(origin + path);
    assert.equal(answer.status(), 200, path);
    return answer.text();
  };
  const texts = new Map([['/llms.txt', await text('/llms.txt')]]);
  /** Opens a page and reads its text version, which has the same headings. */
  const open = async (route) => {
    const answer = await page.goto(origin + addressOf(route));
    // A server sends about 14 KB before it waits for an answer, so the text costs no second trip.
    const size = gzipSync(await answer.body()).length;
    assert.ok(size < 14_000, `${route} has ${size} bytes`);
    const file = await page.evaluate(() =>
      document.querySelector('link[rel="alternate"][type="text/markdown"]')?.getAttribute('href'),
    );
    assert.equal(file, addressOf(route).slice(0, -1) + '.md', route + ' has a text version');
    texts.set(file, await text(file));
    const known = texts.get('/llms.txt').includes(`](.${file})`);
    assert.ok(known, 'llms.txt has ' + file);
    return texts.get(file);
  };
  const plain = page.locator('.without-script');
  const alone = ['tokens', 'themes', 'patterns', 'changelog'];
  for (const { id } of guides) {
    if (!guideIds.includes(id) && !alone.includes(id)) continue;
    const markdown = await open(id);
    for (const [section, name] of Object.entries(guideSections[id] ?? {})) {
      const place = plain.locator('#' + section);
      await expect(place, `/guides/${id}/#${section}`).toBeAttached();
      if (id !== 'installation') await expect(place.locator('h2')).toHaveText(name);
    }
    const titles = await plain.locator('h2, h3, h4').allTextContents();
    assert.ok(titles.length > 1 || id === 'tokens', id + ' has its parts');
    for (const title of titles) assert.ok(markdown.includes('# ' + title), `${id}.md: ${title}`);
    for (const code of await plain.locator('pre').allTextContents())
      assert.ok(
        // A step of a list stands further in.
        markdown.replace(/^ +/gm, '').includes(code.trim().replace(/^ +/gm, '')),
        `${id}.md: ${code.slice(0, 80)}`,
      );
    assert.ok(!/--_\w/.test(markdown), id + ' names no private variable');
  }
  // Both versions of every example of the guides are in the pages.
  const all = [...texts.values()].join('\n');
  for (const file of files('catalog/guides/*.{html,tsx}'))
    assert.ok(all.includes((await read(file)).trim().split('\n').at(-1)), file + ' is in a guide');
  for (const name of (await read('packages/core/styles/tokens.css')).match(
    /--fui-(?:space|type)-\w+/g,
  ))
    assert.ok(texts.get('/tokens.md').includes(name), 'The tokens have ' + name);
  for (const { id, name } of recipes) {
    const source = (await read(`catalog/patterns/${id}.tsx`)).trim();
    assert.ok(texts.get('/patterns.md').includes(source), 'The patterns have ' + id);
    assert.ok(texts.get('/llms.txt').includes(`[${name}](./patterns/${id}.md)`), id);
    texts.set(`/patterns/${id}.md`, await text(`/patterns/${id}.md`));
    assert.ok(texts.get(`/patterns/${id}.md`).includes(source), id + '.md');
  }
  for (const entry of entries) {
    await open(entry.id);
    const rows = entry.api ?? reference[entry.id];
    await expect(plain.locator('table tbody tr'), entry.id).toHaveCount(rows.length);
    // The rules for the text of the page do not reach the example.
    await expect(plain.locator('.without-script-example')).toHaveCount(0);
  }
  // On a phone the title of a step stands beside its number, not under it.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/guides/installation/');
  const covered = await plain.locator('.steps > li').evaluateAll((steps) =>
    steps.flatMap((step) => {
      const title = step.querySelector('h2, h3');
      const words = new Range();
      words.selectNodeContents(title);
      const number = parseFloat(getComputedStyle(step, '::before').inlineSize);
      const start = words.getBoundingClientRect().left - step.getBoundingClientRect().left;
      return start < number ? title.textContent : [];
    }),
  );
  assert.deepEqual(covered, [], 'Titles of steps under their number');
  // Whatever one text leads to is there.
  const asked = new Set();
  for (const [file, content] of texts)
    for (const [, link] of content
      .replace(/^( *)~~~[^]*?^\1~~~/gm, '')
      .matchAll(/\]\(([./][^)#]*)/g))
      asked.add(new URL(link, origin + file).pathname);
  assert.ok(asked.size > 400 || asked.size > entries.length, asked.size + ' links in the texts');
  for (const path of asked) await text(path);
  await page.close();
}

/** The development server has the same pages, also after somebody has asked for one as text. */
async function checkDevelopment() {
  // This check reads both responses from one server. Editing a file during the check
  // must not restart it mid-request or leave a new listener after close().
  const server = await createServer({
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, watch: null },
  });
  try {
    await server.listen();
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    for (const [path, start] of [
      ['/guides/uploads.md', '# Uploads'],
      ['/guides/uploads/', '<!doctype html>'],
    ]) {
      const answer = await fetch(origin + path);
      assert.equal(answer.status, 200, path);
      assert.ok((await answer.text()).startsWith(start), path);
    }
  } finally {
    await server.close();
  }
}

/** The page for an unknown address belongs to no section, and looks like every other page. */
async function checkUnknownAddress(page, origin) {
  const top = () =>
    page
      .locator('#main-content:not(.still) h1')
      .evaluate((title) => title.getBoundingClientRect().top);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('.top-links [aria-current]')).toHaveCount(0);
  const place = await top();
  await page.goto(origin + '/components/button/');
  await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
  assert.equal(await top(), place, 'The heading stands where it always does');
  await page.context().close();
}

/** Addresses that somebody saved or sent before every page had its own still lead to the page. */
async function checkOldAddresses(page, origin) {
  for (const [old, now] of [
    ['#/button', '/components/button/'],
    ['#/button?size=large&section=reference', '/components/button/?size=large#reference'],
    ['#/modal', '/components/dialog/'],
    ['#/phone', '/components/phone-input/'],
    ['#/theming?section=modes', '/guides/theming/#modes'],
    ['#/themes', '/themes/'],
    ['#/overview?section=components', '/components/'],
    ['#/overview', '/'],
  ]) {
    await page.goto('about:blank');
    await page.goto(origin + '/' + old);
    await expect(page).toHaveURL(origin + now);
    await expect(page.locator('#main-content:not(.still) h1').first()).toBeVisible();
    // Typed while the site is open, it is only another fragment for the browser.
    await page.goto(origin + '/tokens/');
    await page.evaluate((hash) => (location.hash = hash), old);
    await expect(page).toHaveURL(origin + now);
  }
  await page.context().close();
}

/** The showcase opens in the mode that the visitor chose, and goes from page to page smoothly. */
async function checkHeads(open) {
  // The browser draws the empty page and its own scrollbars in the mode the visitor chose.
  const pages = files('examples/html/**/*.html');
  assert.ok(pages.length > 20, 'the showcase has its pages');
  // Each has the script of the theming guide. Norte keeps a mode of its own under another name.
  const guide = await read('catalog/components/GuidesTheming.tsx');
  const [early] = guide.match(/^ {4}<script>\n {6}\/\/ Shows the saved mode[^]*?^ {4}<\/script>/m);
  for (const path of pages) {
    const [head] = (await read(path)).split('</head>');
    const own = path.includes('/norte/') ? early.replace('forma-theme', 'norte-theme') : early;
    assert.ok(head.includes(own), path + ': the script of the guide shows the saved mode');
  }
  for (const path of ['', ...pages]) {
    const page = await open(path, { colorScheme: 'light', reducedMotion: 'no-preference' }, [
      () => {
        for (const key of ['forma-theme', 'norte-theme']) localStorage.setItem(key, 'dark');
      },
    ]);
    const head = await page.evaluate(() => ({
      mode: document.documentElement.dataset.theme,
      scheme: document.querySelector('meta[name="color-scheme"]')?.content,
      rules: Array.from(document.querySelectorAll('script[type="speculationrules"]'), (script) =>
        JSON.parse(script.text),
      ),
      fades: Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .some(
          (rule) =>
            rule.conditionText === '(prefers-reduced-motion: no-preference)' &&
            Array.from(rule.cssRules).some((one) => one instanceof CSSViewTransitionRule),
        ),
      hints: Array.from(document.querySelectorAll('[title]:not(iframe)'), (one) => one.outerHTML),
    }));
    assert.deepEqual(head.hints, [], path + ': the browser draws no hint of its own');
    assert.equal(head.scheme, head.mode === 'dark' ? 'dark' : 'light', path + ': color-scheme');
    // The first page of the folder only leads to the others.
    if (path && path !== 'examples/html/index.html') {
      assert.ok(head.fades, path + ': the way to the next page fades');
      assert.equal(head.rules.length, 1, path + ': the next page is fetched ahead');
    }
    await page.context().close();
  }
}

export const documents = {
  files: ({ browser, origin }) => checkFiles(browser, origin),
  'plain-pages': ({ browser, origin }) => checkPlainPages(browser, origin),
  development: checkDevelopment,
  'unknown-address': async ({ open, origin }) =>
    checkUnknownAddress(await open('components/nothing-here/'), origin),
  'old-addresses': async ({ open, origin }) => checkOldAddresses(await open(''), origin),
  heads: ({ open }) => checkHeads(open),
};
