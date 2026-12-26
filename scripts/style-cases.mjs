import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { browsers } from './build-forma.mjs';

/*
  What the stylesheet does beside other stylesheets, on paper, in forced colors, under a finger and
  in the oldest browsers. The pages hold plain HTML, so nothing here waits for a script.
*/
const root = new URL('../', import.meta.url);
const example = async (path) =>
  (await readFile(new URL(`catalog/${path}.html`, root), 'utf8')).replace(
    /<script[^]*?<\/script>/g,
    '',
  );
const link = '<link rel="stylesheet" href="/forma/styles/index.css">';

export async function checkStyles(browser, url) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url + 'examples/html/');
  const draw = (body, head = link) =>
    page.setContent(
      `<!doctype html><html lang="en" data-fui="page"><head>${head}</head><body>${body}</body></html>`,
      { waitUntil: 'load' },
    );
  const css = (selector, ...names) =>
    page
      .locator(selector)
      .first()
      .evaluate((node, names) => {
        const [property, pseudo] = names[0].split('::').reverse();
        if (pseudo) return getComputedStyle(node, '::' + pseudo)[property];
        const style = getComputedStyle(node);
        return names.length > 1 ? names.map((name) => style[name]) : style[property];
      }, names);

  await checkPaper(page, draw, css);
  await checkForcedColors(page, draw, css);
  await checkOlderBrowsers(page, draw, css);
  await checkNeighbors(page, draw, css);
  await checkShadowRoot(page);
  await checkTogether(page, draw, css);
  await context.close();
  await checkTouch(browser, url);
}

/** A tick, a dot and an icon are backgrounds, which paper leaves out unless they ask. */
async function checkPaper(page, draw, css) {
  await draw(
    `<input type="checkbox" checked data-fui="checkbox"><span data-fui="icon" data-icon="bell"></span>
    <span data-fui="badge" data-dot>Live</span><button data-fui="button">Save</button>
    <article data-fui="card"><p>Text</p></article>
    <section data-theme="dark"><p id="night" style="color: var(--fui-text)">Text</p></section>
    <p id="day" style="color: var(--fui-text)">Text</p>`,
  );
  await page.emulateMedia({ media: 'print' });
  for (const mark of ['input', '[data-fui="icon"]', '[data-fui="button"]'])
    assert.equal(await css(mark, 'printColorAdjust'), 'exact', mark + ' on paper');
  assert.equal(await css('[data-fui="badge"]', 'before::printColorAdjust'), 'exact', 'a dot');
  assert.equal(await css('[data-fui="card"]', 'printColorAdjust'), 'economy', 'a card saves ink');
  assert.equal(await css('#night', 'color'), await css('#day', 'color'), 'dark ink on paper');
  await page.emulateMedia({ media: null });
}

async function checkForcedColors(page, draw, css) {
  await draw(
    (await example('snippets/tree')) +
      '<div data-fui="editor" data-appearance="frameless"><div data-part="document" contenteditable>A</div></div>',
  );
  await page.emulateMedia({ forcedColors: 'active' });
  const row = 'li[data-selected] > [data-part="item"]';
  const still = await css(row, 'backgroundColor', 'color');
  await page.locator(row).first().hover();
  assert.deepEqual(await css(row, 'backgroundColor', 'color'), still, 'the chosen row, pointed at');
  await page.locator('[contenteditable]').focus();
  assert.equal(
    await css('[data-fui="editor"]', 'outlineStyle'),
    'solid',
    'focus in a frameless editor',
  );
  await page.emulateMedia({ forcedColors: 'none' });
  assert.equal(await css('[data-fui="editor"]', 'outlineStyle'), 'none', 'the caret is enough');
}

