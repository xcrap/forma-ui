// The code of a component that did not arrive, because the connection was gone for a moment.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { inWebKit } from './standards.mjs';

const source = new URL('../../packages/core/', import.meta.url);

/**
 * The files of the library one by one, as a page has them that builds nothing. So each has its own
 * imports. A page starts while those in `missing` do not arrive, and `run` gets it afterwards.
 */
async function without({ page, missing, body }, run) {
  let gone = missing;
  let asked = 0;
  const server = createServer(async ({ url, socket }, response) => {
    if (url === '/') {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.end(
        `<!doctype html><html lang="en"><title>Lost</title><body>${body}<script type="module">
          window.lost = 0;
          window.reportError = () => window.lost++;
          const { enhance, whenReady } = await import('/src/index.js');
          enhance();
          window.whenReady = whenReady;
          await whenReady();
          document.documentElement.dataset.done = '';</script>`,
      );
    }
    if (gone.some((file) => url === '/src/' + file)) {
      asked++;
      return socket.destroy();
    }
    const code = await readFile(new URL('.' + url, source)).catch(() => {});
    response.writeHead(code ? 200 : 404, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(code);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.locator('html[data-done]').waitFor({ state: 'attached' });
    await run({
      asked: () => asked,
      /** The connection is back, and the browser says so. */
      async comesBack() {
        gone = [];
        await page.evaluate(async () => {
          dispatchEvent(new Event('online'));
          await window.whenReady();
        });
      },
    });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
/** In the browser of this run, and in Safari's engine, which asks for no lost file by itself. */
const inBoth = (run) =>
  only('HTML', async ({ page, expect }) => {
    const own = await page.context().browser().newPage();
    try {
      await run(own, expect);
    } finally {
      await own.close();
    }
    await inWebKit(page, (other) => run(other, expect));
  });

const lane = (id, cards) =>
  `<section data-lane="${id}"><header><h3>${id}</h3></header><div data-part="cards">${cards}</div></section>`;
const board =
  '<div role="region" aria-label="Plan" data-fui="kanban"><div data-part="lanes">' +
  lane('a', '<article data-card="1"><button data-move="next">Next</button></article>') +
  lane('b', '') +
  '</div></div>';
const pictures =
  '<div data-fui="gallery" data-sortable><ul data-part="items">' +
  ['1', '2'].map((id) => `<li data-part="item" data-value="${id}">${id}</li>`).join('') +
  '</ul></div>';
const slides =
  '<div data-fui="carousel" role="region" aria-label="Views"><div data-part="track" tabindex="0" style="display:flex;overflow:auto;inline-size:300px">' +
  ['1', '2', '3'].map((id) => `<div style="flex:0 0 300px;block-size:200px">${id}</div>`).join('') +
  '</div></div>';

export const fixture = true;
export default {
  // The file itself, one that it imports, one that this imports, and so on.
  kanban: inBoth(async (page, expect) => {
    for (const missing of [
      ['on-demand/kanban.js'],
      ['rich/kanban.js'],
      ['rich/card-drag.js'],
      ['rich/edge-scroll.js'],
      ['rich/kanban.js', 'rich/card-drag.js'],
    ])
      await without({ page, missing, body: board }, async ({ asked, comesBack }) => {
        expect(asked(), missing + ' was asked for').toBeGreaterThan(0);
        expect(await page.evaluate(() => window.lost), 'and the page heard of it').toBe(1);
        const next = page.getByRole('button', { name: 'Next' });
        // Somebody uses it while the connection is still gone.
        await next.click();
        await page.evaluate(() => window.whenReady());
        await expect(page.locator('[data-lane="a"] [data-card]')).toHaveCount(1);
        await comesBack();
        await next.click();
        await expect(page.locator('[data-lane="b"] [data-card]'), missing.join()).toHaveCount(1);
      });
  }),
  // A part of a component that has started without it.
  gallery: inBoth(async (page, expect) => {
    for (const missing of [['advanced-forms/sort-tiles.js'], ['rich/edge-scroll.js']])
      await without({ page, missing, body: pictures }, async ({ asked, comesBack }) => {
        expect(asked(), missing + ' was asked for').toBeGreaterThan(0);
        const menu = page.locator('[data-fui="gallery"] [data-part="move"]');
        await expect(menu).toHaveCount(0);
        await comesBack();
        await expect(menu, missing.join()).toHaveCount(1);
      });
  }),
  carousel: inBoth(async (page, expect) => {
    const missing = ['rich/track-drag.js'];
    await without({ page, missing, body: slides }, async ({ asked, comesBack }) => {
      const track = page.locator('[data-part="track"]');
      await track.hover();
      await expect.poll(asked).toBeGreaterThan(0);
      await comesBack();
      const { x, y } = await track.boundingBox();
      await expect(async () => {
        await page.mouse.move(0, 400);
        await page.mouse.move(x + 200, y + 50);
        await page.mouse.down();
        await page.mouse.move(x + 100, y + 50, { steps: 4 });
        const isHeld = await track.evaluate((element) => element.matches('[data-dragging]'));
        await page.mouse.up();
        expect(isHeld).toBe(true);
      }).toPass({ timeout: patience });
    });
  }),
};
