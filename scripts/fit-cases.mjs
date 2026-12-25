import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { patience } from './patience.mjs';

/*
  Whether a component keeps its shape in the places where people put it: in a parent as wide as its
  content, on a phone, in a bar or a panel, beside the reset of Tailwind, and in forced colors. The
  pages hold plain HTML, so only the select menu waits for a script.
*/
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const example = async (path) =>
  (await read(`catalog/${path}.html`)).replace(/<script[^]*?<\/script>/g, '');
const link = '<link rel="stylesheet" href="/forma/styles/index.css">';
const script = `<script type="module">import { enhance, whenReady } from '/forma/src/index.js';
  enhance(); await whenReady(); document.documentElement.dataset.done = '';</script>`;

export async function checkFit(browser, url) {
  const open = async (options, check) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    // An empty page of the same address, so no script of the site touches what is drawn here.
    await page.route(url + 'empty', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Empty</title>' }),
    );
    await page.goto(url + 'empty');
    const draw = async (body, head = link) => {
      await page.setContent(
        `<!doctype html><html lang="en" data-fui="page"><head>${head}</head><body>${body}</body></html>`,
        { waitUntil: 'load' },
      );
      // Words change their width when their font comes.
      await page.evaluate(() => document.fonts.ready.then(() => {}));
    };
    await check(page, draw);
    await context.close();
  };
  const phone = { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true };
  await open({}, checkShrinking);
  await open(phone, checkPhone);
  await open(phone, checkPhotos);
  await open({ ...phone, viewport: { width: 360, height: 800 } }, checkDialog);
  await open({}, checkTones);
  await open({ forcedColors: 'active' }, checkFocus);
  await open({}, checkCorner);
  await open({}, checkBar);
  await open({}, checkPanel);
  await open({}, checkMasks);
  await open({}, checkNames);
  await open({}, checkReset);
  await open(phone, checkReset);
  await open({}, checkMenu);
  await open(phone, checkLargeText);
  await open(phone, checkTargets);
}

/** The rectangle of the first match, with whole numbers for what is compared. */
const boxOf = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((node) => node.getBoundingClientRect().toJSON());
const styleOf = (page, selector, name) =>
  page
    .locator(selector)
    .first()
    .evaluate((node, name) => getComputedStyle(node)[name], name);
const near = (one, other, what, room = 0.6) =>
  assert.ok(Math.abs(one - other) <= room, `${what}: ${one} and ${other}`);

/** A container for size queries counts its content as nothing, also in a parent that asks for it. */
async function checkShrinking(page, draw) {
  await draw(`<div style="display: inline-block">${await example(
    'variants/callout/actions-in-the-row',
  )}</div>
    <div style="display: inline-block" id="table">${await example('variants/table/striped-rows')}</div>`);
  const callout = await boxOf(page, '[data-fui="callout"]');
  assert.ok(callout.width > 300, `a callout in a row is ${callout.width} px wide`);
  const table = await boxOf(page, '#table [data-fui="table-scroll"]');
  assert.ok(table.width > 200, `a table in a row is ${table.width} px wide`);
}

async function checkPhone(page, draw) {
  const card = (id) =>
    `<article data-card="${id}"><strong data-part="title">Harbor</strong></article>`;
  const lane = (id) =>
    `<section data-lane="${id}"><header><h3>${id}</h3></header>
    <div data-part="cards">${card(id + 1)}${card(id + 2)}</div></section>`;
  await draw(`<div data-fui="kanban"><div data-part="lanes">${lane('a')}${lane('b')}</div></div>
    <p id="after" style="margin: 0">After</p>
    <div data-fui="field" data-layout="inline" style="--fui-field-label-width: 7rem">
      <label for="about">About</label><textarea data-fui="textarea" id="about"></textarea></div>
    <div data-fui="field"><label for="plain">About</label>
      <textarea data-fui="textarea" id="plain"></textarea></div>
    <div data-fui="table-scroll"><table data-fui="table" data-narrow="cards" data-sortable data-selectable><thead><tr>
      <th scope="col"><input type="checkbox" data-fui="checkbox" aria-label="All"></th>
      <th scope="col"><button type="button">Product</button></th></tr></thead>
      <tbody><tr><td><input type="checkbox" data-fui="checkbox" aria-label="One"></td>
      <th scope="row">Print</th>
      <td data-label="Stock"><button data-fui="button" data-appearance="frameless">2</button></td>
      <td data-label="Price">32.00</td></tr></tbody></table></div>`);
  const last = await page
    .locator('[data-card]')
    .evaluateAll((cards) => Math.max(...cards.map((card) => card.getBoundingClientRect().bottom)));
  const after = await boxOf(page, '#after');
  assert.ok(
    after.top >= last,
    `the cards of a board end at ${last}, and the text is at ${after.top}`,
  );
  assert.equal(
    await styleOf(page, '#about', 'paddingTop'),
    await styleOf(page, '#plain', 'paddingTop'),
    'the space over the text of a field with its label at the side',
  );
  const middle = ({ top, height }) => top + height / 2;
  near(
    middle(await boxOf(page, 'thead input')),
    middle(await boxOf(page, 'thead button')),
    'the middle of both controls over a table of cards',
    1,
  );
  assert.equal(
    await styleOf(page, 'td [data-fui="button"]', 'fontSize'),
    await styleOf(page, 'td:last-child', 'fontSize'),
    'a button that is one of the words of a row',
  );
}

