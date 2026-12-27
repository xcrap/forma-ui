import { only } from '../catalog-browser.mjs';
import { inWebKit, plain } from './standards.mjs';

/*
  Little room: a narrow card, a phone with large letters, a line that is just full. Each key is a
  catalog id.
*/

const large = { root: 'style="font-size: 200%"' };

/** An address is one long word. All of it can be read where it is the widest thing. */
const breaks = (html) => ({
  'an address that is longer than the line goes on in the next one': async ({ page, expect }) => {
    const address = 'maria.fernanda.albuquerque@edicoesatlantico.example';
    await plain(
      page,
      `<div style="inline-size: 240px">${html.replaceAll('ADDRESS', address)}</div>`,
    );
    const out = await page.locator('[data-fui]:not(html)').evaluate((root) => {
      const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let most = 0;
      while (words.nextNode()) {
        range.selectNodeContents(words.currentNode);
        most = Math.max(most, range.getBoundingClientRect().right);
      }
      return most - root.getBoundingClientRect().right;
    });
    expect(out, 'it ends inside').toBeLessThanOrEqual(0);
  },
});

/** Beside other things a word still stays whole. Each `b` is one that fits a line. */
const keeps = (html) => ({
  'short words stay whole beside a long text': async ({ page, expect }) => {
    await plain(page, `<div style="inline-size: 300px">${html}</div>`);
    const broken = await page.locator('b').evaluateAll((words) =>
      words
        .filter((word) => {
          const range = document.createRange();
          range.selectNodeContents(word);
          return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1;
        })
        .map((word) => word.textContent),
    );
    expect(broken).toEqual([]);
  },
});
const long = 'Everything that was sent from the northern warehouse in the first week of November';

