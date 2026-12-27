import { inChromium } from '../engine.mjs';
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
      button: type === 'mouseMoved' && !buttons ? 'none' : 'left',
      clickCount: type === 'mouseMoved' ? 0 : 1,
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

/** With motion, which the pages of these checks do without. The next check has none again. */
const withMotion = (run) => async (tools) => {
  await tools.page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await run(tools);
  } finally {
    await tools.page.emulateMedia({ reducedMotion: 'reduce' });
  }
};
/** What is in the air goes back with Escape, and nothing slides because of a key. */
async function checkEscape(page, expect, held) {
  const target = page.locator(held);
  const [x, y] = await middleOf(target);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 260, y + 30, { steps: 8 });
  await expect(target).toHaveAttribute('data-dragging');
  await page.evaluate(() => {
    window.slid = 0;
    const { animate } = Element.prototype;
    Element.prototype.animate = function (...given) {
      if (given[1]?.duration) window.slid++;
      return animate.apply(this, given);
    };
  });
  await page.keyboard.down('Escape');
  await expect(target).not.toHaveAttribute('data-dragging');
  const slid = await page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
    return window.slid;
  });
  expect(slid).toBe(0);
  await page.keyboard.up('Escape');
  await page.mouse.up();
}

const slides = (count) =>
  '<div style="inline-size: 500px"><section data-fui="carousel" aria-label="Pictures"><div data-part="controls">' +
  '<span data-part="position" role="status"></span></div><div data-part="track" tabindex="0" role="group" aria-label="Slides">' +
  Array.from(
    { length: count },
    (_, at) => `<div role="group" aria-label="${at}" style="block-size: 200px">${at}</div>`,
  ).join('') +
  '</div></section></div>';
/** The slides, with a mouse over them that can lose its button. */
async function slidesOf(page, expect) {
  const track = page.locator('[data-part="track"]');
  const send = await mouseOf(page);
  let [x, y] = await middleOf(track);
  await page.mouse.move(x, y);
  await expect(track).toHaveAttribute('data-draggable', '');
  return {
    track,
    position: page.locator('[data-part="position"]'),
    down: () => send('mousePressed', [x, y], 1),
    up: () => send('mouseReleased', [x, y], 0),
    async move(by, buttons = 1) {
      for (let step = 0; step < 5; step += 1) await send('mouseMoved', [(x += by / 5), y], buttons);
    },
  };
}
/** A bar for chosen things, with a button that asks first. */
const askingBar =
  '<div data-fui="action-bar" role="group" aria-label="Chosen" data-part="selection">' +
  '<p data-part="message"><span data-part="count">0</span> selected</p><div data-part="actions">' +
  '<button type="button" data-fui="button" data-dialog-open="sure">Delete</button></div></div>';
const question =
  '<dialog data-fui="dialog" id="sure" aria-label="Delete them?"><form method="dialog">' +
  '<button data-fui="button" value="yes">Yes</button></form></dialog>';
