import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { catalogData } from './catalog-data.mjs';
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
const viewport = '<meta name="viewport" content="width=device-width">';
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
        `<!doctype html><html lang="en" data-fui="page"><head>${viewport}${head}</head>
          <body>${body}</body></html>`,
        { waitUntil: 'load' },
      );
      // Without the tag for the viewport a phone lays a page out 980 px wide, and nothing fails.
      const width = await page.evaluate(() => document.documentElement.clientWidth);
      assert.equal(width, page.viewportSize().width, 'the page is as wide as the device');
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
  await open({}, checkBusy);
  await open({}, checkMasks);
  await checkNames();
  await open({}, checkReset);
  await open(phone, checkReset);
  await open({}, checkMenu);
  await open(phone, checkLargeText);
  await open({ ...phone, viewport: { width: 320, height: 800 } }, checkSmallPhone);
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
    const lines = [];
    const look = (rules) => {
      for (const rule of rules) {
        for (const line of rule.style?.cssText.split('; ') ?? [])
          lines.push([rule.selectorText, line]);
        if (rule.styleSheet) look(rule.styleSheet.cssRules);
        if (rule.cssRules) look(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) look(sheet.cssRules);
    // Variables that hold an address, or the name of one that does.
    const pictures = new Set(['--fui-icon-image', '--fui-rating-icon']);
    for (const [, line] of lines)
      if (/^--[\w-]+:.*url\(/.test(line)) pictures.add(line.split(':')[0]);
    const read = (line) => [...new Set(line.match(/(?<=var\()--[\w-]+/g))];
    return lines
      .filter(([, line]) => /^(-webkit-)?mask(-image)?:/.test(line))
      .filter(([, line]) => {
        const names = read(line);
        const picture = line.includes('url(') || names.some((name) => pictures.has(name));
        return picture && names.some((name) => !pictures.has(name));
      })
      .map(([selector]) => selector);
  });
  assert.deepEqual(mixed, [], 'an address and a variable in one line');
}

/** While rows are fetched again the pointer does not reach the old ones, but still the head. */
async function checkBusy(page, draw) {
  const cell = (name) => `<tr><td><button data-fui="button">${name}</button></td></tr>`;
  for (const place of ['', 'data-sticky="head"', 'data-sticky="both"']) {
    await draw(`<div data-fui="table-scroll" ${place}><table data-fui="table" aria-busy="true">
      <thead>${cell('Name')}</thead><tbody>${cell('Edit')}</tbody><tfoot>${cell('Add')}</tfoot>
    </table></div>`);
    const reached = await page.locator('button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }),
    );
    assert.deepEqual(reached, [true, false, false], `a busy table ${place} and the pointer`);
  }
}

/** What the library only tells itself has a private name, so nobody builds on it. */
async function checkNames() {
  const all = async (...patterns) =>
    (await Promise.all(globSync(patterns, { cwd: fileURLToPath(root) }).map(read))).join('\n');
  const names = (text) => text.replace(/\/\*[^]*?\*\//g, '').match(/--fui-[a-z0-9-]*/g) ?? [];
  const tokens = await read('packages/core/styles/tokens.css');
  const uses = await read('catalog/components/token-uses.ts');
  const { styling } = await catalogData({ agent: true });
  const documented = new Set([
    // The page of the variables lists every one with a value, and some that only have a use.
    ...[...tokens.matchAll(/^\s*(--fui-[\w-]+):/gm)].map(([, name]) => name),
    ...[...uses.matchAll(/^ {2}'?([\w-]+)'?:/gm)].map(([, name]) => '--fui-' + name),
    ...Object.values(styling).flatMap((knobs) => knobs.map(({ name }) => name)),
    ...names(await all('catalog/reference.ts', 'catalog/families/*.ts')),
    ...names(await all('catalog/components/GuidesStack.tsx')),
  ]);
  const used = names(
    tokens +
      (await all(
        'packages/core/tailwind/**/*.css',
        'packages/tailwind/*.css',
        'packages/core/src/**/*.js',
        'packages/react/src/**/*.{ts,tsx}',
      )),
  );
  // A look hands its colors to the variables under names of its own. `--fui-` alone is a type.
  const open = used.filter((name) => !/^--fui-(look(-|$)|$)/.test(name) && !documented.has(name));
  assert.deepEqual([...new Set(open)], [], 'a public name that no page explains: use --_ for it');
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
        head +
          '<style>body { margin: 0; font: 14px / 1.5 var(--fui-font, system-ui, sans-serif) }</style>',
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
    ${menu('set', 'style="--fui-field-width: 180px"')}
    <select data-fui="select" data-full-width="false" id="native"><option>Live</option></select>
    </div>${script}`,
  );
  const button = (id) => `#${id} [data-part="trigger"]`;
  await page.locator(button('value')).waitFor({ timeout: patience });
  near((await boxOf(page, button('full'))).width, 384, 'a select fills its field');
  near((await boxOf(page, button('set'))).width, 180, 'a select has the width that is set');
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
  await checkWords(page, draw, [
    'variants/item/list-of-rows',
    'variants/meter/thresholds',
    'variants/number-input/quantity-stepper',
    'variants/button/lined-up-with-the-edge',
    'variants/card-stack/pile-of-notices',
    'variants/hold-button/delete-a-workspace',
    'variants/hold-button/round-with-words',
    'variants/filter-bar/over-a-list',
    'variants/datetime-picker/overnight-window',
    'variants/contents-rail/settings-page',
    'variants/dial/warns-when-full',
    'variants/kanban/limits-and-actions',
    'variants/knob/form-with-reset',
    'variants/live-activity/saving-in-a-header',
    'variants/ruler/form-with-reset',
    'variants/calendar/crossing-prices',
    'snippets/swipe-list',
    'variants/signature/delivery-receipt',
    'variants/wheel/form-with-reset',
    'variants/work-steps/try-a-step-again',
    'variants/week-planner/notes-for-whole-days',
    'snippets/tree',
  ]);
}

/** The same on the smallest phone, and for the examples that bring styles of their own. */
async function checkSmallPhone(page, draw) {
  await checkWords(page, draw, [
    'variants/avatar/group-of-people',
    'variants/callout/actions-in-the-row',
    'variants/callout/dismiss-and-act',
    'variants/card/one-link',
    'snippets/card-stack',
    'variants/card-stack/tickets-in-a-card',
    'variants/command/faces-and-dots',
    'variants/composer/annotated-proof',
    'variants/contents-rail/beside-a-handbook',
    'variants/dial/load-of-four-servers',
    'variants/dial/wind-by-the-hour',
    'variants/heatmap/full-year',
    'variants/icon/sizes',
    'variants/knob/small-ones-in-a-row',
    'snippets/ruler',
    'snippets/signature',
    'variants/live-activity/a-call-and-a-break',
    'variants/signature/two-people-sign',
    'variants/meter/rings',
    'variants/navbar/bottom-of-a-phone',
    'variants/navbar/day-planner',
    'variants/navbar/words-under-every-icon',
    'variants/pagination/large-result-list',
    'variants/rating/average-score',
    'variants/slider/price-per-night',
    'variants/swipe-list/round-buttons',
    'variants/week-planner/rooms-side-by-side',
    'variants/wheel/day-and-part-of-the-day',
    'variants/work-steps/with-a-composer',
    'snippets/file-picker',
    'snippets/week-planner',
    'snippets/work-steps',
  ]);
}

async function checkWords(page, draw, paths) {
  const samples = `<style>${await read('catalog/styles/preview.css')}</style>`;
  for (const path of paths) {
    await draw(
      `<main data-preview-content>${await example(path)}</main>${script}`,
      link +
        samples +
        // A margin that does not grow with the text, so what goes wrong is up to the component. The
        // letters are the widest that a system falls back to: Linux has DejaVu Sans, as wide as Verdana.
        '<style>:root { --fui-font: Verdana, "DejaVu Sans", sans-serif !important }' +
        'html { font-size: 200% } body { margin: 16px; font-family: var(--fui-font) }</style>',
    );
    await page.locator('html[data-done]').waitFor({ state: 'attached', timeout: patience });
    const { wide, thin, broken, hidden, over, out } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      const words = [];
      const broken = [];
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
        for (const { 0: word, index } of walker.currentNode.data.matchAll(/[\p{L}\p{N}]+/gu)) {
          range.setStart(walker.currentNode, index);
          range.setEnd(walker.currentNode, index + word.length);
          const tops = [...range.getClientRects()].map(({ top }) => Math.round(top));
          if (new Set(tops).size > 1) broken.push(word);
        }
      }
      const lines = ({ boxes }) => new Set(boxes.map((box) => Math.round(box.top))).size;
      const prices = words.filter(({ parent }) => parent.matches('[data-part="days"] small'));
      const end = document.querySelector('main').getBoundingClientRect().right;
      // A row that scrolls, or that ends in dots, goes on behind its edge.
      const cut = (part) =>
        part.localName !== 'main' &&
        (getComputedStyle(part).overflowX !== 'visible' || cut(part.parentElement));
      return {
        wide: scrollWidth - clientWidth,
        // What stands in a row stays inside of it, and all words stay inside of the page.
        out: [...document.querySelectorAll('[data-part="browse"], [data-part="legend"]')]
          .filter((part) => {
            const { right } = part.getBoundingClientRect();
            return right > part.parentElement.getBoundingClientRect().right + 1;
          })
          .map((part) => part.dataset.part)
          .concat(
            words
              // A closed panel has its place, and takes another one when it opens.
              .filter(
                ({ parent }) =>
                  parent.checkVisibility({ visibilityProperty: true }) && !cut(parent),
              )
              .filter(({ boxes }) => boxes.some((box) => box.right > end + 1))
              .map(({ text }) => text),
          ),
        broken,
        thin: words
          .filter((one) => lines(one) > 2 && one.text.length / lines(one) < 3)
          .map(({ text }) => text),
        // A floating bar with one word leaves the others to a screen reader.
        hidden: words
          .filter(({ parent }) => parent.dataset.part === 'label' && parent.clientWidth < 20)
          .filter(({ parent }) => !parent.closest('[data-labels="current"]'))
          .map(({ text }) => text),
        over: prices.filter(({ boxes: [box] }, index) => {
          const [next] = prices[index + 1]?.boxes ?? [];
          return next && next.top === box.top && next.left < box.right - 0.5;
        }).length,
      };
    });
    assert.ok(wide <= 0, `${path} with large text is ${wide} px wider than a phone`);
    assert.deepEqual(thin, [], path + ' with large text has lines of one or two letters');
    assert.deepEqual(broken, [], path + ' with large text breaks a word');
    assert.deepEqual(out, [], path + ' with large text has parts that stick out');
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
    ['snippets/work-steps', 'summary'],
    ['snippets/week-planner', '[data-event="ines"] > button'],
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
