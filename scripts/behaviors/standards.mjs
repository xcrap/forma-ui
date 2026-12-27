import { openDocument } from '../behavior-fixture.mjs';
import { engine } from '../engine.mjs';
import { readFile } from 'node:fs/promises';
import { webkit } from '@playwright/test';
import { only, openComponent, selectLanguage, showExample } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { restless } from '../restless.mjs';

/** A page of its own, with nothing but the library and this markup. */
export async function plain(
  page,
  body,
  { headers = {}, root = '', style = '', origin, until } = {},
) {
  await openDocument(
    page,
    `<!doctype html><html lang="en" data-fui="page" ${root}><title>Plain</title>` +
      '<meta name="viewport" content="width=device-width">' +
      '<link rel="stylesheet" href="/forma/styles/index.css">' +
      `<style>${style}</style><body style="margin:1rem">` +
      body +
      '<script type="module">import { enhance } from "/forma/src/index.js";' +
      'enhance(); document.documentElement.dataset.done = "";</script>',
    { origin, headers, until },
  );
  await page.locator('html[data-done]').waitFor({ state: 'attached' });
}
/** The same markup where no script will ever run. */
export async function silent(page, markup, run) {
  const tab = await page.context().browser().newPage({ javaScriptEnabled: false });
  tab.setDefaultTimeout(patience);
  try {
    await tab.goto(new URL('/forma/LICENSE', page.url()).href);
    await tab.setContent(
      `<!doctype html><link rel="stylesheet" href="/forma/styles/index.css">${markup}`,
    );
    await run(tab);
  } finally {
    await tab.close();
  }
}
/** The Trusted Types policies that the README tells a page to allow. */
async function documentedPolicies() {
  const readme = await readFile(new URL('../../README.md', import.meta.url), 'utf8');
  return readme.match(/`(trusted-types [^`]+)`/)?.[1] ?? 'trusted-types forma-editor';
}
/** Safari's engine is the only one with some of these faults. */
export async function inWebKit(page, run) {
  const browser = await webkit.launch();
  try {
    const other = await browser.newPage({ viewport: { width: 700, height: 600 } });
    await run(other, new URL(page.url()).origin);
  } finally {
    await browser.close();
  }
}
/** The columns of a picture, from 0 to 1, with anything but the color it has most of. */
const painted = (page, picture) =>
  page.evaluate(async (source) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + source;
    await image.decode();
    const { width, height } = image;
    const pen = new OffscreenCanvas(width, height).getContext('2d');
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, width, height);
    const ink = (at) => data.slice(at, at + 3).join();
    const inks = Array.from({ length: width * height }, (_, index) => ink(index * 4));
    const [ground] = Object.entries(Object.groupBy(inks, (one) => one)).sort(
      ([, a], [, b]) => b.length - a.length,
    )[0];
    const found = new Set();
    for (const [index, one] of inks.entries())
      if (one !== ground) found.add((index % width) / width);
    return [...found].sort((a, b) => a - b);
  }, picture.toString('base64'));

const rows = ['Ana', 'Rui', 'Eva'].map(
  (name, index) =>
    `<tr><td data-label="Name">${name}</td><td data-label="Words">${[30, 10, 20][index]}</td>` +
    `<td><input aria-label="Note on ${name}"></td></tr>`,
);
const table = (options = '', head = '') =>
  `<div data-fui="table-scroll"><table data-fui="table" ${options}><caption>Desk</caption><thead ${head}><tr>` +
  '<th>Name</th><th><button type="button">Words</button></th><th>Note</th></tr></thead>' +
  `<tbody>${rows.join('')}</tbody></table></div>`;

/** They are about the markup and the styles, which are the same in React. */
const checks = {
  table: async ({ page, expect, assert }) => {
    await plain(page, table('data-sortable data-narrow="cards"'));
    const words = page.getByRole('columnheader', { name: 'Words' });
    const sort = words.getByRole('button');
    await expect(sort).toHaveAttribute('aria-description', 'Sortable');
    await expect(page.locator('[aria-sort]'), 'no order is not "none"').toHaveCount(0);

    // A row that moves keeps what stands in it, down to the cursor.
    const note = page.getByRole('textbox', { name: 'Note on Ana' });
    await note.fill('Harbor');
    await note.evaluate((input) => input.setSelectionRange(2, 4));
    await sort.evaluate((button) => button.click());
    await expect(words).toHaveAttribute('aria-sort', 'ascending');
    // Safari cannot move a row without taking it out.
    if (engine !== 'webkit') await expect(note).toBeFocused();
    assert.deepEqual(await note.evaluate((i) => [i.selectionStart, i.selectionEnd]), [2, 4]);

    // Only what scrolls is a stop of the keyboard, and then it has a name.
    const frame = page.locator('[data-fui="table-scroll"]');
    await expect(frame).not.toHaveAttribute('tabindex');
    await page.addStyleTag({ content: '[data-fui="table"] { min-inline-size: 90rem }' });
    await expect(page.getByRole('region', { name: 'Desk' })).toHaveAttribute('tabindex', '0');
    await page.addStyleTag({ content: '[data-fui="table"] { min-inline-size: 0 !important }' });
    await expect(frame).not.toHaveAttribute('role');

    // On a phone the names of the columns are drawn, and not read a second time.
    await page.setViewportSize({ width: 390, height: 800 });
    const cell = page.locator('td[data-label="Words"]').first();
    await expect
      .poll(() => cell.evaluate((node) => getComputedStyle(node, '::before').content))
      .toBe('"Words" / ""');

    // The line of a busy table: under the header in Safari too, and in the reader's own colors.
    const drawsLine = async (tab, origin) => {
      await plain(tab, table('aria-busy="true"'), {
        origin,
        style: '::after { animation: fui-table-busy 1.2s -0.5s linear paused !important }',
      });
      const { x, y, width, height } = await tab.locator('thead').boundingBox();
      // The upper half of the line. The other half covers the hairline of the header, which is a
      // change as well when nobody sees a line.
      const clip = { x, y: Math.round(y + height) - 2, width, height: 1 };
      const busy = await tab.screenshot({ clip });
      await tab.locator('table').evaluate((node) => node.removeAttribute('aria-busy'));
      return !busy.equals(await tab.screenshot({ clip }));
    };
    await page.setViewportSize({ width: 700, height: 600 });
    // It runs the way one reads. Held still a third of the way, it is on the side it came from.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    for (const dir of ['ltr', 'rtl']) {
      await plain(page, table('aria-busy="true"'), {
        root: `dir="${dir}"`,
        style:
          '::after { animation-play-state: paused !important; animation-delay: -0.4s !important }',
      });
      const { x, y, width, height } = await page.locator('thead').boundingBox();
      const clip = { x, y: Math.round(y + height) - 2, width, height: 1 };
      const seen = await painted(page, await page.screenshot({ clip }));
      const middle = (seen[0] + seen.at(-1)) / 2;
      assert.ok(dir === 'ltr' ? middle < 0.4 : middle > 0.6, dir + ': the line is at ' + middle);
    }
    await page.emulateMedia({ reducedMotion: null });
    await page.emulateMedia({ forcedColors: 'active' });
    assert.ok(await drawsLine(page), 'a busy table shows its line in forced colors');
    await page.emulateMedia({ forcedColors: 'none' });
    await inWebKit(page, async (tab, origin) => {
      assert.ok(await drawsLine(tab, origin), 'the line stands under the header in Safari');
    });
  },

  progress: async ({ page, assert }) => {
    // Without a value the bar begins where reading begins.
    for (const dir of ['ltr', 'rtl']) {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await plain(page, '<progress data-fui="progress" aria-label="Upload"></progress>', {
        root: `dir="${dir}"`,
        // Held still from the start, a little after it set out.
        style:
          'progress { inline-size: 300px; --fui-progress-bg: #fff; --fui-progress-bar-bg: #000 }' +
          'progress, progress::-webkit-progress-value { animation-play-state: paused !important; animation-delay: -0.15s !important }',
      });
      const seen = await painted(page, await page.locator('progress').screenshot());
      assert.ok(seen.length, dir + ': a bar without a value shows');
      const middle = (seen[0] + seen.at(-1)) / 2;
      assert.ok(dir === 'ltr' ? middle < 0.5 : middle > 0.5, dir + ': it stands at ' + middle);
    }
    // Somebody who asked for less motion sees a slow fade, in the bar and in the ring.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const looks = ['', 'data-layout="ring"', 'data-layout="ring" data-size="lg"'];
    const bar = (look) => `<progress data-fui="progress" ${look} aria-label="Upload"></progress>`;
    await plain(page, looks.map(bar).join(''));
    assert.ok((await page.evaluate(restless)).length, 'a ring without a value turns');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.deepEqual(await page.evaluate(restless), []);
    const fades = await page
      .locator('progress')
      .evaluateAll((all) => all.map((node) => getComputedStyle(node).animationName));
    assert.deepEqual(fades, Array(looks.length).fill('fui-progress-pulse'));
  },

  tree: async ({ page, expect }) => {
    // An open folder is the icon of that name, wherever the sheet of icons has it.
    const icon = (name) => `<span data-fui="icon" data-icon="${name}" aria-hidden="true"></span>`;
    const row = (name) =>
      `<div data-part="item">${icon(name)}<span data-part="label">A</span></div>`;
    await plain(
      page,
      `<ul data-fui="tree" aria-label="Files"><li data-expanded>${row('folder')}` +
        `<ul><li>${row('file')}</li></ul></li></ul>${icon('folder-open')}`,
    );
    const place = (name) =>
      page.locator(`[data-icon="${name}"]`).evaluate((node) => getComputedStyle(node).maskPosition);
    expect(await place('folder')).toBe(await place('folder-open'));
  },

  chart: async ({ page, assert }) => {
    // An example that wants to be wider than a phone does not widen the page.
    await inWebKit(page, async (tab, origin) => {
      await tab.setViewportSize({ width: 390, height: 844 });
      await openComponent(tab, origin, 'composer');
      await selectLanguage(tab, 'React');
      await showExample(tab, 'team-reply', 'React');
      const wider = await tab.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      assert.equal(wider, 0, 'the page is wider than the screen');
    });
  },

  skeleton: async ({ page, assert }) => {
    await plain(
      page,
      '<div id="s" style="padding:8px"><span data-fui="skeleton" data-shape="text"><span></span><span></span></span></div>',
    );
    await page.emulateMedia({ forcedColors: 'active' });
    const seen = await painted(page, await page.locator('#s').screenshot());
    assert.ok(seen.length, 'a line that waits shows in forced colors');
    // No animation goes on for somebody who asked for less motion, whichever one it is.
    await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
    const box = (animation) =>
      `<span data-fui="skeleton" data-animation="${animation}" style="width: 6rem; height: 2rem"></span>`;
    await plain(page, ['shimmer', 'pulse', 'static'].map(box).join(''));
    const endless = () => page.evaluate(() => document.getAnimations().length);
    assert.ok((await endless()) >= 2, 'one runs over it and one fades');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await endless(), 0);
  },

  field: async ({ page, assert }) => {
    const field = (layout) =>
      `<fieldset data-fui="field" ${layout}><legend>Prints</legend>` +
      '<input data-fui="input" aria-label="Amount"></fieldset>';
    await inWebKit(page, async (tab, origin) => {
      await plain(tab, field('') + field('data-layout="inline"'), { origin });
      const [above, beside] = await tab.locator('fieldset').evaluateAll((fields) =>
        fields.map((field) => {
          const words = document.createRange();
          words.selectNodeContents(field.querySelector('legend'));
          const [name, input] = [words, field.querySelector('input')].map((part) =>
            part.getBoundingClientRect(),
          );
          return {
            gap: input.top - name.bottom,
            across: input.left - name.right,
            off: Math.abs((input.top + input.bottom - name.top - name.bottom) / 2),
          };
        }),
      );
      assert.ok(above.gap >= 8, 'the legend keeps its distance in Safari: ' + above.gap);
      assert.ok(beside.across >= 8, 'it stands beside the control: ' + beside.across);
      assert.ok(beside.off <= 2, 'and on the same line: ' + beside.off);
    });
  },

  checkbox: async ({ page, expect }) => {
    const pill = (name, on) =>
      `<label data-part="option"><input type="checkbox" data-fui="checkbox" ${on}>${name}</label>`;
    await plain(
      page,
      `<fieldset data-fui="checkbox-group" data-layout="pills"><legend>Islands</legend>
        ${pill('Pico', 'checked')}${pill('Faial', '')}</fieldset>`,
    );
    // Forced colors draw a border that has none, and the tick would stand in a ring.
    await page.emulateMedia({ forcedColors: 'active' });
    const rings = await page
      .locator('label')
      .evaluateAll((pills) => pills.map((one) => getComputedStyle(one, '::before').visibility));
    expect(rings).toEqual(['hidden', 'visible']);
    await page.emulateMedia({ forcedColors: 'none' });
  },

  select: async ({ page, expect }) => {
    // Safari turns the sign of an open list over, for reduced motion as well.
    await inWebKit(page, async (tab, origin) => {
      await plain(tab, '<select data-fui="select" aria-label="Desk"><option>News</select>', {
        origin,
      });
      const list = tab.getByRole('combobox');
      const sign = () =>
        list.evaluate((select) => [
          getComputedStyle(select, '::picker-icon').transform,
          document.getAnimations().filter(({ effect }) => effect.pseudoElement === '::picker-icon')
            .length,
        ]);
      await list.focus();
      await list.press('Space');
      await expect.poll(() => list.evaluate((select) => select.matches(':open'))).toBe(true);
      expect(await sign()).toEqual(['none', 0]);
    });
  },

  badge: async ({ page, expect }) => {
    await plain(
      page,
      '<span data-fui="badge" data-appearance="outline" style="--fui-badge-border: #f00">New</span>',
    );
    await expect(page.locator('span')).toHaveCSS('border-top-color', 'rgb(255, 0, 0)');
  },

  composer: async ({ page, expect, assert }) => {
    await plain(
      page,
      '<form data-fui="composer"><textarea data-part="message" aria-label="Note" rows="2" data-max-rows="5"></textarea>' +
        '<div data-part="attachments" hidden><span data-part="attachment-names"></span></div>' +
        '<div data-part="actions"><div data-part="leading"><label data-part="attach">' +
        '<input type="file" data-attachments aria-label="Attach" multiple></label></div></div></form>',
    );
    // As high as its lines, between the two numbers. The browser does it, so nothing is measured.
    const note = page.getByRole('textbox');
    const height = async (lines) => {
      await note.fill(Array(lines).fill('Line').join('\n'));
      return note.evaluate((element) => element.offsetHeight);
    };
    const [one, two, four, nine, many] = [
      await height(1),
      await height(2),
      await height(4),
      await height(9),
      await height(30),
    ];
    assert.equal(one, two, 'the rows that it begins with');
    assert.ok(four > two && nine > four, 'grows: ' + [two, four, nine]);
    assert.equal(nine, many, 'up to its limit');
    assert.equal(await note.evaluate((element) => element.style.height), '');

    // A long name gives way in its middle, is in the page once, and can be read in whole.
    const name = 'a-very-long-name-for-a-photograph-of-the-caldera-in-winter-final.jpeg';
    await page
      .getByLabel('Attach')
      .setInputFiles(
        [name, 'short.txt'].map((name) => ({ name, mimeType: '', buffer: Buffer.of() })),
      );
    const [long, short] = await page.locator('[data-part="file"] > [data-part="name"]').all();
    await expect(long).toHaveText(name);
    await expect(long.locator('> :last-child')).toBeInViewport();
    await long.hover();
    await expect(page.locator('[data-part="tip"], [data-fui="tooltip"]').last()).toHaveText(name);
    assert.ok(await long.evaluate(({ firstChild: a }) => a.scrollWidth > a.clientWidth));
    assert.ok(await short.evaluate(({ firstChild: a }) => a.scrollWidth <= a.clientWidth));
    // With a hint already showing, the next name is checked at once.
    await short.hover();
    await expect(page.locator('[data-part="tip"]:popover-open')).toHaveCount(0);

    // The square of the stop button is a background, which forced colors take away.
    await plain(
      page,
      '<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>' +
        '<div data-part="actions"><button type="button" data-fui="button" data-part="stop" aria-label="Stop"></button></div></form>',
    );
    const stop = page.getByRole('button', { name: 'Stop' });
    for (const forcedColors of ['none', 'active']) {
      await page.emulateMedia({ forcedColors });
      const { x, y, width, height } = await stop.boundingBox();
      // Only the middle, without the edge of the button.
      const clip = { x: x + width / 2 - 8, y: y + height / 2 - 8, width: 16, height: 16 };
      const seen = await painted(page, await page.screenshot({ clip }));
      assert.ok(seen.length, 'the square shows with forced colors ' + forcedColors);
    }
  },

  'file-upload': async ({ page, expect }) => {
    await plain(
      page,
      '<div data-fui="file-upload" data-preview-images><label for="u">Files</label>' +
        '<div data-part="dropzone"><input id="u" type="file" multiple></div>' +
        '<ul role="list" data-part="files"></ul><div data-part="status" role="status"></div></div>',
    );
    // The page takes the files, and says later that one has arrived.
    await page.evaluate(() =>
      addEventListener('fui:upload', (event) => {
        event.preventDefault();
        window.upload = event.detail;
      }),
    );
    const buffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    await page
      .getByLabel('Files')
      .setInputFiles({ name: 'dusk.png', mimeType: 'image/png', buffer });
    const { width, height } = await page.locator('li img').boundingBox();
    expect([width, height], 'a picture is as wide as it is high').toEqual([36, 36]);
    await page.evaluate(() => window.upload.done('dusk-1'));
    await expect(page.getByRole('status')).toHaveText('dusk.png is uploaded.');
  },

  editor: async ({ page, expect }) => {
    // A page can forbid every other way to write markup and still have an editor.
    await plain(
      page,
      '<div data-fui="editor"><div data-part="toolbar"><button type="button" data-format="link" aria-label="Link">L</button></div>' +
        '<div data-part="document" aria-label="Story"></div>' +
        '<textarea data-part="value" hidden readonly>&lt;p&gt;Saved words&lt;/p&gt;</textarea></div>' +
        '<div data-fui="editor"><div data-part="document" aria-label="Second"><p>Also</p></div></div>',
      {
        headers: {
          'content-security-policy': `require-trusted-types-for 'script'; ${await documentedPolicies()}`,
        },
      },
    );
    await expect(page.locator('[data-fui="editor"][data-ready]')).toHaveCount(2);
    const story = page.getByRole('textbox', { name: 'Story' });
    await expect(story).toHaveText('Saved words');
    // Pasted markup goes through a policy of its own.
    await page.getByRole('textbox', { name: 'Second' }).evaluate((second) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/html', '<p>Pasted <b>words</b></p>');
      const options = { clipboardData, bubbles: true, cancelable: true };
      second.dispatchEvent(new ClipboardEvent('paste', options));
    });
    await expect(page.getByRole('textbox', { name: 'Second' }).locator('strong')).toHaveText(
      'words',
    );
    await page
      .locator('[data-fui="editor"]')
      .first()
      .evaluate((root) =>
        root.dispatchEvent(
          new CustomEvent('fui:editor-insert', { detail: { html: '<b>More</b> ' } }),
        ),
      );
    await expect(story.locator('strong')).toHaveText('More');

    // The Enter that ends a word of an input method is not the one that sets the link.
    await story.press('ControlOrMeta+a');
    await page.getByRole('button', { name: 'Link' }).click();
    const address = page
      .locator('[data-part="link-form"] input, [data-fui="editor"] input')
      .first();
    await address.fill('forma.example');
    await address.dispatchEvent('keydown', { key: 'Enter', keyCode: 229 });
    await expect(address).toBeVisible();
    await address.press('Enter');
    await expect(address).toHaveCount(0);
    await expect(story.locator('a')).toHaveAttribute('href', 'https://forma.example');

    // From here on the browser complains on purpose, on a page where nobody counts that.
    const other = await page.context().browser().newPage();
    const { origin } = new URL(page.url());
    const field = (more, saved = '') =>
      '<form><div data-fui="field"><label for="poster">Poster</label><div data-fui="editor">' +
      '<div data-part="toolbar"><button type="button" data-format="align-center" aria-label="Center">C</button></div>' +
      '<div data-part="document" role="textbox" contenteditable="true"></div>' +
      `<textarea id="poster" name="poster" ${more} data-part="value" hidden readonly>${saved}</textarea>` +
      '</div></div><button>Send</button></form>';
    const poster = other.getByRole('textbox', { name: 'Poster' });
    const send = other.getByRole('button', { name: 'Send' });
    const center = other.getByRole('button', { name: 'Center' });
    const root = other.locator('[data-fui="editor"]');
    const problem = other.locator('[data-part="error"]:visible');
    try {
      // Without the code of the editor its textarea takes over, with the same label and the same rule.
      // This comes first, because a browser that has the code does not ask for it again.
      const engine = /\/editor-engine[^/]*\.js$/;
      const required = 'required data-error-required="Write it."';
      await other.route(engine, (route) => route.abort());
      await plain(other, field(required), { origin });
      const source = other.locator('textarea');
      await expect(source).toBeVisible();
      await other.locator('label').click();
      await expect(source).toBeFocused();
      await send.click();
      await expect(problem).toHaveText('Write it.');
      await expect(source).toHaveAttribute('aria-invalid', 'true');
      await source.fill('<p>By hand</p>');
      await expect(problem).toHaveCount(0);
      await source.evaluate((element) => (element.disabled = true));
      await expect(root).toHaveCSS('cursor', 'not-allowed');

      // The field works while that code is on its way, and what was written stays.
      await other.unroute(engine);
      let arrive;
      const onItsWay = new Promise((resolve) => (arrive = resolve));
      await other.route(engine, async (route) => {
        await onItsWay;
        await route.continue();
      });
      // In Firefox a page has loaded when all its code is there.
      await plain(other, field(required), { origin, until: 'domcontentloaded' });
      await other.evaluate(() => {
        window.sent = [];
        document.querySelector('form').addEventListener('submit', (event) => {
          event.preventDefault();
          window.sent.push(new FormData(event.target).get('poster'));
        });
      });
      // Safari draws nothing before the page has loaded, and Playwright would wait for that.
      if (engine === 'webkit') await other.locator('label').evaluate((label) => label.click());
      else await other.locator('label').click();
      await expect(poster).toBeFocused();
      await send.evaluate((button) => button.click());
      await expect(problem).toHaveText('Write it.');
      await expect(poster).toBeFocused();
      await other.keyboard.type('Early');
      await expect(problem).toHaveCount(0);
      await send.click();
      expect(await other.evaluate(() => window.sent)).toEqual(['Early']);
      await expect(root).not.toHaveAttribute('data-ready');
      arrive();
      await expect(root).toHaveAttribute('data-ready', '');
      await expect(poster).toHaveText('Early');

      // Alignment is a style, and a page can forbid those in markup. It is read all the same.
      await plain(other, field('', '&lt;p style="text-align: center">Night ferry&lt;/p>'), {
        origin,
        headers: {
          'content-security-policy': "require-trusted-types-for 'script'; style-src-attr 'none'",
        },
      });
      await expect(poster.locator('p')).toHaveCSS('text-align', 'center');
      await expect(center).toHaveAttribute('aria-pressed', 'true');
      await poster.press('ControlOrMeta+a');
      await other.keyboard.press('ArrowRight');
      await other.keyboard.press('Enter');
      await other.keyboard.type('Tonight');
      await expect(poster.locator('p').nth(1)).toHaveCSS('text-align', 'center');
    } finally {
      await other.close();
    }

    // On a phone the tools stay in one row. What has no place there is in the menu at its end.
    const phone = await page
      .context()
      .browser()
      .newPage({ viewport: { width: 390, height: 780 }, hasTouch: true });
    try {
      const tools = (count) =>
        '<div data-fui="editor"><div data-part="toolbar">' +
        '<button type="button" data-format="bold" aria-label="Bold">B</button>'.repeat(count) +
        '</div><div data-part="document" aria-label="Text"></div></div>';
      await plain(phone, tools(7) + tools(13), { origin });
      const rows = await phone.locator('[data-part="toolbar"]').evaluateAll((bars) =>
        bars.map((bar) => {
          const shown = [...bar.children].filter((tool) => tool.offsetParent);
          return new Set(shown.map((tool) => tool.offsetTop)).size;
        }),
      );
      expect(rows).toEqual([1, 1]);
      const more = phone.getByRole('button', { name: 'More tools' });
      await expect(more).toHaveCount(1);
      await more.tap();
      const left = phone.getByRole('menuitemcheckbox', { name: 'Bold' });
      expect(await left.count()).toBeGreaterThan(5);
      await phone.keyboard.press('Escape');
      const wide = await phone.evaluate(() => document.documentElement.scrollWidth);
      expect(wide, 'the page itself stays in place').toBeLessThanOrEqual(390);
    } finally {
      await phone.close();
    }
  },
};

export const fixture = Object.keys(checks);
export default Object.fromEntries(
  Object.entries(checks).map(([id, run]) => [id, only('HTML', run)]),
);