/** Press the button and Yes with the keys. What is chosen leaves the page before the dialog closes, or after. */
async function answerYes(page, button, chosen, type = 'submit') {
  await page.evaluate(
    ([chosen, type]) => {
      document.querySelector('dialog#sure').addEventListener(type, () => {
        for (const one of document.querySelectorAll(chosen)) one.remove();
      });
    },
    [chosen, type],
  );
  await page.getByRole('button', { name: button }).press('Enter');
  const yes = page.getByRole('button', { name: 'Yes' });
  await yes.focus();
  await yes.press('Enter');
}
const chosenTable = (count = 3) =>
  '<section data-fui="table-frame"><div data-part="toolbar"><input type="search" data-fui="input" aria-label="Search"></div>' +
  '<div data-fui="table-scroll"><table data-fui="table" data-selectable aria-label="Orders">' +
  '<thead><tr><th><input type="checkbox" data-fui="checkbox" aria-label="All"></th><th>Name</th></tr></thead><tbody>' +
  Array.from(
    { length: count },
    (_, at) =>
      `<tr><td><input type="checkbox" data-fui="checkbox" name="order" value="${at}" aria-label="Order ${at}"></td><td>Order ${at}</td></tr>`,
  ).join('') +
  `</tbody></table></div>${askingBar}</section>${question}`;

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
    'shows what a key asks for at once': withMotion(async ({ page, expect }) => {
      await plain(page, gallery());
      const { links, dialog, count } = partsOf(page);
      await links.first().click();
      await expect(dialog.locator('[data-part="slide"][data-loaded]')).toHaveCount(2);
      await expect(dialog).not.toHaveAttribute('data-moving');
      await dialog.evaluate((dialog) => {
        window.moves = 0;
        new MutationObserver(() => {
          if (dialog.hasAttribute('data-moving')) window.moves++;
        }).observe(dialog, { attributeFilter: ['data-moving'] });
      });
      const moves = () =>
        page.evaluate(async () => {
          for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
          return window.moves;
        });
      const next = dialog.getByRole('button', { name: 'Next' });
      await next.focus();
      await next.press('Enter');
      await expect(count).toHaveText('2 of 6');
      expect(await moves(), 'Enter on the button').toBe(0);
      for (const key of ['+', '+']) await page.keyboard.press(key);
      const left = async () => (await pictureOf(page).boundingBox()).x;
      const before = await left();
      await page.keyboard.press('ArrowRight');
      expect(await left()).toBeLessThan(before - 20);
      expect(await moves(), 'an arrow on a picture that is larger').toBe(0);
      await page.keyboard.press('0');
      await next.click();
      await expect(count).toHaveText('3 of 6');
      expect(await moves(), 'a mouse').toBeGreaterThan(0);
    }),
    'an arrow while it zooms out leaves it in the middle': withMotion(async ({ page, expect }) => {
      await plain(page, gallery());
      const { links, dialog } = partsOf(page);
      await links.first().click();
      await expect(dialog.locator('[data-part="slide"][data-loaded]')).toHaveCount(2);
      await expect(dialog).not.toHaveAttribute('data-moving');
      const frame = pictureOf(page);
      const at = () =>
        frame.evaluate((frame) => {
          const { a, e, f } = new DOMMatrix(getComputedStyle(frame).transform);
          return [a, e, f].map((part) => Math.round(part * 100) / 100 + 0);
        });
      const zoom = dialog.locator('[data-part="zoom"]');
      await zoom.click();
      await expect.poll(async () => (await at())[0]).toBeGreaterThan(1.5);
      await expect(dialog).not.toHaveAttribute('data-moving');
      // The key comes when the picture has only begun to get smaller, wherever the machine is.
      await dialog.evaluate((dialog) => {
        const press = () =>
          dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        const later = () => requestAnimationFrame(() => requestAnimationFrame(press));
        dialog.querySelector('[data-part="zoom"]').addEventListener('click', later, { once: true });
      });
      await zoom.click();
      await expect.poll(at).toEqual([1, 0, 0]);
    }),
    'keeps its shape on the way out when its size comes then': withMotion(
      async ({ page, expect }) => {
        const asked = Promise.withResolvers();
        await page.route('**/late.svg', async (route) => {
          await asked.promise;
          await route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="1400"></svg>',
          });
        });
        await plain(
          page,
          `<div data-fui="gallery" data-viewer><ul data-part="items"><li data-part="item"><a data-part="picture"
          href="/late.svg"><img src="${art('dawn')}" alt="Dawn"></a></li></ul></div>`,
        );
        const { links, dialog } = partsOf(page);
        await links.first().click();
        await expect(dialog).toHaveAttribute('data-shown', '');
        await expect(dialog).not.toHaveAttribute('data-moving');
        await page.exposeFunction('answer', asked.resolve);
        await dialog.evaluate((dialog) => {
          const frame = dialog.querySelector('[data-part="frame"]');
          window.widths = new Set([frame.style.width]);
          new MutationObserver(() => dialog.open && window.widths.add(frame.style.width)).observe(
            frame,
            { attributeFilter: ['style'] },
          );
          // The answer comes as soon as it leaves.
          new MutationObserver(() => window.answer()).observe(dialog, {
            attributeFilter: ['data-shown'],
          });
        });
        await dialog.getByRole('button', { name: 'Close' }).click();
        await expect(dialog).toBeHidden();
        expect(await page.evaluate(() => [...window.widths])).toHaveLength(1);
        await page.unroute('**/late.svg');
      },
    ),
    'puts a picture down at once with Escape': withMotion(async ({ page, expect }) => {
      await plain(page, gallery('data-sortable'));
      await checkEscape(page, expect, '[data-value="sunset"]');
    }),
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
    'counts only the pictures that the page still has': async ({ page, expect }) => {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion });
        await plain(page, gallery());
        const { root, links, heard } = partsOf(page);
        await links.nth(1).click();
        await expect(heard).toHaveText('2 of 6, dawn');
        await root.evaluate((root) => root.querySelector('[data-value="dawn"]').remove());
        await expect(heard).toHaveText('2 of 5, dawn');
        await page.keyboard.press('ArrowRight');
        await expect(heard).toHaveText('2 of 5, violet');
        // It is not there to go back to, once the next one stands still.
        await expect(page.locator('dialog [data-part="slide"]')).toHaveCount(3);
        await page.keyboard.press('ArrowLeft');
        await expect(heard).toHaveText('1 of 5, sunset');
        await page.keyboard.press('Escape');
        await expect(links.first()).toBeFocused();
      }
    },
    'starts with the first picture when the page opens its own dialog': async ({
      page,
      expect,
    }) => {
      const own =
        '<dialog data-part="viewer" id="own"><div data-part="actions"><button type="button" data-fui="button">Like</button></div></dialog></div>';
      const opener = '<button type="button" data-dialog-open="own">Look</button>';
      await plain(page, gallery().replace(/<\/div>$/, own) + opener);
      const { root, links, dialog, heard } = partsOf(page);
      await page.getByRole('button', { name: 'Look' }).click();
      await expect(heard).toHaveText('1 of 6, sunset');
      await expect(dialog.getByRole('button', { name: 'Like' })).toBeVisible();
      await page.keyboard.press('ArrowRight');
      await expect(heard).toHaveText('2 of 6, dawn');
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(links.nth(1)).toBeFocused();
      // Without a picture there is nothing to open.
      await plain(
        page,
        gallery()
          .replace(/<li.*<\/li>/, '')
          .replace(/<\/div>$/, own) + opener,
      );
      await expect(root).toBeAttached();
      await page.getByRole('button', { name: 'Look' }).click();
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
      if (!inChromium) return;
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
    'keeps the focus when the chosen pictures go': async ({ page, expect }) => {
      const choose = (name) =>
        `<label data-part="select"><input type="checkbox" data-fui="checkbox" name="pick" value="${name}" aria-label="${name}"></label></li>`;
      const list = names.map((name) => item(name).replace('</li>', choose(name))).join('');
      for (const asks of [true, false]) {
        await plain(
          page,
          `<div data-fui="gallery" data-columns="3"><ul data-part="items" role="list">${list}</ul>${askingBar}</div>${question}`,
        );
        await page.getByRole('checkbox', { name: 'dawn' }).check({ force: true });
        const chosen = '[data-part="item"]:has(:checked)';
        if (asks) await answerYes(page, 'Delete', chosen);
        else {
          await page.getByRole('button', { name: 'Delete' }).focus();
          await page.evaluate((chosen) => document.querySelector(chosen).remove(), chosen);
        }
        await expect(page.locator('[data-part="item"]')).toHaveCount(5);
        await expect(page.getByRole('checkbox', { name: 'sunset' })).toBeFocused();
      }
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
    'keeps the focus when a card goes after a question': async ({ page, expect }) => {
      const card = (name) =>
        `<article data-card="${name}" draggable="true"><strong data-part="title">${name}</strong>` +
        `<button type="button" data-fui="button" data-dialog-open="sure" aria-label="Delete ${name}">x</button></article>`;
      await plain(
        page,
        '<div role="region" aria-label="Board" data-fui="kanban"><div data-part="lanes"><section data-lane="draft"><header><h3>Draft</h3></header>' +
          `<div data-part="cards">${['one', 'two', 'three'].map(card).join('')}</div></section></div></div>` +
          question,
      );
      await answerYes(page, 'Delete two', '[data-card="two"]');
      await expect(page.getByRole('button', { name: 'Delete three' })).toBeFocused();
    },
    'puts a card down at once with Escape': withMotion(async ({ page, expect }) => {
      const lane = (name, cards) =>
        `<section data-lane="${name}"><header><h3>${name}</h3></header><div data-part="cards">${cards}</div></section>`;
      const card = (name) =>
        `<article data-card="${name}" draggable="true"><strong data-part="title">${name}</strong></article>`;
      await plain(
        page,
        '<div role="region" aria-label="Board" data-fui="kanban"><div data-part="lanes">' +
          lane('draft', card('guide') + card('map')) +
          lane('review', card('ferry')) +
          '</div></div>',
      );
      await checkEscape(page, expect, '[data-card="guide"]');
      await expect(page.locator('[data-lane="draft"] [data-card]')).toHaveCount(2);
    }),
    'keeps a card when its new lane goes before it is let go': async ({ page, expect }) => {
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
          lane('done', '') +
          '</div></div>',
      );
      const [x, y] = await middleOf(page.locator('[data-card]'));
      const done = page.locator('[data-lane="done"]');
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(...(await middleOf(done)), { steps: 6 });
      await expect(done).toHaveAttribute('data-drop-target');
      await done.evaluate((lane) => lane.remove());
      await page.mouse.up();
      await expect(page.locator('[data-dragging]')).toHaveCount(0);
      await expect(page.locator('[data-card]')).toHaveCount(1);
    },
    'puts a card back when the one after it has left': async ({ page, expect }) => {
      const faults = [];
      page.on('pageerror', (error) => faults.push(error.message));
      const lane = (name, cards) =>
        `<section data-lane="${name}"><header><h3>${name}</h3></header><div data-part="cards">${cards}</div></section>`;
      const card = (name) =>
        `<article data-card="${name}" draggable="true"><strong data-part="title">${name}</strong></article>`;
      await plain(
        page,
        '<div role="region" aria-label="Board" data-fui="kanban"><div data-part="lanes">' +
          lane('draft', card('guide') + card('map') + card('ferry')) +
          lane('review', '') +
          '</div></div>',
      );
      const board = await page.locator('[data-fui="kanban"]').boundingBox();
      const drag = async (name) => {
        const [x, y] = await middleOf(page.locator(`[data-card="${name}"]`));
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, board.y + board.height + 60, { steps: 6 });
        await expect(page.locator('[data-dragging]')).toHaveCount(1);
        await expect(page.locator('[data-drop-target]')).toHaveCount(0);
      };
      await drag('guide');
      await page.locator('[data-card="map"]').evaluate((card) => card.remove());
      await page.mouse.up();
      await expect(page.locator('[data-dragging], [data-part="slot"]')).toHaveCount(0);
      await expect(page.locator('[data-lane="draft"] [data-card]')).toHaveText(['guide', 'ferry']);
      // The page can move a card without an end, and Escape leaves that alone.
      await page.addStyleTag({
        content:
          '@keyframes pulse { to { opacity: 0.5 } } [data-card] { animation: pulse 1s infinite }',
      });
      await drag('ferry');
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await expect(page.locator('[data-dragging], [data-part="slot"]')).toHaveCount(0);
      expect(faults).toEqual([]);
    },
    'lets go of a card when the button went up elsewhere': async ({ page, expect }) => {
      if (!inChromium) return;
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
  carousel: {
    'lets go when the button went up elsewhere': async ({ page, expect }) => {
      // Only Chromium lets a check say what a mouse or a finger does without a button of its own.
      if (!inChromium) return;
      await plain(page, slides(4));
      const { track, position, down, move } = await slidesOf(page, expect);
      await down();
      await move(-200);
      await expect(track).toHaveAttribute('data-dragging', '');
      await move(-20, 0);
      await expect(track).not.toHaveAttribute('data-free');
      await expect(position).toHaveText('1 / 4');
      const left = await track.evaluate((track) => track.scrollLeft);
      await move(100, 0);
      expect(await track.evaluate((track) => track.scrollLeft)).toBe(left);
    },
    'a press takes over from a throw': withMotion(async ({ page, expect }) => {
      const step = (to) => `<button type="button" data-step="${to}" aria-label="${to}"></button>`;
      await plain(
        page,
        slides(7).replace('<span data-part="position"', step('previous') + step('next') + '$&'),
      );
      const track = page.locator('[data-part="track"]');
      const position = page.locator('[data-part="position"]');
      await track.evaluate((track) =>
        track.scrollTo({ left: track.clientWidth * 3, behavior: 'instant' }),
      );
      await expect(position).toHaveText('4 / 7');
      const [x, y] = await middleOf(track);
      await page.mouse.move(x, y);
      await expect(track).toHaveAttribute('data-draggable', '');
      // The press comes when the slides have only begun to go on by themselves, wherever they are.
      await page.evaluate(() => {
        const press = () => {
          document.querySelector('[data-step="previous"]').click();
          window.wanted = document.querySelector('[data-part="position"]').textContent;
        };
        const later = () => requestAnimationFrame(() => requestAnimationFrame(press));
        document.addEventListener('pointerup', later, { once: true });
      });
      await page.mouse.down();
      await page.mouse.move(x - 200, y, { steps: 5 });
      await page.mouse.up();
      // They stand still for a while.
      await track.evaluate(async (track) => {
        let since = performance.now();
        for (let left; performance.now() - since < 400;) {
          if (left !== track.scrollLeft) since = performance.now();
          left = track.scrollLeft;
          await new Promise(requestAnimationFrame);
        }
      });
      await expect(track).not.toHaveAttribute('data-free');
      await expect(position).toHaveText(await page.evaluate(() => window.wanted));
    }),
    'comes back from past the end without a swing': withMotion(async ({ page, expect }) => {
      await plain(
        page,
        slides(5).replace(
          '<span data-part="position"',
          '<button type="button" data-step="next" aria-label="Next"></button>$&',
        ),
      );
      const track = page.locator('[data-part="track"]');
      const [x, y] = await middleOf(track);
      // Pulls the first slide away from its edge, and says where it goes after that.
      const pull = async (then) => {
        await page.mouse.move(x, y);
        await expect(track).toHaveAttribute('data-draggable', '');
        await page.mouse.down();
        await page.mouse.move(x + 220, y, { steps: 6 });
        // It rests in the hand, so nothing is thrown.
        await page.waitForTimeout(150);
        await track.evaluate((track, then) => {
          const off = (slide) =>
            slide.getBoundingClientRect().left - track.getBoundingClientRect().left;
          window.way = new Promise((resolve) => {
            const watch = async () => {
              if (then) requestAnimationFrame(() => document.querySelector(then).click());
              const seen = [];
              let since = performance.now();
              for (let last; performance.now() - since < 400;) {
                await new Promise(requestAnimationFrame);
                const now = off(track.children[0]);
                if (now !== last) since = performance.now();
                seen.push((last = now));
              }
              resolve({ least: Math.min(...seen), rest: off(track.children[then ? 1 : 0]) });
            };
            document.addEventListener('pointerup', watch, { once: true });
          });
        }, then);
        await page.mouse.up();
        return page.evaluate(() => window.way);
      };
      const back = await pull();
      expect(back.least, 'not past its place').toBeGreaterThan(-4);
      expect(Math.abs(back.rest)).toBeLessThanOrEqual(1);
      const next = await pull('[data-step="next"]');
      expect(Math.abs(next.rest), 'in its place after a press on the way').toBeLessThanOrEqual(1);
      await expect(page.locator('[data-part="position"]')).toHaveText('2 / 5');
    }),
    'counts what fits after a press on the slide that is there': async ({ page, expect }) => {
      const dots = Array.from(
        { length: 6 },
        (_, at) => `<button type="button" data-slide-to="${at}" aria-label="${at + 1}"></button>`,
      );
      await plain(
        page,
        slides(6)
          .replace('data-fui="carousel"', '$& data-per-view style="--fui-carousel-per-view: 3"')
          .replace(
            '</section>',
            `<div data-part="markers" data-kind="dots">${dots.join('')}</div>$&`,
          ),
      );
      const position = page.locator('[data-part="position"]');
      const shown = page.locator('[data-slide-to]:not([hidden])');
      await expect(position).toHaveText('1–3 / 6');
      await expect(shown).toHaveCount(4);
      await shown.first().click();
      await page.locator('[data-fui="carousel"]').evaluate((root) => {
        root.parentElement.style.inlineSize = '10rem';
      });
      await expect(position).toHaveText('1 / 6');
      await expect(shown).toHaveCount(6);
      // The styles of the page ask for another number, and the carousel is as wide as before.
      await page.locator('[data-fui="carousel"]').evaluate((root) => {
        root.parentElement.style.inlineSize = '';
        root.style.setProperty('--fui-carousel-per-view', '2');
      });
      await expect(position).toHaveText('1–2 / 6');
      await page.locator('[data-fui="carousel"]').evaluate((root) => {
        const page = document.createElement('style');
        page.textContent = '[data-fui="carousel"] { --fui-carousel-per-view: 1 !important }';
        root.before(page);
      });
      await expect(position).toHaveText('1 / 6');
      await expect(shown).toHaveCount(6);
    },
    'has nowhere to go without slides': async ({ page, expect }) => {
      await plain(
        page,
        slides(0).replace(
          '<span data-part="position"',
          '<button type="button" data-step="next" aria-label="Next"></button>$&',
        ),
      );
      await expect(page.getByRole('button', { name: 'Next' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    },
    'comes to rest when the page takes slides away during a drag': async ({ page, expect }) => {
      // Only Chromium lets a check say what a mouse or a finger does without a button of its own.
      if (!inChromium) return;
      for (const left of [2, 0]) {
        await plain(page, slides(8));
        const { track, position, down, move, up } = await slidesOf(page, expect);
        await track.evaluate((track) =>
          track.scrollTo({ left: track.scrollWidth, behavior: 'instant' }),
        );
        await expect(position).toHaveText('8 / 8');
        await down();
        await move(150);
        await expect(track).toHaveAttribute('data-dragging', '');
        await track.evaluate((track, left) => {
          while (track.children.length > left) track.lastElementChild.remove();
        }, left);
        await move(20);
        await up();
        await expect(track).not.toHaveAttribute('data-free');
        await expect(position).toHaveText(left ? '2 / 2' : '');
        await expect(track.locator('[style*="translate"]')).toHaveCount(0);
      }
    },
  },
  'filter-bar': {
    'counts the filters that the Back button brings back': async ({ page, expect }) => {
      await plain(
        page,
        '<form data-fui="filter-bar" action="/"><input type="search" name="q" aria-label="Title" data-fui="input">' +
          '<label><input type="checkbox" name="cover" value="yes" data-fui="checkbox"> Cover</label>' +
          '<button type="submit" data-fui="button">Apply</button>' +
          '<button type="button" data-part="clear" data-fui="button" hidden>Clear <span data-part="count">0</span></button></form>',
      );
      const clear = page.locator('[data-part="clear"]');
      await page.getByRole('searchbox').fill('sand');
      await page.getByRole('checkbox').check();
      await expect(clear).toHaveText('Clear 2');
      await page.goto(new URL('/examples/html/art/dawn.webp', page.url()).href);
      await page.goBack();
      await expect(page.getByRole('searchbox')).toHaveValue('sand');
      await expect(clear).toBeVisible();
      await expect(clear).toHaveText('Clear 2');
    },
  },
  heatmap: {
    'keeps the focus on its day when the page draws them again': async ({ page, expect }) => {
      const weeks = ['2025-09-29', '2025-10-06', '2025-10-13'];
      const week = (day) => `<th scope="col"><time datetime="${day}">${day}</time></th>`;
      const row = (name) =>
        `<tr><th scope="row">${name}</th>${weeks.map(() => '<td data-level="1">3</td>').join('')}</tr>`;
      await plain(
        page,
        '<div data-fui="heatmap" data-measure="Stories"><div data-part="scroll"><table aria-label="Stories">' +
          `<thead><tr data-part="weeks"><td></td>${weeks.map(week).join('')}</tr></thead>` +
          `<tbody>${['Mon', 'Tue', 'Wed'].map(row).join('')}</tbody></table></div></div><button>Next</button>`,
      );
      const day = page.getByRole('gridcell', { name: 'Tuesday, October 7, 2025' });
      const redraw = () =>
        page.evaluate(() => {
          const body = document.querySelector('tbody');
          const html = body.innerHTML.replace(/ (?:tabindex|aria-label|data-active)="[^"]*"/g, '');
          body.innerHTML = html;
        });
      await page.locator('td[tabindex="0"]').focus();
      for (const key of ['ArrowLeft', 'ArrowUp']) await page.keyboard.press(key);
      await expect(day).toBeFocused();
      await redraw();
      await expect(day).toBeFocused();
      await expect(page.locator('td[tabindex="0"]')).toHaveCount(1);
      // It does not take the focus back from somewhere else.
      const next = page.getByRole('button', { name: 'Next' });
      await next.focus();
      await redraw();
      await expect(next).toBeFocused();
    },
  },
  stat: {
    'can be pressed where its tick stands': async ({ page, expect }) => {
      await plain(
        page,
        '<form action="/away" style="inline-size: 300px"><dl data-fui="stat"><dt><button type="button" data-part="link" aria-pressed="false">Late</button></dt><dd data-part="value">7</dd></dl></form>',
      );
      const button = page.getByRole('button', { name: 'Late' });
      await button.evaluate((button) =>
        button.addEventListener('click', () => {
          button.ariaPressed = String(button.ariaPressed !== 'true');
        }),
      );
      const { x, y, width, height } = await page.locator('dt').boundingBox();
      for (const pressed of ['true', 'false']) {
        await page.mouse.click(x + width - 7, y + height / 2);
        await expect(button).toHaveAttribute('aria-pressed', pressed);
      }
    },
  },
  resizable: {
    'goes on for a finger while another one lets go': async ({ page, expect }) => {
      // Only Chromium lets a check say what a mouse or a finger does without a button of its own.
      if (!inChromium) return;
      const panel = (at) =>
        `<div data-part="panel" id="p${at}" style="--fui-panel-size: 33">${at}</div>`;
      const handle = (at) =>
        `<div data-part="handle" role="separator" aria-label="${at}" aria-controls="p${at}" aria-orientation="vertical"></div>`;
      const html = `<div data-fui="resizable">${panel(0) + handle(0) + panel(1) + handle(1) + panel(2)}</div>`;
      const cdp = await page.context().newCDPSession(page);
      for (const second of [0, 1]) {
        await plain(page, html);
        const root = page.locator('[data-fui="resizable"]');
        const handles = page.getByRole('separator');
        const size = async () => Number(await handles.first().getAttribute('aria-valuenow'));
        const before = await size();
        const [x, y] = await middleOf(handles.first());
        const touch = (type, ...touchPoints) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        await touch('touchStart', { x, y });
        await touch('touchMove', { x: x + 40, y });
        await expect.poll(size).toBeGreaterThan(before);
        const between = await size();
        // A mouse is the second pointer here, because only that one can be let go by itself.
        const [mouseX, mouseY] = await middleOf(handles.nth(second));
        await page.mouse.move(mouseX, mouseY + 5);
        await page.mouse.down();
        await page.mouse.up();
        await expect(root).toHaveAttribute('data-dragging', '');
        await touch('touchMove', { x: x + 120, y });
        await expect.poll(size).toBeGreaterThan(between);
        await touch('touchEnd');
        await expect(root).not.toHaveAttribute('data-dragging');
      }
    },
  },
  editor: {
    'inserts as much as there is room for': async ({ page, expect }) => {
      await plain(page, editor('<p>One two</p>', ['bold'], 'data-max-length="12"'));
      await ready(page, expect);
      await select(page, 'two');
      const insert = (detail) =>
        page.locator('[data-fui="editor"]').evaluate((root, detail) => {
          root.dispatchEvent(new CustomEvent('fui:editor-insert', { detail }));
        }, detail);
      await insert({ text: 'and a much longer text' });
      await expect(written(page)).toHaveValue('<p>One and a mu</p>');
      await insert({ html: '<b>more</b>' });
      await expect(written(page)).toHaveValue('<p>One and a mu</p>');
    },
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
    'the square of a small stop button is in its middle under a finger': async ({
      page,
      expect,
    }) => {
      const context = await page.context().browser().newContext({ hasTouch: true });
      const phone = await context.newPage();
      try {
        await plain(
          phone,
          `<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>
            <div data-part="actions"><button type="button" data-fui="button" data-part="stop"
              data-size="sm" data-icon-only aria-label="Stop"></button></div></form>`,
          { origin: new URL(page.url()).origin },
        );
        const stop = phone.getByRole('button', { name: 'Stop' });
        // Out of the flow it would lie in the corner.
        await expect(stop).toHaveCSS('position', 'static', { pseudo: 'before' });
        expect((await stop.boundingBox()).width).toBe(44);
      } finally {
        await context.close();
      }
    },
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
    'shows the bar again after the Back button': async ({ page, expect }) => {
      await plain(page, chosenTable());
      const boxes = page.locator('tbody [type="checkbox"]');
      const bar = page.locator('[data-part="selection"]');
      await boxes.nth(0).check();
      await boxes.nth(1).check();
      await expect(bar).toBeVisible();
      await page.goto(new URL('/examples/html/art/dawn.webp', page.url()).href);
      await page.goBack();
      await expect(boxes.nth(1)).toBeChecked();
      await expect(bar).toBeVisible();
      await expect(bar.locator('[data-part="count"]')).toHaveText('2');
    },
    'counts only its own rows when there is a table in one of them': async ({ page, expect }) => {
      const inner = (frame) => {
        const table =
          '<table data-fui="table" data-selectable aria-label="Parts"><thead><tr><th><input type="checkbox" data-fui="checkbox" aria-label="All parts"></th><th>Part</th></tr></thead>' +
          '<tbody><tr><td><input type="checkbox" data-fui="checkbox" aria-label="Lens"></td><td>Lens</td></tr></tbody></table>';
        const bar =
          '<div data-part="selection"><span data-part="count">0</span> parts <button type="button" data-select="none">No parts</button></div>';
        return frame ? `<section data-fui="table-frame">${bar}${table}</section>` : table;
      };
      for (const framed of [false, true]) {
        await plain(
          page,
          chosenTable().replace(
            '</tbody>',
            `<tr data-part="detail"><td colspan="2">${inner(framed)}</td></tr></tbody>`,
          ),
        );
        const count = page.locator('[data-fui="action-bar"] [data-part="count"]');
        await page.getByRole('checkbox', { name: 'Order 0' }).check();
        await page.getByRole('checkbox', { name: 'Order 1' }).check();
        await expect(count).toHaveText('2');
        await page.getByRole('checkbox', { name: 'All parts' }).check();
        await expect(page.getByRole('checkbox', { name: 'Lens' })).toBeChecked();
        await expect(count).toHaveText('2');
        await page.getByRole('checkbox', { name: 'Order 1' }).uncheck();
        await expect(count).toHaveText('1');
        if (framed) {
          await expect(page.locator('td [data-part="count"]')).toHaveText('1');
          await page.getByRole('button', { name: 'No parts' }).click();
          await expect(page.getByRole('checkbox', { name: 'Lens' })).not.toBeChecked();
          await expect(page.getByRole('checkbox', { name: 'Order 0' })).toBeChecked();
        }
        await page.getByRole('checkbox', { name: 'Order 0' }).uncheck();
        await expect(page.locator('[data-fui="action-bar"]')).toHaveAttribute('data-empty', '');
      }
    },
    'keeps the focus when the chosen rows go after a question': async ({ page, expect }) => {
      for (const [type, reducedMotion, bar] of [
        ['submit', 'no-preference'],
        ['close', 'no-preference'],
        ['submit', 'reduce'],
        ['submit', 'no-preference', 'plain'],
      ]) {
        await page.emulateMedia({ reducedMotion });
        const html = chosenTable();
        await plain(page, bar ? html.replace('data-fui="action-bar"', '') : html);
        await page.locator('tbody [type="checkbox"]').first().check();
        await answerYes(page, 'Delete', 'tbody tr:has(:checked)', type);
        await expect(page.locator('tbody tr')).toHaveCount(2);
        await expect(page.getByRole('checkbox', { name: 'All' })).toBeFocused();
      }
    },
    'draws no tick for thousands of boxes at once': async ({ page, expect }) => {
      await plain(page, chosenTable(600));
      const press = (name) =>
        page.getByRole('checkbox', { name, exact: true }).evaluate((box) => {
          box.click();
          box.getBoundingClientRect();
          return document.getAnimations().length;
        });
      expect(await press('All')).toBeLessThan(50);
      await expect(page.locator('tbody :checked')).toHaveCount(600);
      await expect(page.locator('[data-instant]')).toHaveCount(0);
      // A box that somebody presses draws its tick as always.
      expect(await press('Order 5')).toBeGreaterThan(0);
    },
    'sorts a long table at once': async ({ page, expect }) => {
      const count = 300;
      const rows = Array.from(
        { length: count },
        (_, at) =>
          `<tr><td><input type="checkbox" data-fui="checkbox" value="${at}" ${at ? '' : 'checked'}></td><td>${(at * 7) % count}</td></tr>`,
      );
      await plain(
        page,
        `<table data-fui="table" data-sortable data-selectable><thead><tr><th></th>
          <th><button type="button">Number</button></th></tr></thead><tbody>${rows.join('')}</tbody></table>`,
      );
      const { sorted, isKept, changes, canMove } = await page.evaluate(async () => {
        const body = document.querySelector('tbody');
        let changes = 0;
        new MutationObserver((all) => (changes += all.length)).observe(body, { childList: true });
        document.querySelector('thead button').click();
        await new Promise(requestAnimationFrame);
        return {
          sorted: Array.from(body.rows, (row) => Number(row.cells[1].textContent)),
          isKept: body.querySelector(':checked').value === '0',
          changes,
          canMove: 'moveBefore' in body,
        };
      });
      expect(sorted).toEqual(rows.map((_, at) => at));
      expect(isKept).toBe(true);
      // Safari looks at all rows for each one that leaves, so there they leave together.
      if (!canMove) expect(changes).toBeLessThanOrEqual(count + 1);
    },
    'does not go through all rows for one of them': async ({ page, expect }) => {
      await plain(page, chosenTable(0));
      // Eight times the rows take eight times as long, and not sixty times.
      const time = (count) =>
        page.evaluate(async (count) => {
          const body = document.querySelector('tbody');
          const cells = (at) =>
            `<tr><td><input type="checkbox" data-fui="checkbox" value="${at}"></td><td>${at}</td></tr>`;
          body.innerHTML = Array.from({ length: count }, (_, at) => cells(at)).join('');
          const boxes = [...body.querySelectorAll('input')];
          const measure = (run) => {
            document.body.getBoundingClientRect();
            const start = performance.now();
            run();
            return performance.now() - start;
          };
          const check = (on) => () => boxes.forEach((box) => (box.checked = on));
          const move = () => [...body.rows].reverse().forEach((row) => body.append(row));
          check(true)();
          document.body.getBoundingClientRect();
          const steps = [check(false), check(true), check(false)];
          // Safari itself goes through all rows for each one that moves, whatever the styles say.
          if ('moveBefore' in body) steps.push(move);
          const runs = steps.map(measure);
          return Math.max(...runs) / count;
        }, count);
      await time(500);
      const [few, many] = [await time(1000), await time(8000)];
      expect(many / few, `${few} and ${many} ms for a row`).toBeLessThan(4);
    },
    'draws the last row, chosen rows and open rows as before': async ({ page, expect }) => {
      const row = (name, attributes = '', box = '') =>
        `<tr ${attributes}><td><input type="checkbox" data-fui="checkbox" aria-label="${name}" ${box}></td><td>${name}</td></tr>`;
      const open = (is) =>
        `<tr><td><button data-part="expand" aria-expanded="${is}" aria-controls="d${is}">More</button></td><td>A</td></tr>` +
        `<tr data-part="detail" id="d${is}" ${is ? '' : 'hidden'}><td colspan="2">Words</td></tr>`;
      await plain(
        page,
        '<table data-fui="table" data-selectable><tbody>' +
          row('a', '', 'checked') +
          row('b', '', 'checked') +
          row('c') +
          row('d', 'aria-selected="true"') +
          row('e', '', 'checked') +
          row('f', 'data-selected') +
          row('g') +
          row('h', 'hidden') +
          `</tbody></table><table data-fui="table"><tbody>${open(true)}${open(false)}</tbody></table>`,
      );
      const look = () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('tr:not([hidden])'), (row) => {
            const style = getComputedStyle(row);
            // The first cell draws the fill of the whole row.
            const first = getComputedStyle(row.firstElementChild);
            return (
              (first.getPropertyValue('--_join') ? 'joined ' : '') +
              (style.getPropertyValue('--_row-width') === '0px' ? 'last ' : '') +
              (style.getPropertyValue('--_row-line') === 'transparent' ? 'open' : '')
            ).trim();
          }),
        );
      const second = ['open', '', 'last'];
      await expect
        .poll(look)
        .toEqual(['joined', '', '', 'joined', 'joined', '', 'last', ...second]);
      await page.getByRole('checkbox', { name: 'c' }).check();
      await page
        .locator('[data-fui="table"] tr[hidden]')
        .first()
        .evaluate((row) => {
          row.hidden = false;
        });
      await expect
        .poll(look)
        .toEqual(['joined', 'joined', 'joined', 'joined', 'joined', '', '', 'last', ...second]);
      await page.getByRole('button', { name: 'More' }).first().click();
      await expect.poll(async () => (await look()).slice(-2)).toEqual(['', 'last']);
    },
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
export const fixture = true;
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