/** What a finger hits, counted from the corner of a picture that cuts off what is outside. */
async function checkPhotos(page, draw) {
  for (const dir of ['ltr', 'rtl']) {
    await draw(`<div data-fui="file-upload" data-layout="grid" dir="${dir}">
      <ul role="list" data-part="files"><li data-part="file">
        <button type="button" data-part="handle" aria-label="Move"></button>
        <img src="/examples/html/art/sunset.webp" alt="Sunset">
        <button type="button" data-part="remove" aria-label="Remove"></button></li></ul></div>`);
    for (const part of ['handle', 'remove']) {
      const [width, height] = await page.locator(`[data-part="${part}"]`).evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const hits = (dx, dy) =>
          button.contains(
            document.elementFromPoint(x + width / 2 + dx + 0.5, y + height / 2 + dy + 0.5),
          );
        const steps = Array.from({ length: 80 }, (_, index) => index - 40);
        return [
          steps.filter((step) => hits(step, 0)).length,
          steps.filter((step) => hits(0, step)).length,
        ];
      });
      assert.ok(width >= 44 && height >= 44, `${part} on a photo, ${dir}: ${width} × ${height}`);
    }
  }
}

async function checkDialog(page, draw) {
  await draw(await example('variants/alert-dialog/type-the-name'));
  await page.evaluate(() => document.querySelector('dialog').showModal());
  const heights = await page
    .locator('[data-part="footer"] button')
    .evaluateAll((buttons) => buttons.map((button) => button.offsetHeight));
  assert.equal(new Set(heights).size, 1, 'the buttons of a dialog are ' + heights + ' px high');
}

