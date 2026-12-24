import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/*
  What the eye notices: edges that line up, corners that belong together, lines that are seen, and
  names that are not cut. Every measure here was off once. The last case counts what Chrome does.
*/
const root = new URL('../', import.meta.url);
const example = async (path) =>
  (await readFile(new URL(`catalog/${path}.html`, root), 'utf8')).replace(
    /<script[^]*?<\/script>/g,
    '',
  );
const looks = ['graphite', 'mist', 'linen', 'dusk'];
const table = (rows, attributes = '') =>
  `<div data-fui="table-scroll"><table data-fui="table" ${attributes}><thead><tr><td></td>
    <th scope="col">Name</th><th scope="col">State</th><td></td></tr></thead>${rows}</table></div>`;
const row = (name, more = '') =>
  `<tr ${more}><td><input type="checkbox" aria-label="${name}" data-fui="checkbox"></td>
    <th scope="row">${name}</th><td>Open</td><td><button data-fui="button">Edit</button></td></tr>`;

export async function checkFinish(browser, url) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url + 'examples/html/');
  const draw = async (body) => {
    await page.setContent(
      `<!doctype html><html lang="en" data-fui="page"><head><meta name="viewport" content="width=device-width">
        <link rel="stylesheet" href="/forma/styles/index.css">${looks
          .map((look) => `<link rel="stylesheet" href="/forma/styles/themes/${look}.css">`)
          .join('')}<style>body { margin: 16px }</style></head><body>${body}</body></html>`,
      { waitUntil: 'load' },
    );
    await page.evaluate(() => {
      /** Where the words of an element are, which is not where its box is. */
      window.words = (target) => {
        const range = document.createRange();
        range.selectNodeContents(
          typeof target === 'string' ? document.querySelector(target) : target,
        );
        return range.getBoundingClientRect();
      };
      window.styleOf = (selector, pseudo) =>
        getComputedStyle(document.querySelector(selector), pseudo);
    });
  };
  const near = (found, wanted, what, most = 1) =>
    assert.ok(Math.abs(found - wanted) <= most, `${what}: ${found}, not ${wanted}`);

  await checkLines(page, draw);
  await checkEdges(page, draw, near);
  await checkTables(page, draw, near);
  await checkPhone(page, draw, near);
  await checkCost(page, draw);
  await context.close();
}