const checks = {
  card: breaks(`<article data-fui="card"><div data-part="header"><h2 data-part="title">ADDRESS</h2>
    <p data-part="description">ADDRESS</p></div><div data-part="body"><p>ADDRESS</p></div></article>`),
  accordion: {
    ...breaks(`<div data-fui="accordion"><details open><summary>ADDRESS</summary>
    <div>Write to ADDRESS.</div></details></div>`),
    ...keeps(`<div data-fui="accordion"><details><summary><span>${long}</span><span><b>Delivered</b></span></summary>
      <div>Words</div></details></div>
      <div style="display:flex"><p>${long}. ${long}.</p><div data-fui="accordion"><details><summary><b>Subscription</b></summary>
      <div>Words</div></details></div></div>`),
  },
  timeline: {
    ...breaks(`<ol role="list" data-fui="timeline"><li><strong>ADDRESS</strong>
    <p>ADDRESS joined.</p></li></ol>`),
    ...keeps(`<ol role="list" data-fui="timeline"><li><strong>Sent</strong>
      <div style="display:flex"><p>${long}</p><span><b>Delivered</b></span></div></li></ol>`),
  },
  command: {
    'its last row is in sight in a window as low as a phone on its side': async ({
      page,
      expect,
    }) => {
      await page.setViewportSize({ width: 780, height: 360 });
      const names = Array.from({ length: 20 }, (_, index) => 'Story ' + index);
      await plain(
        page,
        `<div data-fui="command"><button type="button" data-fui="button" data-command-open>Find</button>
          <dialog data-fui="dialog" aria-label="Find a story"><div data-part="search">
            <input type="search" data-fui="input" aria-label="Story"></div>
          <div data-part="actions">${names.map((name) => `<button type="button" data-command="${name}">${name}</button>`).join('')}</div></dialog></div>`,
      );
      await page.getByRole('button', { name: 'Find' }).click();
      const rows = page.locator('[data-command]');
      // The palette comes with its first opening, and answers keys from then on.
      await expect(rows.first()).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('ArrowUp');
      const last = rows.last();
      await expect(last).toBeInViewport({ ratio: 1 });
      const { y, height } = await page.getByRole('dialog').boundingBox();
      expect(y + height, 'and so is the end of the palette').toBeLessThanOrEqual(360);
    },
  },
  stat: {
    'a figure on its own fits its card in every engine': async ({ page, expect }) => {
      const run = async (tab, origin) => {
        await plain(
          tab,
          `<article data-fui="card" style="inline-size:240px"><div data-part="content">
            <dl data-fui="stat" data-size="lg"><dt>Revenue</dt>
            <dd data-part="value"><bdi>€8,888,888</bdi></dd></dl></div></article>`,
          { origin },
        );
        const free = await tab.evaluate(() => {
          const [card, figure] = ['[data-fui="card"]', 'bdi'].map((name) =>
            document.querySelector(name).getBoundingClientRect(),
          );
          return card.right - figure.right;
        });
        expect(free, 'it ends inside the card').toBeGreaterThan(8);
      };
      await run(page);
      await inWebKit(page, run);
    },
  },
  'tags-input': {
    'a line that is just full has no empty one below it': async ({ page, expect }) => {
      const field = (width) =>
        `<div style="inline-size:${width}px"><div data-fui="tags-input"><label for="t${width}">Tags</label>
         <input id="t${width}" name="tags" value="Lisbon, Azores, Porto"></div></div>`;
      const widths = Array.from({ length: 40 }, (_, step) => 200 + step);
      await plain(page, widths.map(field).join(''));
      const below = () =>
        page.locator('[data-part="pills"]').evaluateAll((boxes) =>
          boxes.map((box) => {
            const last = [...box.querySelectorAll('[data-part="pill"]')].at(-1);
            return Math.round(
              box.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom,
            );
          }),
        );
      await expect(page.locator('[data-part="pill"]')).toHaveCount(120);
      expect(Math.max(...(await below()))).toBeLessThan(12);
      // Whoever comes to write sees where.
      const draft = page.locator('[data-part="draft"]').first();
      await draft.focus();
      await page.keyboard.type('Faro');
      await expect(draft).toBeInViewport();
      const [text, pill] = [await draft.boundingBox(), page.locator('[data-part="pill"]').nth(2)];
      const { x, y, width, height } = await pill.boundingBox();
      expect(text.x >= x + width || text.y >= y + height, 'beside or below the last').toBe(true);
    },
    'a padding of your own moves the pills too': async ({ page, expect }) => {
      const field = (kind) =>
        `<div data-fui="${kind}"><label for="${kind}">Tags</label>
         <input id="${kind}" name="${kind}" value="Lisbon"></div>`;
      await plain(
        page,
        `<div style="--fui-field-padding: 2rem">${field('tags-input')}
         <input data-fui="input" id="plain" value="Lisbon"></div>`,
      );
      const [pill, box] = [page.locator('[data-part="pill"]'), page.locator('#plain')];
      const starts = await pill.evaluate((one) => {
        const words = document.createRange();
        words.selectNodeContents(one);
        return words.getBoundingClientRect().left;
      });
      expect(starts - (await box.boundingBox()).x).toBeCloseTo(33, 0);
    },
  },
  radio: {
    'what is wrong with one option has its sign': async ({ page, expect }) => {
      const option = (kind) =>
        `<fieldset data-fui="${kind}-group"><legend>Plan</legend><label>
         <input data-fui="${kind}" type="${kind}" name="${kind}"><span><strong>Yearly</strong>
         <small data-part="error">This plan has ended.</small></span></label></fieldset>`;
      await plain(page, option('radio') + option('checkbox'));
      const signs = await page
        .locator('small')
        .evaluateAll((all) =>
          all.map((one) => getComputedStyle(one, '::before').maskImage.includes('alert.svg')),
        );
      expect(signs).toEqual([true, true]);
    },
  },
  table: {
    'card labels follow columns across merged headings and cells': async ({ page, expect }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await plain(
        page,
        `<table data-fui="table" data-narrow="cards" aria-label="Articles">
          <thead><tr><th colspan="2">Article</th><th>Status</th><th>Author</th><th>Reads</th></tr></thead>
          <tbody>
            <tr><td>Cover</td><th scope="row">Tides</th><td>Live</td><td>Rui</td><td>132</td></tr>
            <tr><td colspan="2">Harbor</td><td>Draft</td><td>Leonor</td><td>0</td></tr>
          </tbody>
        </table>`,
      );
      const labels = await page
        .locator('tbody tr')
        .evaluateAll((rows) =>
          rows.map((row) => Array.from(row.cells, (cell) => cell.getAttribute('data-label'))),
        );
      expect(labels).toEqual([
        ['Article', null, 'Status', 'Author', 'Reads'],
        [null, 'Status', 'Author', 'Reads'],
      ]);
    },
    'dates in a column are as wide as each other': async ({ page, expect }) => {
      const day = (date) =>
        `<tr><td>${date}</td><td><time datetime="${date}">${date}</time></td></tr>`;
      const rows = ['2026-11-11', '2026-08-30', '2027-01-17'].map(day).join('');
      await plain(page, `<table data-fui="table"><tbody>${rows}</tbody></table>`);
      await page.evaluate(() => document.fonts.ready);
      const widths = await page
        .locator('time')
        .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().width));
      for (const width of widths) expect(width).toBeCloseTo(widths[0], 1);
    },
    'three buttons in a row fit into a card on a phone': async ({ page, expect }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      const button = (name) =>
        `<button data-fui="button" data-size="sm" data-icon-only aria-label="${name}">x</button>`;
      const cells = ['<input data-fui="checkbox" type="checkbox" aria-label="Harbor">']
        .concat('Harbor', '<span data-fui="badge">Published</span>')
        .concat(
          `<div data-fui="button-group">${['Edit', 'View', 'Delete'].map(button).join('')}</div>`,
        )
        .map((cell) => `<td>${cell}</td>`);
      await plain(
        page,
        `<section data-fui="card" data-layout="panel"><div data-fui="table-frame"><div data-fui="table-scroll">
          <table data-fui="table"><tbody><tr>${cells.join('')}</tr></tbody></table></div></div></section>`,
      );
      const card = await page.locator('section').boundingBox();
      const last = await page.getByRole('button', { name: 'Delete' }).boundingBox();
      expect(last.x + last.width).toBeLessThanOrEqual(card.x + card.width);
    },
    'nor does a title with a status and three buttons need more than a phone': async (tools) => {
      const { page: catalog, expect } = tools;
      const page = await catalog
        .context()
        .browser()
        .newPage({ viewport: { width: 375, height: 700 }, hasTouch: true });
      const button = (name) =>
        `<button data-fui="button" data-size="sm" data-icon-only aria-label="${name}">x</button>`;
      await plain(
        page,
        `<section data-fui="card" data-layout="panel"><div data-fui="table-frame"><div data-fui="table-scroll">
          <table data-fui="table"><tbody><tr><th scope="row">Working the black sand of the island</th>
          <td hidden></td><td><span data-fui="badge">Published</span></td><td><div data-fui="button-group">
          ${['Edit', 'View', 'Delete'].map(button).join('')}</div></td></tr></tbody></table>
        </div></div></section>`,
        { origin: new URL(catalog.url()).origin },
      );
      const over = await page
        .locator('[data-fui="table-scroll"]')
        .evaluate((box) => box.scrollWidth - box.clientWidth);
      expect(over, 'nothing to scroll to').toBe(0);
      await page.close();
    },
  },
  switch: {
    'large letters on a small phone keep whole words': async ({ page, expect }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      const row = `<div data-fui="card"><label data-fui="settings-row"><span><strong>Review requests</strong>
        <small>When an editor assigns you a story.</small></span>
        <input data-fui="switch" type="checkbox" role="switch"></label></div>`;
      await plain(page, row, large);
      const text = await page.locator('span').boundingBox();
      const control = await page.getByRole('switch').boundingBox();
      expect(control.y, 'the switch goes below the words').toBeGreaterThanOrEqual(
        text.y + text.height,
      );
      // With letters of the usual size it stays beside them.
      await plain(page, row);
      const [words, beside] = [
        await page.locator('span').boundingBox(),
        await page.getByRole('switch').boundingBox(),
      ];
      expect(beside.x).toBeGreaterThanOrEqual(words.x + words.width);
      expect(beside.y).toBeLessThan(words.y + words.height / 2);
    },
  },
};

export const fixture = true;
export default Object.fromEntries(
  Object.entries(checks).map(([id, all]) => [
    id,
    only('HTML', async (tools) => {
      for (const run of Object.values(all)) await run(tools);
    }),
  ]),
);