/** A tinted badge has a shape on a sheet that is lighter than the page, and its words stay clear. */
async function checkTones(page, draw) {
  const tones = ['info', 'success', 'warning', 'danger'];
  const badges = tones.map((tone) => `<span data-fui="badge" data-tone="${tone}">Paid</span>`);
  await draw(`<section data-theme="dark"><div data-fui="kanban"><div data-part="lanes">
    <section data-lane="a"><div data-part="cards"><article data-card="a">${badges.join('')}
    </article></div></section></div></div></section>`);
  const found = await page.evaluate(() => {
    const paint = document.createElement('canvas').getContext('2d');
    const light = (color) => {
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [red, green, blue] = Array.from(paint.getImageData(0, 0, 1, 1).data, (value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
    };
    const ratio = (one, other) => {
      const [low, high] = [light(one), light(other)].sort((a, b) => a - b);
      return high / low;
    };
    const card = getComputedStyle(document.querySelector('[data-card]')).backgroundColor;
    return Array.from(document.querySelectorAll('[data-fui="badge"]'), (badge) => {
      const { backgroundColor, color } = getComputedStyle(badge);
      return [ratio(backgroundColor, card), ratio(color, backgroundColor)];
    });
  });
  tones.forEach((tone, index) => {
    const [shape, words] = found[index];
    assert.ok(shape >= 1.08, `a badge for ${tone} on a dark card: ${shape.toFixed(2)}:1`);
    assert.ok(words >= 4.5, `the words of a badge for ${tone}: ${words.toFixed(2)}:1`);
  });
}

/** Shadows and fills are gone in forced colors, so the focus needs a line that says more. */
async function checkFocus(page, draw) {
  await draw(
    `${await example('snippets/tabs')}<div data-fui="otp-input"><div data-part="control">
    <input inputmode="numeric" aria-label="Code"><span data-part="slots" aria-hidden="true">
    <span data-current></span><span></span></span></div></div>`,
  );
  const tab = '[role="tab"][aria-selected="true"]';
  const width = () => styleOf(page, tab, 'outlineWidth');
  const still = await width();
  await page.locator('[role="tab"]').first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.locator(tab).focus();
  assert.ok(
    parseFloat(await width()) >= parseFloat(still) + 2,
    `the line of a chosen tab with the focus is ${await width()}, and without it ${still}`,
  );
  assert.equal(
    await styleOf(page, '[data-current]', 'outlineWidth'),
    '2px',
    'the line of the place of a code that is next',
  );
}

/** A count sits on the corner, and what the button says stays in sight. */
async function checkCorner(page, draw) {
  const button = (size, count) => `<button data-fui="button" data-icon-only data-size="${size}"
    aria-label="Notes"><span data-fui="icon" data-icon="bell"></span><span data-fui="badge"
    data-count data-appearance="solid" data-placement="corner">${count}</span></button>`;
  for (const dir of ['ltr', 'rtl']) {
    await draw(
      `<p dir="${dir}" style="padding: 2rem; display: flex; gap: 3rem">${['sm', 'md', 'lg']
        .flatMap((size) => ['3', '12', '99+'].map((count) => button(size, count)))
        .join('')}</p>`,
    );
    const found = await page.locator('button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const [icon, badge] = Array.from(button.children, (node) => node.getBoundingClientRect());
        const box = button.getBoundingClientRect();
        const shared = (low, high) =>
          Math.max(0, Math.min(icon[high], badge[high]) - Math.max(icon[low], badge[low]));
        const covered = (shared('left', 'right') * shared('top', 'bottom')) / icon.width ** 2;
        const isAtCorner =
          badge.top < box.top && (badge.right > box.right || badge.left < box.left);
        return [button.dataset.size + ' ' + badge.width, covered, isAtCorner];
      }),
    );
    for (const [name, covered, isAtCorner] of found) {
      assert.ok(covered <= 0.1, `a count on ${name}, ${dir}, covers ${covered} of the icon`);
      assert.ok(isAtCorner, `a count on ${name}, ${dir}, is on the corner`);
    }
  }
}

/** One size for every control in a filter bar. On a phone all rows end at one edge. */
async function checkBar(page, draw) {
  const bar = (size) => `<form data-fui="filter-bar" data-layout="toolbar" data-size="${size}">
    <input data-fui="input" aria-label="Name"><select data-fui="select" aria-label="Kind">
    <option>All</option></select><fieldset data-fui="segmented"><div data-part="track">
    <label><input type="radio" name="view" checked>All</label></div></fieldset>
    <button type="button" data-fui="toggle" aria-pressed="true">Mine</button>
    <button type="button" data-fui="button">Clear</button></form>`;
  for (const size of ['sm', 'md', 'lg']) {
    await draw(bar(size));
    const found = await page
      .locator('form > *')
      .evaluateAll((all) =>
        all.map((node) => [node.offsetHeight, getComputedStyle(node).fontSize].join(' at ')),
      );
    assert.equal(
      new Set(found).size,
      1,
      `the controls of a bar in ${size} are ${found.join(', ')}`,
    );
  }
  await page.setViewportSize({ width: 390, height: 800 });
  await draw(`<form data-fui="filter-bar" data-layout="toolbar"><input data-fui="input"
    aria-label="Name"><div data-fui="select-menu" data-layout="inline" data-enhanced>
    <div data-part="actions"><button type="button" data-fui="select" data-part="trigger">
    <span data-part="value">Everything that is on the first page of the next issue</span></button>
    </div></div></form>`);
  near(
    (await boxOf(page, '[data-part="trigger"]')).right,
    (await boxOf(page, 'input')).right,
    'the ends of two rows of a bar on a phone',
  );
}

