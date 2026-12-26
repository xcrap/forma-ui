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
  await checkFades(page, draw);
  await checkRooms(page, draw);
  await context.close();
  await checkTouch(browser, url);
  await checkWithoutScripts(browser, url);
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

  await draw(await example('variants/gallery/choose-several'));
  assert.equal(await css('[data-fui="action-bar"]', 'display'), 'flex', 'the bar for pictures');
  await page.emulateMedia({ media: 'print' });
  assert.equal(await css('[data-fui="action-bar"]', 'display'), 'none', 'the bar on paper');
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

  // Firefox before 128 has no @property. The first values that stand in for it must lose to ours.
  const marked = `<select data-fui="select"><option>Lisbon</option></select>
    <div data-fui="table-frame"><div data-part="selection">1 selected</div><table data-fui="table">
      <tbody><tr><td><input type="checkbox" checked data-fui="checkbox"></td></tr></tbody>
    </table></div>`;
  await draw(marked);
  const arrow = await css('select', 'backgroundImage');
  const unregistered = sources
    .replace(/@property --[\w-]+\s*\{[^}]*\}/g, '')
    .replace(/@supports \(\(-webkit-hyphens[^{]*\{/g, '@supports (color: red) {');
  assert.match(unregistered, /@supports \(color: red\)/, 'the first values for that browser');
  await draw(marked, `<style>${unregistered}</style>`);
  assert.equal(await css('select', 'backgroundImage'), arrow, 'the arrow of a select');
  assert.equal(await css('[data-part="selection"]', 'visibility'), 'visible', 'what is chosen');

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

  // A link of its own makes the whole card a target. The links of what is in the card do not.
  for (const holds of [null, 'gallery', 'item', 'stat']) {
    const target = '<a href="#lisbon" data-part="link">Lisbon</a>';
    await draw(
      `<article data-fui="card" style="--fui-duration-fast: 0s; --fui-motion-duration: 0s">
        <h3>Places</h3>${holds ? `<div data-fui="${holds}">${target}</div>` : target}
      </article>`,
    );
    const look = () => css('[data-fui="card"]', 'boxShadow', 'outlineStyle');
    await page.mouse.move(0, 0);
    const rest = await look();
    const { x, y } = await page.locator('h3').boundingBox();
    await page.mouse.move(x + 2, y + 2);
    const hovered = await look();
    await page.keyboard.press('Tab');
    const focused = await look();
    assert.deepEqual(
      [hovered[0] !== rest[0], focused[1]],
      holds ? [false, 'none'] : [true, 'solid'],
      `a card with a link ${holds ? 'in a ' + holds : 'of its own'}`,
    );
  }
}

/** A row that was scrolled, and then has room for all of it, is whole at both ends again. */
async function checkFades(page, draw) {
  const words = ['Every story', 'Drafts', 'Published'];
  await draw(
    `<div id="room" style="inline-size: 160px"><fieldset data-fui="segmented"><legend>Show</legend>
      <div data-part="track">${words.map((word) => `<label><input type="radio" name="show">${word}</label>`).join('')}</div>
    </fieldset></div>`,
  );
  const faded = (size) =>
    page.waitForFunction((size) => {
      const track = document.querySelector('[data-part="track"]');
      return getComputedStyle(track).getPropertyValue('--_fade-start') === size;
    }, size);
  await page.locator('[data-part="track"]').evaluate((track) => (track.scrollLeft = 999));
  await faded('28px');
  await page.locator('#room').evaluate((room) => (room.style.inlineSize = '600px'));
  await faded('0px');
}

/** What stands in a small place is whole, and in the middle of it. */
async function checkRooms(page, draw) {
  const [bar, title, figures] = await Promise.all(
    [
      'variants/sidebar/raised-content',
      'variants/accordion/separate-sections',
      'variants/stat/beside-the-figure',
    ].map(example),
  );
  await draw(
    `<div data-density="compact" style="block-size: 600px">${bar}</div>${title}
    <div id="figures" style="inline-size: 440px">${figures}</div>`,
  );
  const found = await page.evaluate(() => {
    const box = (node) => node.getBoundingClientRect();
    const middle = (node) => box(node).y + box(node).height / 2;
    const person = document.querySelector('[data-fui="sidebar"] [data-part="footer"] > *');
    const summary = [...document.querySelectorAll('[data-fui="accordion"] summary')].find((node) =>
      node.querySelector(':scope > [data-part="icon"]'),
    );
    const lines = (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return new Set([...range.getClientRects()].map(({ y }) => Math.round(y))).size;
    };
    return {
      cut: box(person.querySelector('[data-part="identity"]')).height > box(person).height + 0.1,
      icon:
        Math.abs(middle(summary.querySelector('[data-part="icon"] > *')) - middle(summary)) < 0.3,
      lines: [...document.querySelectorAll('#figures [data-part="value"] bdi')].map(lines),
    };
  });
  assert.deepEqual(found, { cut: false, icon: true, lines: [1, 1] }, 'what is in a small place');

  // More contrast draws the line around a sheet, and none between its two halves.
  await page.emulateMedia({ contrast: 'more' });
  await draw(await example('variants/switch/settings-that-depend'));
  const lines = await page.evaluate(() =>
    ['[data-fui="settings-row"]', '[data-part="options"]'].map((part) => {
      const { borderBlockWidth, borderInlineWidth } = getComputedStyle(
        document.querySelector('[data-layout="cards"] > ' + part),
      );
      return borderBlockWidth + ', ' + borderInlineWidth;
    }),
  );
  assert.deepEqual(lines, ['1px 0px, 1px', '0px 1px, 1px'], 'a sheet with more contrast');
  await page.emulateMedia({ contrast: null });
}

/** What is drawn small still answers over 44 px, up and down, and neighbors are of one height. */
async function checkTouch(browser, url) {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 1200 },
  });
  const page = await context.newPage();
  await page.goto(url + 'examples/html/');
  const samples = await Promise.all(
    [
      'variants/button-group/formatting-toolbar',
      'variants/composer/team-reply',
      'variants/breadcrumbs/one-line',
      'snippets/brand',
      'variants/stepper/revisit-steps',
      'variants/page-header/tabs-below',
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
    const middle = (selector) => {
      const { y, height } = document
        .querySelector('[data-fui="page-header"] ' + selector)
        .getClientRects()[0];
      return y + height / 2;
    };
    return {
      small: [...document.querySelectorAll('button, select, a[href]')]
        .filter((node) => node.offsetWidth && tall(node) < 44)
        .map((node) => (node.ariaLabel ?? node.textContent.trim()) + ' ' + tall(node)),
      tools: height('[data-fui="button-group"] button'),
      actions: height('[data-fui="composer"] :is(select, button)'),
      level: Math.abs(middle('[data-part="title"]') - middle('button')) <= 0.5,
    };
  });
  assert.deepEqual(found, { small: [], tools: '36', actions: '44', level: true }, 'under a finger');
  await context.close();
}

/** The place for new photographs holds the button of the browser, which is wider than a tile. */
async function checkWithoutScripts(browser, url) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(url + 'examples/html/');
  await page.setContent(
    `<!doctype html><html lang="en" data-fui="page">${link}<body><div style="inline-size: 400px">
      ${await example('variants/file-upload/photo-grid')}</div></body></html>`,
    { waitUntil: 'load' },
  );
  const outside = await page.locator('[data-part="dropzone"]').evaluate((place) => {
    const { left, right } = place.getBoundingClientRect();
    return [...place.children]
      .map((node) => node.getBoundingClientRect())
      .filter((box) => box.width > 1 && (box.left < left || box.right > right)).length;
  });
  assert.equal(outside, 0, 'the place for photographs without scripts');
  await page.close();
}