/** Chrome and Edge 123, Firefox 125 and Safari 17.5 do not have all of these. */
async function checkOlderBrowsers(page, draw, css) {
  const samples =
    '<div><input type="checkbox" role="switch" checked data-fui="switch"></div>' +
    (await example('snippets/stepper'));
  await draw(samples);
  const sizes = async () => {
    // The last step sizes to its text, so a font swap moves every step before it.
    // Wait for the same font on the linked and inline versions of the stylesheet.
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(() =>
      [...document.querySelectorAll('[data-fui="switch"], [data-fui="stepper"] li')].flatMap(
        (node) => {
          const { x, width } = node.getBoundingClientRect();
          const thumb = getComputedStyle(node, '::before');
          const place = getComputedStyle(node).getPropertyValue('--_place');
          return [
            x,
            width,
            parseFloat(thumb.width) || 0,
            parseFloat(thumb.left) || 0,
            Number(place),
          ];
        },
      ),
    );
  };
  const now = await sizes();
  const sources = await page.evaluate(
    async () =>
      await (await fetch('/forma/styles/index.css', { headers: { accept: 'text/css' } })).text(),
  );
  const old = sources.replace(/\b(round|sibling-index|sibling-count)\(/g, 'unknown-$1(');
  assert.notEqual(old, sources, 'the stylesheet has a newer function to take away');
  await draw(samples, `<style>${old}</style>`);
  const then = await sizes();
  assert.equal(then.length, now.length);
  then.forEach((value, at) =>
    assert.ok(Math.abs(value - now[at]) <= 1, `measure ${at}: ${value}, not ${now[at]}`),
  );
  assert.notEqual(await css('[data-fui="switch"]', 'width'), '0px');

  // esbuild once turned "/ 4 * 1rem" into "/4rem", which is no length.
  const { code } = await transform(sources, { loader: 'css', minify: true, target: browsers });
  const broken = code.match(/calc\([^;{}]*\)\/[\d.]+(?:rem|px|em)\b[^;}]*/);
  assert.equal(broken?.[0], undefined, 'a sum that a minifier breaks');
}

/** Other stylesheets and other libraries on the same page. */
async function checkNeighbors(page, draw, css) {
  // The line that the README gives for Tailwind.
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const [layers] = readme.match(/@layer theme, base,[^;]*utilities;/) ?? [];
  assert.ok(layers, 'the README has the line for Tailwind');
  const links = ['description-list', 'banner', 'empty-state'];
  await draw(
    `<button data-fui="button" id="plain">Save</button>
    <button data-fui="button" class="wide">Save</button><div data-fui="card">Text</div>` +
      (await Promise.all(links.map((id) => example('snippets/' + id)))).join(''),
    `<style>${layers}</style>${link}
    <style>
      @layer base {
        *, ::before, ::after { margin: 0; padding: 0; border: 0 solid; }
        a { color: inherit; text-decoration: inherit; }
        button { border-radius: 0; background: transparent; }
      }
      @layer utilities { .wide { padding: 32px; border-radius: 0; } }
    </style>`,
  );
  assert.deepEqual(await css('#plain', 'paddingLeft', 'borderTopWidth', 'borderRadius'), [
    '12px',
    '1px',
    '10px',
  ]);
  assert.deepEqual(
    await css('.wide', 'paddingLeft', 'borderRadius'),
    ['32px', '0px'],
    'a utility wins',
  );
  const lost = await page.evaluate(() =>
    [...document.querySelectorAll('a[href]:not([data-fui])')]
      .filter((node) => !getComputedStyle(node).textDecorationLine.includes('underline'))
      .map((node) => node.textContent.trim()),
  );
  assert.deepEqual(lost, [], 'links that a reset leaves without a line');

  // Menus and titles of other libraries, which bring their own ticks and arrows.
  await draw(
    `<div role="menu" id="other"><div role="menuitemcheckbox" aria-checked="true">One</div>
      <div role="menuitem" aria-haspopup="menu">Two</div></div>
    <h2 data-scope="dialog" data-part="title">Title</h2><h2 id="bare">Title</h2>
    <div data-fui="dropdown"><div role="menu"><button role="menuitemcheckbox" aria-checked="true">One</button></div></div>`,
  );
  assert.equal(
    await css('#other [aria-checked]', 'before::content'),
    'none',
    'a tick of their own',
  );
  assert.equal(
    await css('#other [aria-haspopup]', 'after::content'),
    'none',
    'an arrow of their own',
  );
  assert.notEqual(await css('[data-fui="dropdown"] [aria-checked]', 'before::content'), 'none');
  const type = ['fontSize', 'fontWeight', 'marginTop'];
  assert.deepEqual(await css('[data-scope]', ...type), await css('#bare', ...type));

  // An icon in a tab panel has the size it asks for.
  await draw(
    `<span data-fui="icon" data-size="lg" data-icon="bell" id="alone"></span>
    <div data-fui="tabs"><div role="tabpanel"><span data-fui="icon" data-size="lg" data-icon="bell"></span></div></div>`,
  );
  assert.equal(
    await css('[role="tabpanel"] [data-fui="icon"]', 'width'),
    await css('#alone', 'width'),
  );

  // What scrolls under a header stays under it, whatever the parts do among themselves.
  const above = await Promise.all(
    [
      'rating',
      'otp-input',
      'radio',
      'resizable',
      'carousel',
      'file-upload',
      'file-picker',
      'gallery',
      'heatmap',
      'item',
    ].map(async (id) => `<div>${await example('snippets/' + id)}</div>`),
  );
  await draw(
    `<header style="position: fixed; inset: 0; z-index: 1; background: #fff"></header>` +
      above.join(''),
  );
  const through = await page.evaluate(() => {
    const header = document.querySelector('header');
    const found = new Set();
    for (const node of document.querySelectorAll('body > div *')) {
      const box = node.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      if (!box.width || y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue;
      const top = document.elementFromPoint(x, y);
      if (top !== header)
        found.add(top.closest('[data-fui]')?.dataset.fui ?? top.outerHTML.slice(0, 60));
    }
    return [...found];
  });
  assert.deepEqual(through, [], 'parts above a header with z-index 1');
}

/** The host says that it is a page of its own. Without that word the page around it goes on inside. */
async function checkShadowRoot(page) {
  await page.setContent('<!doctype html><html lang="en"><body></body></html>');
  const button = await page.evaluate(async () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.dataset.fui = 'page';
    host.dataset.theme = 'dark';
    const inside = host.attachShadow({ mode: 'open' });
    inside.innerHTML =
      '<link rel="stylesheet" href="/forma/styles/index.css"><button data-fui="button">Save</button>';
    await new Promise((done) => (inside.firstChild.onload = done));
    const style = getComputedStyle(inside.lastChild);
    return [style.paddingLeft, style.borderRadius, style.getPropertyValue('--fui-accent').trim()];
  });
  assert.deepEqual(button, ['12px', '10px', '#ececf1'], 'a button in a shadow root');
}