/** A table that stands in a panel itself is as far from the edges as the title. */
async function checkPanel(page, draw) {
  const table = `<table data-fui="table"><tbody><tr><td><span>Tides</span></td><td>Draft</td></tr>
    </tbody></table>`;
  const kinds = {
    table,
    'table-scroll': `<div data-fui="table-scroll">${table}</div>`,
    'table-scroll that sticks': `<div data-fui="table-scroll" data-sticky="head">${table}</div>`,
    'table-frame': `<div data-fui="table-frame"><div data-fui="table-scroll">${table}</div></div>`,
  };
  for (const [name, inside] of Object.entries(kinds)) {
    await draw(`<section data-fui="card" data-layout="panel"><div data-part="header">
      <h2 data-part="title"><span>Stories</span></h2></div>${inside}</section>`);
    const title = await boxOf(page, 'h2 span');
    const words = await boxOf(page, 'td span');
    const card = await boxOf(page, '[data-fui="card"]');
    near(words.left, title.left, `the words of a ${name} in a panel and its title`);
    assert.ok(card.bottom - words.bottom >= 8, `a ${name} in a panel is cut off at the end`);
  }
}

/**
 * Safari reads a line with a variable again for every element, and asks the server for its picture
 * each time. So the address of the icons, keys and flags stands in a line of its own.
 */
