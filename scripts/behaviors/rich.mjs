import assert from 'node:assert/strict';
import { only } from '../catalog-browser.mjs';
import { plain as bare } from './standards.mjs';

/*
  What the rich components do when the page around them changes, or a hand does what nobody plans.
  Each key is a catalog id, and the function gets a page of its own.
*/

/** A page of its own, once everything on it works. */
async function plain(page, body, options) {
  await bare(page, body, options);
  await page.evaluate(async () => (await import('/forma/src/index.js')).whenReady());
}
const middleOf = async (target) => {
  const { x, y, width, height } = await target.boundingBox();
  return [x + width / 2, y + height / 2];
};
/** The mouse, with the button that the page is told about. */
async function mouseOf(page) {
  const session = await page.context().newCDPSession(page);
  return (type, [x, y], buttons) =>
    session.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      buttons,
      button: type === 'mousePressed' ? 'left' : 'none',
      clickCount: type === 'mousePressed' ? 1 : 0,
    });
}

const names = ['sunset', 'dawn', 'violet', 'horizon', 'dusk', 'night'];
const art = (name) => `/examples/html/art/${name}.webp`;
const item = (name, inner = `<img src="${art(name)}" alt="${name}">`) =>
  `<li data-part="item" data-value="${name}">` +
  `<a data-part="picture" data-caption="${name}" href="${art(name)}">${inner}</a></li>`;
const gallery = (attributes = '', inner) =>
  `<div data-fui="gallery" data-columns="3" data-viewer ${attributes}>` +
  `<ul data-part="items" role="list">${names.map((name) => item(name, inner)).join('')}</ul></div>`;
const partsOf = (page) => ({
  root: page.locator('[data-fui="gallery"]'),
  links: page.locator('a[data-part="picture"]'),
  dialog: page.locator('dialog[data-part="viewer"]'),
  heard: page.locator('dialog [data-part="announcement"]'),
  count: page.locator('dialog [data-part="count"]'),
});
const pictureOf = (page) =>
  page.locator('dialog [data-part="slide"]:not([inert]) [data-part="frame"]');
const orderOf = (page) =>
  page.locator('[data-part="item"]').evaluateAll((all) => all.map((one) => one.dataset.value));

const editor = (html, tools, attributes = '') =>
  `<div data-fui="editor" ${attributes}><div data-part="toolbar" role="group" aria-label="Format">` +
  tools.map((tool) => `<button type="button" data-format="${tool}">${tool}</button>`).join('') +
  `</div><div data-part="document" aria-label="Story">${html}</div>` +
  '<textarea name="story" data-part="value" hidden readonly></textarea></div>';
const written = (page) => page.locator('textarea[data-part="value"]');
const ready = (page, expect) =>
  expect(page.locator('[data-fui="editor"]')).toHaveAttribute('data-ready', '');
/** Select these words of the text. */
async function select(page, words) {
  await page.getByRole('textbox', { name: 'Story' }).evaluate((text, words) => {
    text.focus();
    const range = document.createRange();
    const at = text.textContent.indexOf(words);
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    let before = 0;
    while (walker.nextNode()) {
      const { length } = walker.currentNode;
      const place = (index) => index >= before && index <= before + length;
      if (place(at)) range.setStart(walker.currentNode, at - before);
      if (place(at + words.length)) {
        range.setEnd(walker.currentNode, at + words.length - before);
        break;
      }
      before += length;
    }
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }, words);
  // The editor reads the selection from an event that comes later.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
}
const paste = (target, data, files = []) =>
  target.evaluate(
    (target, [data, files]) => {
      const clipboardData = new DataTransfer();
      for (const [type, text] of Object.entries(data)) clipboardData.setData(type, text);
      for (const name of files)
        clipboardData.items.add(new File([name], name, { type: 'image/png' }));
      const event = new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    },
    [data, files],
  );