/** Parts that stand together: one look, one row, and a list over the page instead of in it. */
async function checkTogether(page, draw, css) {
  const off = '<button data-fui="button" disabled>Publish</button>';
  await draw(
    `<div id="lone">${off}</div><div data-fui="button-group" role="group">${off}${off}</div>`,
  );
  // In a group the fill fades by itself, because the edges between the buttons stay.
  const [, share] = /\/ ([\d.]+)\)$/.exec(
    await css('[data-fui="button-group"] button', 'backgroundColor'),
  ) ?? [null, '1'];
  assert.equal(share, await css('#lone button', 'opacity'), 'a disabled button in a group');

  await draw(
    `<div style="inline-size: 350px">${await example('variants/navbar/page-header')}</div>`,
  );
  const bar = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('[data-fui="navbar"] button')]
      .map((node) => node.getBoundingClientRect())
      .filter(({ width }) => width);
    return {
      count: boxes.length,
      rows: new Set(boxes.map(({ y, height }) => Math.round(y + height / 2))).size,
      heights: new Set(boxes.map(({ height }) => Math.round(height))).size,
    };
  });
  assert.deepEqual(bar, { count: 3, rows: 1, heights: 1 }, 'the buttons of a narrow page header');

  await draw(
    `<fieldset data-fui="pillbox"><legend>Topics</legend><details open><summary>Choose</summary>
      <div data-part="choices"><label><input type="checkbox" data-fui="checkbox">Nature</label></div>
    </details></fieldset><p id="next">Next</p>`,
  );
  const sheet = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const list = box('[data-part="choices"]');
    return { gap: list.top - box('details').bottom, over: list.bottom > box('#next').top };
  });
  assert.deepEqual(sheet, { gap: 6, over: true }, 'the list of a pillbox');
}

/** What is drawn small still answers over 44 px, up and down, and neighbors are of one height. */
async function checkTouch(browser, url) {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 800 },
  });
  const page = await context.newPage();
  await page.goto(url + 'examples/html/');
  const samples = await Promise.all(
    [
      'variants/button-group/formatting-toolbar',
      'variants/composer/team-reply',
      'variants/breadcrumbs/one-line',
      'snippets/brand',
    ].map(example),
  );
  await page.setContent(
    `<!doctype html><html lang="en" data-fui="page"><meta name="viewport" content="width=device-width">
      ${link}<body>${samples.map((html) => `<div style="padding: 24px">${html}</div>`).join('')}</body></html>`,
    { waitUntil: 'load' },
  );
  const found = await page.evaluate(() => {
    const tall = (node) => {
      const box = node.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      let reach = 0;
      while (reach < 30)
        if ([-1, 1].every((way) => node.contains(document.elementFromPoint(x, y + way * reach))))
          reach++;
        else break;
      return reach * 2;
    };
    const height = (selector) =>
      [
        ...new Set([...document.querySelectorAll(selector)].map((node) => node.offsetHeight)),
      ].join();
    return {
      small: [...document.querySelectorAll('button, select, a[href]')]
        .filter((node) => node.offsetWidth && tall(node) < 44)
        .map((node) => (node.ariaLabel ?? node.textContent.trim()) + ' ' + tall(node)),
      tools: height('[data-fui="button-group"] button'),
      actions: height('[data-fui="composer"] :is(select, button)'),
    };
  });
  assert.deepEqual(found, { small: [], tools: '36', actions: '44' }, 'under a finger');
  await context.close();
}