async function checkMasks(page, draw) {
  await draw('');
  const mixed = await page.evaluate(() => {
    const found = [];
    const look = (rules) => {
      for (const rule of rules) {
        for (const line of rule.style?.cssText.split('; ') ?? [])
          if (/^(mask|background)/.test(line) && line.includes('url(') && line.includes('var('))
            found.push(rule.selectorText);
        if (rule.styleSheet) look(rule.styleSheet.cssRules);
        if (rule.cssRules) look(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) look(sheet.cssRules);
    return found;
  });
  assert.deepEqual(mixed, [], 'an address and a variable in one line');
}

/** What the library only tells itself has a private name, so nobody builds on it. */
async function checkNames(page, draw) {
  await draw('<span data-fui="badge" data-tone="info">New</span><div data-fui="otp-input"></div>');
  const found = await page.evaluate(() => {
    const names = ['tone', 'tone-soft', 'on-tone', 'strength', 'strength-steps', 'code-length'];
    const css = [];
    const look = (rules) => {
      for (const rule of rules) {
        if (rule.styleSheet) look(rule.styleSheet.cssRules);
        else css.push(rule.cssText);
      }
    };
    for (const sheet of document.styleSheets) look(sheet.cssRules);
    const all = css.join('');
    return names.filter((name) => new RegExp(`--fui-${name}[:,) ]`).test(all));
  });
  assert.deepEqual(found, [], 'private values with a public name');
}

/** Tailwind resets every element. What a component does not say itself would change with that. */
async function checkReset(page, draw) {
  const reset = (await read('node_modules/tailwindcss/preflight.css')).replace(
    /[^;{}]*--theme\([^;]*;/g,
    '',
  );
  const layers = '<style>@layer base, fui.tokens, fui.looks, fui.components;</style>';
  const samples = [
    'snippets/heatmap',
    'variants/badge/removable-filters',
    'variants/sidebar/raised-content',
    'variants/editor/character-limit',
    'variants/carousel/chapter-navigation',
    'variants/table/striped-rows',
  ];
  const label = '<div><label><input type="checkbox" data-fui="checkbox"> Cover</label></div>';
  for (const [name, body] of [
    ...(await Promise.all(samples.map(async (path) => [path, await example(path)]))),
    ['a plain label', label],
  ]) {
    const measure = async (head) => {
      await draw(
        body,
        head + '<style>body { margin: 0; font: 14px / 1.5 var(--fui-font) }</style>',
      );
      return page.evaluate(() =>
        Array.from(document.querySelectorAll('body [data-fui], body [data-part], label, td'))
          .filter((node) => node.checkVisibility())
          .map((node) => {
            const { width, height } = node.getBoundingClientRect();
            // Only buttons have words of their own, or a label under their icon.
            const fontFamily = node.localName === 'button' ? getComputedStyle(node).fontFamily : '';
            const what = node.dataset.fui ?? node.dataset.part ?? node.localName;
            return [what, Math.round(width), Math.round(height), fontFamily].join(' ');
          }),
      );
    };
    assert.deepEqual(
      await measure(`${layers}<style>@layer base { ${reset} }</style>${link}`),
      await measure(link),
      name + ' with the reset of Tailwind',
    );
  }
}

/** A select can be as wide as its value, and its list is as wide as its options need. */
async function checkMenu(page, draw) {
  const menu = (id, attribute) => `<div data-fui="select-menu" ${attribute} id="${id}">
    <label for="${id}-list">Status</label><select id="${id}-list" data-fui="select">
    <option>Live</option><option>Waiting for a photograph from the harbor</option></select></div>`;
  await draw(
    `<div style="inline-size: 24rem">${menu('full', '')}${menu('value', 'data-full-width="false"')}
    ${menu('filter', 'data-layout="inline"')}
    <select data-fui="select" data-full-width="false" id="native"><option>Live</option></select>
    </div>${script}`,
  );
  const button = (id) => `#${id} [data-part="trigger"]`;
  await page.locator(button('value')).waitFor({ timeout: patience });
  near((await boxOf(page, button('full'))).width, 384, 'a select fills its field');
  for (const selector of [button('value'), '#native']) {
    const { width } = await boxOf(page, selector);
    assert.ok(width < 120, `${selector} is as wide as its value: ${width}`);
  }
  // The list of a filter is as wide as its longest option too, to the last part of a pixel.
  for (const id of ['value', 'filter']) {
    await page.locator(button(id)).click();
    const heights = await page
      .locator(`#${id} [role="option"]`)
      .evaluateAll((options) => options.map((option) => option.offsetHeight));
    near(...heights, 'a short and a long option of ' + id);
    await page.keyboard.press('Escape');
  }
}

/** Text of twice the size on a phone: rows wrap, and nobody has to read one letter after another. */
async function checkLargeText(page, draw) {
  for (const path of [
    'variants/item/list-of-rows',
    'variants/meter/thresholds',
    'variants/number-input/quantity-stepper',
    'variants/button/lined-up-with-the-edge',
    'variants/filter-bar/over-a-list',
    'variants/datetime-picker/overnight-window',
    'variants/kanban/limits-and-actions',
    'variants/calendar/crossing-prices',
    'snippets/tree',
  ]) {
    await draw(
      `<main style="padding: 1rem">${await example(path)}</main>${script}`,
      link +
        '<style>html { font-size: 200% } body { margin: 0; font-family: var(--fui-font) }</style>',
    );
    await page.locator('html[data-done]').waitFor({ state: 'attached', timeout: patience });
    const { wide, thin, hidden, over } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      const words = [];
      const walker = document.createTreeWalker(
        document.querySelector('main'),
        NodeFilter.SHOW_TEXT,
      );
      while (walker.nextNode()) {
        const text = walker.currentNode.data.trim();
        const { parentElement } = walker.currentNode;
        if (!text || parentElement.closest('option, script') || !parentElement.checkVisibility())
          continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        words.push({ text, parent: parentElement, boxes: [...range.getClientRects()] });
      }
      const lines = ({ boxes }) => new Set(boxes.map((box) => Math.round(box.top))).size;
      const prices = words.filter(({ parent }) => parent.matches('[data-part="days"] small'));
      return {
        wide: scrollWidth - clientWidth,
        thin: words
          .filter((one) => lines(one) > 2 && one.text.length / lines(one) < 3)
          .map(({ text }) => text),
        hidden: words
          .filter(({ parent }) => parent.dataset.part === 'label' && parent.clientWidth < 20)
          .map(({ text }) => text),
        over: prices.filter(({ boxes: [box] }, index) => {
          const [next] = prices[index + 1]?.boxes ?? [];
          return next && next.top === box.top && next.left < box.right - 0.5;
        }).length,
      };
    });
    assert.ok(wide <= 0, `${path} with large text is ${wide} px wider than a phone`);
    assert.deepEqual(thin, [], path + ' with large text has lines of one or two letters');
    assert.deepEqual(hidden, [], path + ' with large text hides a name');
    assert.equal(over, 0, path + ' with large text has words over each other');
  }
}

/** What the guide promises: a small control answers in an area at least 44 px high. */
async function checkTargets(page, draw) {
  for (const [path, selector] of [
    ['snippets/phone-input', '[data-part="trigger"]'],
    ['snippets/pillbox', '[data-part="pills"] button'],
    ['variants/kanban/story-briefs', 'summary'],
    ['variants/composer/inline-reply', 'textarea'],
  ]) {
    await draw(`<main style="padding: 1rem">${await example(path)}</main>${script}`);
    await page.locator('html[data-done]').waitFor({ state: 'attached', timeout: patience });
    const height = await page
      .locator(selector)
      .first()
      .evaluate((node) => {
        const areas = [
          node.offsetHeight,
          ...['::before', '::after'].map((part) => {
            const { content, position, height } = getComputedStyle(node, part);
            return content !== 'none' && position === 'absolute' ? parseFloat(height) : 0;
          }),
        ];
        return Math.max(...areas);
      });
    assert.ok(height >= 44, `${selector} of ${path} answers in ${height} px`);
  }
}