/** Hairlines, rails and blanks are quiet, and still seen on every ground they lie on. */
async function checkLines(page, draw) {
  const grounds = ['bg', 'surface', 'overlay'];
  await draw(
    looks
      .flatMap((look) =>
        ['light', 'dark'].map(
          (theme) =>
            `<section data-look="${look}" data-theme="${theme}">${grounds
              .map((ground) => `<i style="background: var(--fui-${ground})"></i>`)
              .join('')}<ol data-fui="timeline"><li>One</li><li>Two</li></ol>
              <span data-fui="skeleton"></span>
              <span data-fui="badge" data-tone="danger" data-appearance="solid">Late</span>
              <b style="background: var(--fui-danger-solid)"></b></section>`,
        ),
      )
      .join(''),
  );
  const seen = await page.evaluate(() => {
    const paper = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    const light = (...colors) => {
      paper.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        paper.fillStyle = color;
        paper.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...paper.getImageData(0, 0, 1, 1).data].map((part) => {
        const value = part / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    };
    const contrast = (ground, color) => {
      const [a, b] = [light(ground), light(ground, color)];
      return Math.max(a, b) / Math.min(a, b);
    };
    return [...document.querySelectorAll('section')].map((section) => {
      const color = (selector, pseudo) =>
        getComputedStyle(section.querySelector(selector), pseudo).backgroundColor;
      const probe = section.appendChild(document.createElement('hr'));
      probe.style.color = 'var(--fui-border)';
      const line = getComputedStyle(probe).color;
      const [page, ...sheets] = [...section.querySelectorAll('i')].map(
        (ground) => getComputedStyle(ground).backgroundColor,
      );
      return {
        name: section.dataset.look + ' ' + section.dataset.theme,
        line: Math.min(...sheets.map((sheet) => contrast(sheet, line))),
        rail: contrast(page, color('[data-fui="timeline"] > li', '::after')),
        blank: contrast(page, color('[data-fui="skeleton"]')),
        badge: color('[data-fui="badge"]') === color('b'),
      };
    });
  });
  for (const { name, line, rail, blank, badge } of seen) {
    assert.ok(line >= 1.14, `${name}: a line on a card or a dialog has ${line.toFixed(3)}`);
    assert.ok(rail >= 1.2, `${name}: the rail of a timeline has ${rail.toFixed(3)}`);
    assert.ok(blank >= 1.12, `${name}: a skeleton on the page has ${blank.toFixed(3)}`);
    assert.ok(badge, name + ': a solid badge takes the solid color of its tone');
  }
}

/** What stands under or beside something else starts on the same line. */
async function checkEdges(page, draw, near) {
  await draw(
    `<div style="inline-size: 400px">${await example('variants/card/header-buttons')}</div>
    <article data-fui="card" id="plain"><h3 data-part="title">Orders</h3><div data-part="body" data-flush>
      <div data-fui="table-scroll"><table data-fui="table"><tr><td>One</td></tr></table></div></div></article>
    <div data-look="mist">${await example('variants/tree/choose-several')}</div>
    <div>${await example('variants/meter/upright')}</div>
    <div>${await example('variants/timeline/dated-history')}</div>
    <div style="inline-size: 900px">${await example('variants/sidebar/text-navigation')}</div>
    <dialog data-fui="dialog" id="ask"><h2>Which copies?</h2><fieldset data-fui="radio-group">
      <label><input type="radio" data-fui="radio" name="a">All</label></fieldset></dialog>`,
  );
  const found = await page.evaluate(() => {
    document.querySelector('#ask').showModal();
    const bar = document.querySelector('[data-part="bar"]').getBoundingClientRect();
    const label = document.querySelector('[data-part="group-label"]').getBoundingClientRect();
    const urgent = document.querySelector('[data-variant="upright"]');
    return {
      title: words('[data-fui="card"] [data-part="title"]').left,
      cell: words('[data-fui="card"] tbody td').left,
      plain: words('#plain td').left - words('#plain h3').left,
      corner: parseFloat(styleOf('[data-fui="tree"] [data-part="check"]').borderRadius),
      cut: [...document.querySelectorAll('[data-fui="tree"] [data-part="label"]')]
        .filter((node) => node.scrollWidth > node.clientWidth)
        .map((node) => node.textContent),
      word: words(urgent.nextSibling).bottom,
      story: words(urgent.closest('tr').cells[0]).bottom,
      date: styleOf('[data-variant="activity"] time').fontFamily,
      name: styleOf('[data-variant="activity"] strong').fontFamily,
      bar: bar.top + bar.height / 2,
      label: label.top + label.height / 2,
      gap:
        document.querySelector('#ask fieldset').getBoundingClientRect().top -
        document.querySelector('#ask h2').getBoundingClientRect().bottom,
    };
  });
  near(found.cell, found.title, 'a table in a card starts under its title');
  near(found.plain, 0, 'and in a card with a space of its own around it');
  assert.ok(found.corner <= 6, 'a box of a tree stays a box: ' + found.corner);
  assert.deepEqual(found.cut, [], 'names in a tree');
  assert.equal(found.date, found.name, 'a date in a history is text');
  near(found.word, found.story, 'a word beside an upright meter keeps to the line of its row', 0.5);
  near(found.label, found.bar, 'the first title of a sidebar stands beside the bar');
  assert.ok(found.gap >= 12, 'a list under the title of a dialog: ' + found.gap);
}

async function checkTables(page, draw, near) {
  const detail = '<tr data-part="detail"><td colspan="4">More about it</td></tr>';
  await draw(
    table(
      `<tbody><tr><td><button data-part="expand" aria-label="More"></button></td>
        <th scope="row">Spring</th><td>Open</td><td></td></tr>${detail}</tbody>`,
      'id="opens"',
    ) +
      table(
        `<tbody>${row('One')}</tbody><tbody>${row('Two')}${row('Three')}${row('Four', 'hidden')}</tbody>`,
        'id="groups" data-appearance="framed"',
      ),
  );
  const found = await page.evaluate(() => ({
    name: words('#opens tbody th').left,
    detail: words('#opens [data-part="detail"] td').left,
    lines: [...document.querySelectorAll('#groups tbody tr:not([hidden]) > th')].map(
      (cell) => getComputedStyle(cell).borderBottomWidth,
    ),
  }));
  near(found.detail, found.name, 'details start under the name of their row');
  assert.deepEqual(found.lines, ['1px', '1px', '0px'], 'the last row that is seen has no line');
}

/** Four columns on a phone: a name keeps some words on a line, and a field shows its value. */
async function checkPhone(page, draw) {
  await page.setViewportSize({ width: 375, height: 800 });
  await draw(
    (await example('variants/table/select-and-sort')) +
      (await example('variants/table/quiet-fields')) +
      `<dialog data-fui="dialog" id="ask"><h2>Sure?</h2><div data-fui="cluster" data-align="end">
        <button data-fui="button">No</button><button data-fui="button">Yes</button></div></dialog>`,
  );
  const found = await page.evaluate(() => {
    document.querySelector('#ask').showModal();
    const lines = (cell) =>
      Math.round(words(cell).height / parseFloat(getComputedStyle(cell).lineHeight));
    const quiet = document.querySelector('[data-fields="quiet"]');
    const box = document.querySelector('#ask').getBoundingClientRect();
    const buttons = [...document.querySelectorAll('#ask button')].map(
      (button) => button.getBoundingClientRect().width,
    );
    return {
      lines: Math.max(
        ...[...document.querySelectorAll('[data-fui="table-frame"] tbody th')].map(lines),
      ),
      selects: Math.min(...[...quiet.querySelectorAll('select')].map((node) => node.offsetWidth)),
      fits: quiet.offsetWidth <= quiet.parentElement.clientWidth,
      buttons: buttons.reduce((sum, width) => sum + width) / box.width,
    };
  });
  assert.ok(found.lines <= 2, 'a name of three or four words takes ' + found.lines + ' lines');
  assert.ok(found.selects >= 100, 'a field without a frame shows its value: ' + found.selects);
  assert.ok(found.fits, 'four narrow columns still fit');
  assert.ok(found.buttons > 0.8, 'the answers of a dialog take its width: ' + found.buttons);
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** One box checked in 300 rows. A `:has()` in the wrong place made Chrome restyle all 12,000 parts. */
async function checkCost(page, draw) {
  const rows = Array.from({ length: 300 }, (_, index) => row('Row ' + index)).join('');
  await draw(
    `<div data-fui="table-frame"><div data-part="toolbar"><button data-fui="button">New</button></div>
      <div data-part="selection"><span>1 chosen</span></div>${table(`<tbody>${rows}</tbody>`)}</div>`,
  );
  const client = await page.context().newCDPSession(page);
  const events = [];
  client.on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await client.send('Tracing.start', {
    transferMode: 'ReportEvents',
    categories: 'devtools.timeline',
  });
  await page.evaluate(() => {
    document.querySelector('tbody input').checked = true;
    document.body.getBoundingClientRect();
  });
  const done = new Promise((resolve) => client.once('Tracing.tracingComplete', resolve));
  await client.send('Tracing.end');
  await done;
  await client.detach();
  // It does its work: the bar of the selection comes without a script.
  await page.locator('[data-part="selection"]').waitFor({ state: 'visible' });
  const count = events
    .filter(({ name }) => name === 'UpdateLayoutTree')
    .reduce((sum, { args }) => sum + args.elementCount, 0);
  assert.ok(count > 0 && count < 400, `one checked box restyles ${count} elements`);
}
