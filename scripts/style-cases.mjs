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
  await checkMessages(page, draw);
  await checkThumb(page, draw);
  await checkMeasures(page, draw);
  await checkContrast(page, draw, css);
  await context.close();
  await checkTouch(browser, url);
  await checkWithoutScripts(browser, url);
}

/** What is chosen, or belongs together, is told apart by more than its ground. */
async function checkForcedMarks(page, draw, css) {
  const examples = await Promise.all(
    [
      'variants/table/rows-that-open',
      'variants/carousel/thumbnails',
      'variants/carousel/chapter-navigation',
      'variants/kanban/limits-and-actions',
      'variants/input/appearances',
      'variants/navbar/bottom-of-a-phone',
      'variants/navbar/words-under-every-icon',
      'variants/stat/filter-a-list',
      'snippets/compare',
    ].map(example),
  );
  await draw(
    `${examples.join('')}<span data-fui="flag" data-shape="circle"></span>
    <div data-fui="slider"><div data-part="marks"><span>Thin</span></div></div>
    <div data-fui="otp-input"><div data-part="code" data-enhanced><div data-part="slots"><span></span><i></i></div></div></div>
    <span data-fui="kbd" data-appearance="ghost"><kbd>Esc</kbd></span>
    <div data-fui="editor" data-appearance="frameless"><div data-part="document"></div></div>
    <p id="paper" style="border: 1px solid Canvas; color: CanvasText">Text</p>`,
  );
  await page.emulateMedia({ forcedColors: 'active' });
  const paper = await css('#paper', 'borderTopColor');
  const ink = await css('#paper', 'color');
  const [marker, picture] = [':not([data-kind])', '[data-kind="thumbnails"]'].map(
    (kind) => `[data-part="markers"]${kind} > [aria-current="true"]`,
  );
  assert.deepEqual(
    {
      'a row and its detail': await css(
        'tr:has(+ [data-part="detail"]:not([hidden])) > td',
        'borderBottomColor',
      ),
      'the top of an underlined field': await css(
        '[data-appearance="underline"]',
        'borderTopColor',
      ),
      'a key without a cap': await css('[data-fui="kbd"] > kbd', 'borderTopColor'),
      'a bare editor': await css('[data-fui="editor"]', 'borderTopColor'),
      'the number of a slide': await css(marker, 'outlineStyle'),
      'the picture of a slide': await css(picture, 'outlineStyle'),
      'the edge of a flag': await css('[data-fui="flag"]', 'outlineStyle'),
      'a mark of a slider': await css('[data-part="marks"] > span', 'before::backgroundColor'),
      'the dash of a code': await css('[data-part="slots"] > i', 'backgroundColor'),
      'the tick of a figure': await css(
        'dt:has(> [aria-pressed="true"])',
        'after::backgroundColor',
      ),
      'the dot of a lane': await css('[data-lane][data-tone] > header', 'before::backgroundColor'),
      'a bar over the page': await css('[data-placement="bottom"]', 'outlineStyle'),
      'a bar that floats': await css(
        '[data-appearance="floating"] > [data-part="links"]',
        'outlineStyle',
      ),
      'a word on a picture': await css(
        '[data-fui="compare"] [data-part="label"]',
        'backgroundColor',
      ),
    },
    {
      'a row and its detail': paper,
      'the top of an underlined field': paper,
      'a key without a cap': paper,
      'a bare editor': paper,
      'the number of a slide': 'solid',
      'the picture of a slide': 'solid',
      'the edge of a flag': 'solid',
      'a mark of a slider': ink,
      'the dash of a code': ink,
      'the tick of a figure': ink,
      'the dot of a lane': ink,
      'a bar over the page': 'solid',
      'a bar that floats': 'solid',
      'a word on a picture': paper,
    },
    'forced colors',
  );
  // Even an underlined field needs a visible outline when the system removes shadows.
  for (const id of ['#look-soft', '#look-underline']) {
    await page.locator(id).focus();
    assert.deepEqual(
      await css(id, 'outlineStyle', 'outlineWidth', 'outlineOffset'),
      ['solid', '2px', '2px'],
      id + ' focus in forced colors',
    );
  }
  await page.emulateMedia({ forcedColors: 'none' });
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
  await checkForcedMarks(page, draw, css);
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
      'signature',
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

  // A link of its own makes the whole card a target. The links of what is in the card do not. A card
  // without a box stays without one.
  for (const holds of [null, 'gallery', 'item', 'stat', 'nothing around it']) {
    const target = '<a href="#lisbon" data-part="link">Lisbon</a>';
    const bare = holds === 'nothing around it';
    await draw(
      `<article data-fui="card"${bare ? ' data-appearance="frameless"' : ''} style="--fui-duration-fast: 0s; --fui-motion-duration: 0s">
        <h3>Places</h3>${holds && !bare ? `<div data-fui="${holds}">${target}</div>` : target}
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
      bare ? [false, 'solid'] : holds ? [false, 'none'] : [true, 'solid'],
      `a card with a link ${bare ? 'and ' + holds : holds ? 'in a ' + holds : 'of its own'}`,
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

/** What is wrong looks the same wherever a page can write it. */
async function checkMessages(page, draw) {
  const message = '<small data-part="error">Choose a day.</small>';
  await draw(`
    <div data-fui="field"><label for="day">Day</label><input id="day" data-fui="input">${message}</div>
    <label data-fui="settings-row"><span><strong>Digest</strong>${message}</span>
      <input type="checkbox" role="switch" data-fui="switch"></label>
    <div data-fui="settings-row"><div><strong>Digest</strong>${message}</div>
      <button data-fui="button">Change</button></div>
    <fieldset data-fui="checkbox-group"><legend>Topics</legend>
      <label><input type="checkbox" data-fui="checkbox">Sea</label>${message}</fieldset>
    <fieldset data-fui="radio-group"><legend>Size</legend>
      <label><input type="radio" data-fui="radio">One</label>${message}</fieldset>
    <div data-fui="date-picker"><div data-part="fields"><div><label for="from">From</label>
      <input id="from" type="date" data-fui="input">${message}</div></div></div>`);
  const looks = await page.locator('small').evaluateAll((messages) =>
    messages.map((element) => {
      const { color, fontSize, lineHeight, paddingInlineStart } = getComputedStyle(element);
      const { width, maskImage } = getComputedStyle(element, '::before');
      return [color, fontSize, lineHeight, paddingInlineStart, width, maskImage !== 'none'].join();
    }),
  );
  assert.deepEqual(looks, Array(6).fill(looks[0]), 'a message with its sign');
}

/** The bar of a slider is drawn in three parts, which stay one shape in a page that is zoomed. */
async function checkThumb(page, draw) {
  const values = [100, 120, 133, 171, 233];
  await draw(
    values
      .map(
        (value) => `<div data-fui="slider" style="inline-size: 90px; zoom: 1.35">
          <input type="range" min="80" max="300" value="${value}" aria-label="Weight"></div>`,
      )
      .join(''),
  );
  for (const [index, value] of values.entries()) {
    const picture = await page.locator('input').nth(index).screenshot();
    const beyond = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const { width, height } = image;
      const canvas = new OffscreenCanvas(width, height).getContext('2d');
      canvas.drawImage(image, 0, 0);
      const { data: dots } = canvas.getImageData(0, 0, width, height);
      const rows = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => x).filter((x) => dots[(y * width + x) * 4] < 110),
      ).filter((row) => row.length);
      // Above the line, the round end comes first and then the straight part.
      const [end, straight] = [rows.slice(0, 4).flat(), rows[6]];
      return Math.max(Math.min(...straight) - Math.min(...end), Math.max(...end) - straight.at(-1));
    }, picture.toString('base64'));
    assert.ok(beyond <= 0, `the round end of a slider at ${value} stands ${beyond} px out`);
  }
}

/** Distances that the eye sees at once, each measured in the place where it was wrong before. */
async function checkMeasures(page, draw) {
  const [album, rows, places] = await Promise.all(
    [
      'variants/gallery/choose-several',
      'variants/action-bar/selected-rows',
      'variants/breadcrumbs/one-line',
    ].map(example),
  );
  const figures = ['All orders', 'To pack', 'On the way', 'Delivered', 'Sent back']
    .map((name) => `<dl data-fui="stat"><dt>${name}</dt><dd data-part="value">14</dd></dl>`)
    .join('');
  const pages = [1, 2, 3, 4, 5, 6].map((n) => `<li><a href="#${n}">${n}</a></li>`).join('');
  const footer = (words) =>
    `<section data-fui="table-frame"><div data-part="footer">${words}</div></section>`;
  const place = (id, width, html) =>
    `<div id="${id}" style="inline-size: ${width}px">${html}</div>`;
  const row = '<div><dt>Island</dt><dd>Pico</dd></div>';
  const card = `<div data-part="body"><a href="#a" data-fui="link">Read</a>
    <dl data-fui="description-list">${row.repeat(3)}</dl></div>`;
  await draw(
    [
      place('album', 288, album),
      place('rows', 320, rows),
      place('five', 900, `<div data-fui="stat-group">${figures}</div>`),
      place('fewer', 560, `<div data-fui="stat-group">${figures}</div>`),
      place(
        'pages',
        1120,
        footer(`<nav data-fui="pagination"><p data-part="summary">1 to 20 of 425</p>
          <div data-part="page-size"><label>Rows per page <select data-fui="select"><option>20</option></select></label></div>
          <ol><li><a rel="prev" href="#p">Previous</a></li>${pages}<li><a rel="next" href="#n">Next</a></li></ol></nav>`),
      ),
      place(
        'count',
        343,
        footer(`<span>425 orders</span><nav data-fui="pagination"><ol>
          <li><a rel="prev" href="#p" aria-label="Previous"></a></li>${pages}<li data-part="status">1 of 6</li>
          <li><a rel="next" href="#n" aria-label="Next"></a></li></ol></nav>`),
      ),
      place(
        'words',
        240,
        `<div data-fui="cluster" data-align="between"><p style="inline-size: 200px; margin: 0">Text</p><button data-fui="button">Save</button></div>`,
      ),
      place(
        'menu',
        240,
        `<div data-fui="dropdown"><button data-fui="button" popovertarget="list"><span data-fui="icon" data-icon="bell"></span><span>Alerts</span></button><div id="list" popover></div></div>
        <button id="plain" data-fui="button"><span data-fui="icon" data-icon="bell"></span><span>Alerts</span></button>`,
      ),
      place('line', 240, '<input data-fui="input" data-appearance="underline" value="Horta">'),
      place('crumbs', 120, places),
      place('wait', 320, '<div data-fui="skeleton" data-shape="text"><span></span></div>'),
      place(
        'nested',
        640,
        `<div data-fui="gallery" data-appearance="framed"><ul data-part="items"><li>
          <img data-part="picture" alt="" src="data:,"><div data-part="body">
            <article data-fui="card">${card}</article>
            <dl id="facts" data-fui="description-list">${row.repeat(3)}</dl>
          </div></li></ul></div>
        <article id="alone" data-fui="card">${card}</article>`,
      ),
    ].join(''),
  );
  const found = await page.evaluate(() => {
    const find = (selector) => document.querySelector(selector);
    const box = (selector) => find(selector).getBoundingClientRect();
    const style = (selector, pseudo) => getComputedStyle(find(selector), pseudo);
    const lines = (selector) =>
      new Set([...document.querySelectorAll(selector)].map((n) => Math.round(n.offsetTop))).size;
    const holds = (outer, inner) => {
      const around = box(outer);
      return [...document.querySelectorAll(`${outer} ${inner}`)].every((node) => {
        const { left, right } = node.getBoundingClientRect();
        return left >= around.left && right <= around.right;
      });
    };
    const middle = (selector) => box(selector).y + box(selector).height / 2;
    // In a place of any width nothing of the bar lies on what closes it.
    const free = (root) => {
      const { style } = find(root);
      const { inlineSize } = style;
      const touched = [];
      for (let width = 240; width <= 440; width += 5) {
        style.inlineSize = width + 'px';
        const close = box(root + ' [data-part="dismiss"]');
        const others = document.querySelectorAll(
          `${root} [data-fui="action-bar"] :is([data-part="message"], [data-part="actions"] > *)`,
        );
        for (const other of others) {
          const { left, right, top, bottom } = other.getBoundingClientRect();
          const apart =
            right <= close.left ||
            left >= close.right ||
            bottom <= close.top ||
            top >= close.bottom;
          if (!apart) touched.push(width);
        }
      }
      style.inlineSize = inlineSize;
      return touched.join();
    };
    const card = (root) => {
      const [body, link, row] = ['[data-part="body"]', 'a', 'dl > :nth-child(2)'].map((part) =>
        getComputedStyle(find(`${root} ${part}`)),
      );
      return [body.display, body.padding, link.position, link.zIndex, row.padding].join(', ');
    };
    // The words of a bar are not broken, and its buttons stand beside each other.
    const level = (words, root) =>
      box(words).height < 40 && lines(root + ' [data-part="actions"] > *') === 1;
    const beside = (button) =>
      box(button + ' > span:last-of-type').left - box(button + ' > [data-fui="icon"]').right;
    // In a very low window, and above the keyboard of a phone, the bar is not sticky.
    const resting = (root) => {
      const bar = find(root + ' [data-fui="action-bar"]');
      bar.style.position = 'static';
      const [close, around] = [root + ' [data-part="dismiss"]', root + ' [data-fui="action-bar"]'];
      const inside = box(close).top >= box(around).top && box(close).bottom <= box(around).bottom;
      bar.style.position = '';
      return inside;
    };
    return {
      'what closes a bar that is not sticky': resting('#album') && resting('#rows'),
      'the bar of a narrow gallery': holds('#album [data-fui="action-bar"]', 'button'),
      'its words and its buttons in a line each': level('#album [data-part="message"]', '#album'),
      'the bar of a narrow table':
        holds('#rows [data-fui="action-bar"]', 'button') &&
        level('#rows [data-fui="action-bar"] > [data-part="message"]', '#rows'),
      'what lies on it': free('#album') + free('#rows'),
      'what closes a bar is beside its words': ['#album', '#rows'].every(
        (root) =>
          Math.abs(
            middle(root + ' [data-part="dismiss"]') - middle(root + ' [data-part="message"]'),
          ) < 0.5,
      ),
      'rows of five figures': [
        lines('#five [data-fui="stat"]'),
        lines('#fewer [data-fui="stat"]'),
      ].join(),
      'pages beside the rows per page':
        Math.abs(middle('#pages ol') - middle('#pages [data-part="page-size"]')) < 1,
      'pages beside a count': Math.abs(middle('#count ol') - middle('#count span')) < 1,
      'a button under the words': box('#words button').top - box('#words p').bottom,
      'an icon before the words': beside('#menu [popovertarget]') === beside('#plain'),
      'words over their line': style('#line input').borderInlineStartWidth,
      'a letter and three dots': [...document.querySelectorAll('#crumbs a')]
        .filter((node) => node.scrollWidth > node.clientWidth)
        .map((node) => node.clientWidth >= 2 * parseFloat(getComputedStyle(node).fontSize) - 1)
        .join(),
      'the ends of a waiting line': style('#wait span').backgroundClip,
      'facts in a gallery':
        style('#facts > :nth-child(2)').padding === style('#alone dl > :nth-child(2)').padding,
      'a card in a gallery': card('#nested li article') === card('#alone'),
    };
  });
  assert.deepEqual(found, {
    'what closes a bar that is not sticky': true,
    'the bar of a narrow gallery': true,
    'its words and its buttons in a line each': true,
    'the bar of a narrow table': true,
    'what lies on it': '',
    'what closes a bar is beside its words': true,
    'rows of five figures': '1,2',
    'pages beside the rows per page': true,
    'pages beside a count': true,
    'a button under the words': 16,
    'an icon before the words': true,
    'words over their line': '0px',
    'a letter and three dots': 'true,true',
    'the ends of a waiting line': 'padding-box',
    'facts in a gallery': true,
    'a card in a gallery': true,
  });
}

/** With more contrast what is chosen, and what is a surface of its own, has a line around it. */
async function checkContrast(page, draw, css) {
  const examples = await Promise.all(
    [
      'variants/editor/more-formats',
      'variants/kanban/limits-and-actions',
      'variants/navbar/icon-navigation',
      'variants/stat/links-to-the-lists',
      'variants/table/quiet-fields',
    ].map(example),
  );
  await draw(
    `${examples.join('')}
    <div data-part="presets"><button data-preset="week" aria-pressed="true">This week</button></div>
    <fieldset data-fui="pillbox"><div data-part="pills"><button>Text</button></div></fieldset>
    <div data-fui="select-menu" data-layout="inline"><button data-fui="select" data-part="trigger" data-active>Live</button></div>
    <div style="inline-size: 200px"><table data-fui="table" data-fields="quiet"><tr>
      <td id="choice"><div data-fui="select-menu"><div data-part="actions"><button data-fui="select" data-part="trigger"><span data-part="value">Closed</span></button></div></div></td>
      <td><input data-fui="input" value="11.00"></td></tr></table></div>
    <div data-fui="resizable" data-variant="framed"><div data-panel>Text</div></div>
    <div data-fui="resizable" data-appearance="outline"><div data-panel>Text</div></div>`,
  );
  await page.emulateMedia({ contrast: 'more' });
  const found = await page.evaluate(() => {
    const drawn = (selector, side) => {
      const node = document.querySelector(selector);
      if (!node) return 'missing';
      if (node.matches('[data-format]')) node.setAttribute('aria-pressed', 'true');
      const style = getComputedStyle(node);
      const line = side === 'shadow' ? style.boxShadow : style.borderTopColor;
      return line !== 'none' && !/^rgba\(.*, 0(\.\d+)?\)$/.test(line);
    };
    const scroll = document.querySelector('[data-fui="table-scroll"]:has([data-fields])');
    const last = [...scroll.querySelectorAll('tr:last-child input')].at(-1);
    return {
      preset: drawn('[data-preset]'),
      pill: drawn('[data-part="pills"] button'),
      filter: drawn('[data-part="trigger"][data-active]'),
      format: drawn('[data-format]', 'shadow'),
      card: drawn('[data-card]'),
      link: drawn('[data-part="links"] > [aria-current="page"]', 'shadow'),
      panels: ['[data-variant="framed"]', '[data-appearance="outline"]']
        .map((look) => document.querySelector('[data-fui="resizable"]' + look))
        .every(
          (node, _, [, line]) =>
            getComputedStyle(node).borderColor === getComputedStyle(line).borderColor,
        ),
      figure:
        getComputedStyle(document.querySelector('dt > [aria-current]'), '::before').borderRadius !==
        '0px',
      field: last.getBoundingClientRect().right <= scroll.getBoundingClientRect().right,
      neighbors:
        document.querySelector('#choice button').getBoundingClientRect().right <
        document.querySelector('#choice + td > input').getBoundingClientRect().left,
    };
  });
  assert.deepEqual(
    found,
    {
      preset: true,
      pill: true,
      filter: true,
      format: true,
      card: true,
      link: true,
      panels: true,
      figure: true,
      field: true,
      neighbors: true,
    },
    'more contrast',
  );
  await page.emulateMedia({ contrast: null });
}

/** What is drawn small still answers over 44 px, up and down, and neighbors are of one height. */
async function checkTouch(browser, url) {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 1800 },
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
      'variants/action-bar/selected-rows',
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
    // The box for all rows stays where it is when only a few of them are chosen.
    const all = document.querySelector('[data-fui="table"] th > [data-fui="checkbox"]');
    const places = [true, false].map((some) => {
      all.indeterminate = some;
      return all.getBoundingClientRect().y;
    });
    return {
      'a box moves': Math.round(places[0] - places[1]),
      small: [...document.querySelectorAll('button, select, a[href]')]
        .filter((node) => node.offsetWidth && tall(node) < 44)
        .map((node) => (node.ariaLabel ?? node.textContent.trim()) + ' ' + tall(node)),
      tools: height('[data-fui="button-group"] button'),
      actions: height('[data-fui="composer"] :is(select, button)'),
      level: Math.abs(middle('[data-part="title"]') - middle('button')) <= 0.5,
    };
  });
  assert.deepEqual(
    found,
    { 'a box moves': 0, small: [], tools: '36', actions: '44', level: true },
    'under a finger',
  );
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
  // All pages of ours show there. Those of somebody else stay as they are.
  for (const [pages, display] of [
    ['<nav data-fui="pagination" data-page-target="#a"></nav>', 'block'],
    ['', 'none'],
  ]) {
    await page.setContent(`<!doctype html>${link}<div data-page="2" hidden>Text</div>${pages}`, {
      waitUntil: 'load',
    });
    assert.equal(
      await page.locator('[data-page]').evaluate((node) => getComputedStyle(node).display),
      display,
      'a hidden page without scripts',
    );
  }
  await page.close();
}