const checks = {
  gallery: {
    'goes on in the list that the page has now': async ({ page, expect }) => {
      await plain(page, gallery());
      const { root, links, dialog, heard } = partsOf(page);
      await links.nth(1).click();
      await expect(heard).toHaveText('2 of 6, dawn');
      await root.evaluate((root) => root.querySelector('[data-value="violet"]').remove());
      await expect(partsOf(page).count).toHaveText('2 of 5');
      await page.keyboard.press('ArrowRight');
      await expect(heard).toHaveText('3 of 5, horizon');
      await expect(pictureOf(page).locator('img').last()).toHaveAttribute('src', /horizon/);
      // A server sends the whole list again.
      await root.evaluate((root) => {
        const list = root.querySelector('ul');
        list.innerHTML = [...list.children].map((one) => one.outerHTML).join('');
      });
      await page.keyboard.press('ArrowRight');
      await expect(heard).toHaveText('4 of 5, dusk');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(links.nth(3)).toBeFocused();
    },
    'opens again after the page has replaced everything in it': async ({ page, expect }) => {
      await plain(page, gallery());
      const { root, links, dialog } = partsOf(page);
      const at = page.url();
      const swap = () =>
        root.evaluate((root) => {
          const list = root.querySelector('ul').cloneNode(true);
          root.innerHTML = list.outerHTML;
        });
      await links.nth(1).click();
      await expect(dialog).toBeVisible();
      await swap();
      await links.nth(2).click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await swap();
      await links.nth(3).click();
      await expect(dialog).toBeVisible();
      assert.equal(page.url(), at);
    },
    'closes when a key comes while it is closing': async ({ page, expect }) => {
      await plain(page, gallery('', 'Open'));
      const { links, dialog } = partsOf(page);
      await links.nth(1).click();
      await expect(pictureOf(page)).toBeVisible();
      await page.keyboard.press('+');
      await page.keyboard.press('Escape');
      await page.keyboard.press('ArrowRight');
      await expect(dialog).toBeHidden();
    },
    'closes when there is nothing left to show': async ({ page, expect }) => {
      await plain(page, gallery());
      const { root, links, dialog } = partsOf(page);
      await links.first().click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await root.evaluate((root) => {
        root.querySelector('ul').replaceChildren();
        root.querySelector('dialog').showModal();
      });
      await expect(dialog).toBeHidden();
    },
    'shows a very long picture in its own size': async ({ page, expect }) => {
      const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='1000' height='10000'/>";
      await plain(
        page,
        `<div data-fui="gallery" data-viewer><a data-part="picture" href="data:image/svg+xml,${encodeURIComponent(svg)}" data-width="1000" data-height="10000">Map</a></div>`,
      );
      await partsOf(page).links.click();
      await expect(page.locator('dialog [data-loaded]')).toHaveCount(1);
      await page.getByRole('button', { name: 'Zoom in' }).click();
      const width = async () => (await pictureOf(page).boundingBox()).width;
      await expect.poll(width).toBeGreaterThan(990);
    },
    'lets go of a button that went up elsewhere': async ({ page, expect }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await plain(page, `<form>${gallery('data-sortable data-order-name="order"')}</form>`);
      const mouse = await mouseOf(page);
      const { links, dialog } = partsOf(page);
      const [x, y] = await middleOf(links.first());
      await mouse('mouseMoved', [x, y], 0);
      await mouse('mousePressed', [x, y], 1);
      for (const far of [40, 160, 320]) await mouse('mouseMoved', [x + far, y], 0);
      await expect(page.locator('[data-dragging]')).toHaveCount(0);
      assert.deepEqual(await orderOf(page), names);

      await links.nth(1).focus();
      await page.keyboard.press('Enter');
      await expect(dialog).toBeVisible();
      const picture = pictureOf(page);
      const before = await picture.boundingBox();
      const middle = await middleOf(picture);
      await mouse('mousePressed', middle, 1);
      await mouse('mouseMoved', [middle[0] + 30, middle[1]], 1);
      await mouse('mouseMoved', [middle[0] + 200, middle[1]], 0);
      await expect.poll(async () => (await picture.boundingBox()).x).toBeCloseTo(before.x, 0);
    },
    'does not bring a picture back that the page has replaced': async ({ page, expect }) => {
      await plain(page, `<form>${gallery('data-sortable data-order-name="order"')}</form>`);
      const { root, links } = partsOf(page);
      await expect(page.locator('[data-part="handle"]')).toHaveCount(6);
      const [from, to] = [await middleOf(links.first()), await middleOf(links.nth(2))];
      const html = await page.evaluate((all) => all, names.map((name) => item(name)).join(''));
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(from[0] + 30, from[1], { steps: 3 });
      await expect(page.locator('[data-dragging]')).toHaveCount(1);
      await root.evaluate((root, html) => (root.querySelector('ul').innerHTML = html), html);
      await page.mouse.move(...to, { steps: 4 });
      await page.mouse.up();
      assert.deepEqual(await orderOf(page), names);
    },
    'selects up to a press beside the box': async ({ page, expect }) => {
      const choose = (name) =>
        `<label data-part="select"><input type="checkbox" data-fui="checkbox" name="pick" value="${name}" aria-label="${name}"></label></li>`;
      const list = names.map((name) => item(name).replace('</li>', choose(name))).join('');
      await plain(
        page,
        `<div data-fui="gallery" data-columns="3"><ul data-part="items" role="list">${list}</ul></div>`,
      );
      const places = page.locator('[data-part="select"]');
      await places.first().click({ position: { x: 3, y: 3 } });
      // Firefox leaves a click with Shift on a label to the page, so nothing but the page may do it.
      await page.evaluate(() =>
        document.addEventListener('click', (event) => {
          if (event.target.matches('label')) window.isLeft = !event.defaultPrevented;
        }),
      );
      await places.nth(3).click({ position: { x: 3, y: 3 }, modifiers: ['Shift'] });
      await expect(page.locator('[name="pick"]:checked')).toHaveCount(4);
      assert.equal(await page.evaluate(() => window.isLeft), false);
    },
    'loads no picture for a finger that scrolls the page': async ({ page, expect }) => {
      await plain(page, gallery('', '<span style="display:block;height:8rem">Open</span>'));
      const loaded = [];
      page.on('request', (request) => loaded.push(request.url()));
      const press = (pointerType) =>
        partsOf(page)
          .links.nth(pointerType === 'touch' ? 1 : 2)
          .dispatchEvent('pointerdown', { pointerType, isPrimary: true });
      await press('touch');
      await press('mouse');
      await expect.poll(() => loaded.some((url) => url.includes('violet'))).toBe(true);
      assert.ok(!loaded.some((url) => url.includes('dawn')));
    },
    'scrolls the words that do not fit below a picture': async ({ page, expect }) => {
      await page.setViewportSize({ width: 390, height: 600 });
      await plain(page, gallery());
      await page
        .locator('a[data-part="picture"]')
        .nth(1)
        .evaluate((link) => (link.dataset.caption = 'The sea at first light. '.repeat(60)));
      await partsOf(page).links.nth(1).click();
      const caption = page.locator('dialog [data-part="slide"]:not([inert]) [data-part="caption"]');
      await expect(caption).toBeVisible();
      const top = () => caption.evaluate((words) => words.scrollTop);
      await page.keyboard.press('ArrowDown');
      await expect.poll(top).toBeGreaterThan(20);
      const before = await top();
      await page.mouse.move(...(await middleOf(caption)));
      await page.mouse.wheel(0, 120);
      await expect.poll(top).toBeGreaterThan(before + 60);
    },
    'gives the page its scroll back when it goes': async ({ page, expect }) => {
      await plain(page, gallery('data-address="photo"'));
      const { root, links, dialog } = partsOf(page);
      await links.first().click();
      await expect(dialog).toBeVisible();
      await root.evaluate((root) => root.remove());
      await expect.poll(() => page.evaluate(() => history.scrollRestoration)).toBe('auto');
    },
  },
  kanban: {
    'lets go of a card when the button went up elsewhere': async ({ page, expect }) => {
      const lane = (name, cards) =>
        `<section data-lane="${name}"><header><h3>${name}</h3></header><div data-part="cards">${cards}</div></section>`;
      await plain(
        page,
        '<div role="region" aria-label="Board" data-fui="kanban"><div data-part="lanes">' +
          lane(
            'draft',
            '<article data-card="guide" draggable="true"><strong data-part="title">Guide</strong></article>',
          ) +
          lane('review', '') +
          '</div></div>',
      );
      const mouse = await mouseOf(page);
      const card = page.locator('[data-card]');
      const [x, y] = await middleOf(card);
      await mouse('mouseMoved', [x, y], 0);
      await mouse('mousePressed', [x, y], 1);
      for (const far of [40, 160, 320]) await mouse('mouseMoved', [x + far, y], 0);
      await expect(page.locator('[data-dragging]')).toHaveCount(0);
      await expect(page.locator('[data-lane="draft"] [data-card]')).toHaveCount(1);
    },
  },
  editor: {
    'takes a link with a bold word in it as one': async ({ page, expect }) => {
      await plain(
        page,
        editor('<p><a href="https://a.test/">one <b>two</b> three</a> end</p>', ['link']),
      );
      await ready(page, expect);
      const address = page.getByRole('textbox', { name: 'Web address' });
      await select(page, 'one two three');
      await page.getByRole('button', { name: 'link', exact: true }).click();
      await expect(address).toHaveValue('https://a.test/');
      await address.fill('https://b.test/');
      await page.keyboard.press('Enter');
      await expect(written(page)).toHaveValue(
        '<p><a href="https://b.test/">one <strong>two</strong> three</a> end</p>',
      );
    },
    'pastes an address into code as text': async ({ page, expect }) => {
      await plain(page, editor('<pre><code>curl HOST</code></pre>', ['link']));
      await ready(page, expect);
      await select(page, 'HOST');
      await paste(page.getByRole('textbox', { name: 'Story' }), {
        'text/plain': 'https://b.test/',
      });
      await expect(written(page)).toHaveValue('<pre><code>curl https://b.test/</code></pre>');
    },
    'brings back what was too long already': async ({ page, expect }) => {
      await plain(page, editor('<p>Morning light</p>', ['undo'], 'data-max-length="5"'));
      await ready(page, expect);
      await select(page, 'light');
      await page.keyboard.press('Backspace');
      await expect(written(page)).toHaveValue('<p>Morning </p>');
      await page.getByRole('button', { name: 'undo' }).click();
      await expect(written(page)).toHaveValue('<p>Morning light</p>');
    },
    'runs the tool that its menu shows at another width': async ({ page, expect }) => {
      const tools = ['bold', 'italic', 'code', 'link', 'quote', 'codeblock', 'list', 'ordered'];
      await plain(page, `<div id="room">${editor('<p>Morning light</p>', tools)}</div>`);
      await ready(page, expect);
      const room = page.locator('#room');
      const resize = (width) => room.evaluate((room, to) => (room.style.inlineSize = to), width);
      const stowed = page.locator('[data-stowed]');
      const more = page.locator('[data-part="more"]');
      await resize('200px');
      await expect.poll(() => stowed.count()).toBeGreaterThan(2);
      const before = await stowed.count();
      await select(page, 'Morning');
      await more.getByRole('button').click();
      const row = more.locator('[role^="menuitem"]').last();
      await expect(row).toContainText('ordered');
      await resize('280px');
      await expect.poll(() => stowed.count()).toBeLessThan(before);
      await row.click();
      await expect(written(page)).toHaveValue(/^<ol>/);
      // With room for all of them there is no menu, and nothing of it stays open.
      await resize('200px');
      await expect.poll(() => stowed.count()).toBe(before);
      await more.getByRole('button').click();
      await expect(more.locator('[popover]')).toBeVisible();
      await resize('700px');
      await expect(stowed).toHaveCount(0);
      await expect(more.locator('[popover]:popover-open')).toHaveCount(0);
    },
    'forgets the address it asks for when the form starts again': async ({ page, expect }) => {
      await plain(page, `<form>${editor('<p>Light</p>', ['link'])}</form>`);
      await ready(page, expect);
      await select(page, 'Light');
      await page.keyboard.type('A much longer text than before');
      await select(page, 'than before');
      await page.getByRole('button', { name: 'link', exact: true }).click();
      await expect(page.locator('[data-part="link-form"]')).toBeVisible();
      await page.evaluate(() => document.querySelector('form').reset());
      await expect(page.locator('[data-part="link-form"]')).toHaveCount(0);
      await expect(written(page)).toHaveValue('<p>Light</p>');
    },
  },
  composer: {
    'finds a name in a Turkish browser': async ({ page, expect }) => {
      const context = await page.context().browser().newContext({ locale: 'tr-TR' });
      const turkish = await context.newPage();
      try {
        await plain(
          turkish,
          '<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>' +
            '<datalist data-mention="@"><option value="Ankara"></option>' +
            '<option value="&#304;stanbul"></option><option value="Isparta"></option></datalist></form>',
          { origin: new URL(page.url()).origin },
        );
        for (const [typed, found] of [
          ['@istan', 'İstanbul'],
          ['@ıspar', 'Isparta'],
          ['@ispar', 'Isparta'],
        ]) {
          await turkish.getByRole('textbox').fill(typed);
          await expect(turkish.getByRole('option'), typed).toHaveText([found]);
        }
      } finally {
        await context.close();
      }
    },
    'keeps the text of Excel and the file it has': async ({ page, expect }) => {
      await plain(
        page,
        '<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>' +
          '<span data-part="character-count"></span>' +
          '<input type="file" data-attachments accept="image/*" name="file"></form>',
      );
      const text = page.getByRole('textbox');
      const files = () =>
        page
          .locator('[type="file"]')
          .evaluate(({ files }) => Array.from(files, ({ name }) => name));
      await expect(page.locator('[data-part="character-count"]')).toHaveText('0');
      const cells = { 'text/plain': 'a\tb', 'text/html': '<table><td>a<td>b</table>' };
      assert.equal(await paste(text, cells, ['cells.png']), false);
      assert.deepEqual(await files(), []);
      assert.equal(await paste(text, {}, ['shot.png']), true);
      assert.deepEqual(await files(), ['shot.png']);
      // Without multiple a new one takes its place, and the same one again changes nothing.
      await paste(text, {}, ['shot.png']);
      assert.deepEqual(await files(), ['shot.png']);
      await paste(text, {}, ['other.png']);
      assert.deepEqual(await files(), ['other.png']);
    },
  },
  table: {
    'opens a row inside a shadow root': async ({ page, expect }) => {
      await plain(page, '<div id="host"></div>');
      await page.evaluate(async () => {
        const { enhance, whenReady } = await import('/forma/src/index.js');
        const root = document.querySelector('#host').attachShadow({ mode: 'open' });
        root.innerHTML =
          '<div data-fui="table-frame"><table data-fui="table"><tbody><tr><th scope="row">' +
          '<button data-part="expand" type="button" aria-expanded="false" aria-controls="more">More</button>' +
          'Guide</th></tr><tr data-part="detail" id="more" hidden><td>Words</td></tr></tbody></table></div>';
        enhance(root);
        await whenReady();
      });
      await page.getByRole('button', { name: 'More' }).click();
      await expect(page.getByText('Words')).toBeVisible();
    },
  },
};

/** They are about the behaviors on the page, which are the same in React. */
export default Object.fromEntries(
  Object.entries(checks).map(([id, all]) => [
    id,
    only('HTML', async (tools) => {
      const failed = [];
      for (const [name, run] of Object.entries(all))
        await run(tools).catch((error) => failed.push(name + ': ' + error.message));
      if (failed.length) throw new Error(failed.join('\n\n'));
    }),
  ]),
);
