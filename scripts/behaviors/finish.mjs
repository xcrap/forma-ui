import { readFile, readdir } from 'node:fs/promises';
import { openComponent, selectLanguage, showExample } from '../catalog-browser.mjs';
import { engine, inChromium } from '../engine.mjs';
import { patience } from '../patience.mjs';

/*
  What a person notices when a component is well made, for the richer components.
  The keys and arguments are explained in system.mjs.
*/

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  return example(slug);
}

const middle = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
};

/** The hint that names an icon button, and never the one of the browser. */
async function checkTip({ page, expect }, root, button, words) {
  await expect(root.locator('[title]')).toHaveCount(0);
  await button.hover();
  // It lives at the end of the page, which is a frame of its own for the HTML examples.
  const tip = root.locator('xpath=ancestor::body').locator('[data-part="tip"]:popover-open');
  await expect(tip).toContainText(words);
  await expect(tip).toHaveAttribute('aria-hidden', 'true');
  await page.mouse.move(2, 2);
  await expect(tip).toHaveCount(0);
}

/**
 * What scrolls fades only at the side where there is more. The React examples use the built and
 * minified styles and the HTML examples the files as written, and the two have differed.
 */
async function checkFades({ expect }, scroller) {
  const fades = (part) =>
    scroller.evaluate(async (element, part) => {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight } = element;
      element.scrollTo({
        left: (scrollWidth - clientWidth) * part,
        top: (scrollHeight - clientHeight) * part,
        behavior: 'instant',
      });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const style = getComputedStyle(element);
      return ['--_fade-start', '--_fade-end'].map((name) =>
        Math.round(parseFloat(style.getPropertyValue(name))),
      );
    }, part);
  await expect.poll(() => fades(0), 'at the start').toEqual([0, 28]);
  await expect.poll(() => fades(0.5), 'in the middle').toEqual([28, 28]);
  await expect.poll(() => fades(1), 'at the end').toEqual([28, 0]);
}

/** Scrolled to its end, a row that then has room for all of it does not stay faded in any browser. */
export async function checkWhole({ expect }, row, whole = true) {
  await expect
    .poll(() => row.evaluate((element) => getComputedStyle(element).animationName === 'none'))
    .toBe(whole);
}

/** A panel asked for at the side has no room there: it opens below or above, never over its trigger. */
async function checkNoRoomBeside({ page, mode, expect }, root, trigger, panel, open, close) {
  // The frame of an HTML example is only as tall as the closed example.
  if (mode === 'HTML')
    await page
      .locator('[data-doc-example="overview"] iframe')
      .evaluate((frame) => (frame.style.minHeight = '30rem'));
  for (const position of ['left', 'right']) {
    await root.evaluate((element, position) => {
      element.dataset.position = position;
      element.style.cssText = 'position: fixed; inset-block-start: 8rem; inset-inline-start: 40%';
      // Too wide for either side of a trigger near the middle.
      element.querySelector('[data-part="surface"]').style.cssText +=
        'inline-size: 70vw; max-inline-size: none';
    }, position);
    await open();
    await expect(panel).toBeVisible();
    const box = (part) => part.evaluate((element) => element.getBoundingClientRect().toJSON());
    const [from, to] = [await box(trigger), await box(panel)];
    const beside = to.right <= from.left || to.left >= from.right;
    const apart = to.bottom <= from.top || to.top >= from.bottom;
    expect({ beside, apart }, position).toEqual({ beside: false, apart: true });
    await close();
    await expect(panel).toBeHidden();
  }
}

/** The page scrolls when the pointer rests on an example that has nothing to scroll itself. */
async function checkWheel({ page, expect }, root) {
  const [x, y] = await middle(root);
  await page.mouse.move(x, y);
  const before = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 240);
  await expect
    .poll(() => page.evaluate(() => scrollY), 'the wheel scrolls the page')
    .toBeGreaterThan(before + 100);
}

/**
 * Every component, with its variants, measures the same on a page that resets `box-sizing` and on
 * one that does not. The previews have such a reset, so no other check would notice.
 */
async function checkWithoutReset({ page, expect }) {
  const folder = new URL('../../catalog/', import.meta.url);
  const examples = [];
  const variants = await readdir(new URL('variants/', folder));
  // The scripts of the examples only show how an app would answer. A clock that runs has its hand
  // somewhere else the second time.
  const read = async (file) =>
    (await readFile(file, 'utf8'))
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/\sdata-running(?=[\s>])/g, '');
  for (const file of await readdir(new URL('snippets/', folder))) {
    if (!file.endsWith('.html')) continue;
    const id = file.slice(0, -5);
    examples.push([id, await read(new URL('snippets/' + file, folder))]);
    if (!variants.includes(id)) continue;
    const own = new URL('variants/' + id + '/', folder);
    for (const name of await readdir(own))
      if (name.endsWith('.html')) examples.push([id + '/' + name, await read(new URL(name, own))]);
  }
  const differences = await page.evaluate(async (examples) => {
    const settle = (ms) => new Promise((done) => setTimeout(done, ms));
    async function measure(reset) {
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; width: 600px; height: 800px';
      const loaded = new Promise((done) => (frame.onload = done));
      frame.srcdoc =
        '<!doctype html><html lang="en"><link rel="stylesheet" href="/forma/styles/index.css">' +
        (reset ? '<style>*,*::before,*::after{box-sizing:border-box}</style>' : '') +
        examples.map(([name, html]) => `<section title="${name}">${html}</section>`).join('') +
        '<script type="module">import { enhance, whenReady } from "/forma/src/index.js"; ' +
        'enhance(); window.started = whenReady()</' +
        'script></html>';
      document.body.append(frame);
      await loaded;
      // The larger components fetch their code first, which takes longer on a busy computer.
      await frame.contentWindow.started;
      const doc = frame.contentDocument;
      await doc.fonts.ready;
      await settle(300);
      // What is closed is measured as well, but a folded sidebar closes its sections again.
      for (const element of doc.querySelectorAll('dialog, details'))
        if (!element.closest('[data-fui="sidebar"][data-collapsed]')) element.open = true;
      for (const element of doc.querySelectorAll('[popover]:not(:popover-open)')) {
        element.popover = 'manual';
        element.showPopover();
      }
      await settle(300);
      // On a busy machine something can still be on its way to its size.
      await Promise.allSettled(
        doc
          .getAnimations()
          .filter((animation) => animation.effect.getComputedTiming().endTime < Infinity)
          .map((animation) => animation.finished),
      );
      const read = () =>
        Array.from(
          doc.querySelectorAll(
            'section :is([data-fui], [data-fui] :is([data-part], [data-card], [data-lane], li, label))',
          ),
          (element) => {
            // One list that opens can close another, and what is closed has another size.
            const closed = element.closest('details:not([open])');
            const { width, height } =
              closed && element.localName !== 'summary'
                ? new DOMRect()
                : element.getBoundingClientRect();
            const { dataset, localName } = element;
            const example = element.closest('section[title]').title;
            const kind = ['fui', 'part', 'card', 'lane'].find((key) => key in dataset);
            return {
              name: example + ': ' + localName + ' ' + (kind ? kind + '=' + dataset[kind] : ''),
              width,
              height,
            };
          },
        );
      // A script can still be at work there, so it counts once nothing moves any more.
      const isStill = (one, two) =>
        one.length === two.length &&
        one.every(({ width, height }, at) => width === two[at].width && height === two[at].height);
      let sizes = read();
      for (let turn = 0; turn < 40; turn++) {
        await settle(250);
        const before = sizes;
        sizes = read();
        if (isStill(before, sizes)) break;
      }
      frame.remove();
      return sizes;
    }
    const [without, withReset] = [await measure(false), await measure(true)];
    const far = (one, two) =>
      Math.abs(one.width - two.width) > 0.5 || Math.abs(one.height - two.height) > 0.5;
    // Something that opens can close something else, and then it has no size to compare.
    const drawn = ({ width, height }) => width || height;
    const found = without
      .map((one, index) => [one, withReset[index]])
      .filter(([one, two]) => !two || (drawn(one) && drawn(two) && far(one, two)))
      .map(([one, two]) =>
        [one.name, one.width, one.height, 'with a reset', two?.width, two?.height].join(' '),
      );
    return { measured: without.length, found };
  }, examples);
  expect(differences.found, 'sizes depend on a reset of the page').toEqual([]);
  expect(differences.measured).toBeGreaterThan(1000);
}

/**
 * Give a chart of one series other numbers and compare every label of its axis with the value at
 * its line. Two drawn points tell where a value stands.
 */
function wrongLabels(root, cases) {
  const units = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
  const read = (label) => {
    const [, sign, digits, unit] = /^(\u2212?)\D*([\d.,]+)([KMBT]?)/u.exec(label);
    const size = Number(digits.replaceAll(',', '')) * (units[unit] ?? 1);
    return (sign ? -1 : 1) * (label.endsWith('%') ? size / 100 : size);
  };
  const next = () =>
    new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  return (async () => {
    root.dataset.variant = 'line';
    const wrong = [];
    for (const [low, high, format, scale] of cases) {
      root.toggleAttribute('data-scale', Boolean(scale));
      if (scale) root.dataset.scale = scale;
      root.dataset.format = JSON.stringify(format ?? {});
      root.querySelector('tbody').innerHTML = [low, high]
        .map((value, index) => `<tr><th scope="row">${index}</th><td>${value}</td></tr>`)
        .join('');
      await next();
      const at = (mark, side) =>
        Array.from(root.querySelectorAll(mark), (line) => Number(line.getAttribute(side)));
      const [bottom, top] = at('[data-mark="dot"]', 'cy');
      const lines = at('[data-mark="grid"], [data-mark="baseline"]', 'y1');
      const labels = Array.from(root.querySelectorAll('[data-axis="value"]'), (text) =>
        text.textContent.trim(),
      );
      const right = labels.every((label, index) => {
        const drawn = bottom + ((read(label) - low) / (high - low)) * (top - bottom);
        // Lines stand on whole pixels.
        return Math.abs(drawn - lines[index]) < 1.2;
      });
      if (!right || labels.length < 2 || labels.length !== lines.length)
        wrong.push(low + ' to ' + high + ' reads ' + labels.join(' '));
    }
    return wrong;
  })();
}

/** Everything that opens: its page, its example, what opens it and how, and the surface itself. */
const surfaces = [
  ['dropdown', 'overview', 'button', 'click', '[data-part="panel"]:popover-open'],
  ['context', 'overview', '[data-fui="context"]', 'right', '[data-part="surface"]:popover-open'],
  ['popover', 'overview', 'button', 'click', '[data-part="surface"]:popover-open'],
  [
    'hover-card',
    'overview',
    '[data-fui="hover-card"] a',
    'hover',
    '[data-part="surface"]:popover-open',
  ],
  ['tooltip', 'overview', '[data-fui="tooltip"] > *', 'hover', '[role="tooltip"]:popover-open'],
  ['tooltip', 'names-of-icon-buttons', 'button', 'hover', '[data-part="tip"]:popover-open'],
  ['dialog', 'overview', 'button', 'click', 'dialog[open]'],
  ['dialog', 'side-sheet', 'button', 'click', 'dialog[open]'],
  ['alert-dialog', 'overview', 'button', 'click', 'dialog[open]'],
  ['command', 'overview', '[data-command-open]', 'click', 'dialog[open]'],
  [
    'sidebar',
    'overview',
    '[data-part="content"] [data-sidebar-toggle]',
    'click',
    '[data-open] > [data-part="panel"]',
  ],
  [
    'select',
    'searchable-list',
    '[role="combobox"], button',
    'click',
    '[data-fui="select-menu"] :popover-open',
  ],
  [
    'date-picker',
    'overview',
    '[data-part="calendar-trigger"]',
    'click',
    '[data-part="date-surface"]',
  ],
  [
    'time-picker',
    'overview',
    '[data-part="calendar-trigger"]',
    'click',
    '[data-part="date-surface"]',
  ],
  ['toast', 'overview', 'button', 'click', '[data-fui="toast"]'],
];

/**
 * An app that waits for the animations of an open surface gets its answer. One that follows the
 * scroll position never finishes, so it belongs on a list inside and not on the surface.
 */
async function checkSettles({ page, mode, example, expect }) {
  const { origin } = new URL(page.url());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const endless = [];
  for (const [id, slug, opener, how, surface] of surfaces) {
    await openComponent(page, origin, id);
    await selectLanguage(page, mode);
    const root = await variant({ page, example }, slug);
    if (id === 'sidebar')
      await root
        .locator('[data-fui="sidebar"]')
        .first()
        .evaluate((element) => (element.style.inlineSize = '20rem'));
    const trigger = root.locator(opener).first();
    // A tip lives at the end of the page, outside its example. The page itself waits for the
    // surface: a message can be gone again before a busy machine asks for it.
    const settling = root.locator('xpath=ancestor::body').evaluate(
      async (body, [surface, patience]) => {
        const pause = (time) => new Promise((done) => setTimeout(done, time));
        const find = () =>
          [...body.querySelectorAll(surface)].find((element) =>
            element.checkVisibility({ visibilityProperty: true }),
          );
        const until = performance.now() + patience;
        while (!find() && performance.now() < until) await pause(20);
        const open = find();
        if (!open) return 'closed';
        const rest = Promise.allSettled(open.getAnimations().map(({ finished }) => finished));
        return Promise.race([rest.then(() => 'still'), pause(1000).then(() => 'endless')]);
      },
      [surface, patience],
    );
    const act = () =>
      how === 'hover'
        ? trigger.hover()
        : trigger.click({ button: how === 'right' ? 'right' : 'left' });
    const [state] = await Promise.all([settling, act()]);
    expect(state, id + ' opens').not.toBe('closed');
    if (state === 'endless') endless.push(id + '/' + slug);
    // Nothing that is open may cover the next page.
    await page.mouse.move(2, 2);
    await page.keyboard.press('Escape');
  }
  expect(endless, 'surfaces that never settle').toEqual([]);
}

export default {
  dialog: checkSettles,

  /** A menu opened with the right button keeps one corner under the pointer. */
  async context({ page, example, expect }) {
    const root = example().locator('[data-fui="context"]');
    await root.scrollIntoViewIfNeeded();
    const menu = root.locator('[role="menu"]');
    const off = () =>
      root.evaluate((element) => {
        const box = element.querySelector('[role="menu"]').getBoundingClientRect();
        const { x, y } = element.point;
        return Math.max(
          Math.min(Math.abs(box.left - x), Math.abs(box.right - x)),
          Math.min(Math.abs(box.top - y), Math.abs(box.bottom - y)),
        );
      });
    await root.evaluate((element) =>
      element.addEventListener(
        'contextmenu',
        ({ clientX: x, clientY: y }) => (element.point = { x, y }),
        true,
      ),
    );
    for (const at of [0.02, 0.5, 0.98]) {
      const { width, height } = await root.boundingBox();
      await root.click({ button: 'right', position: { x: width * at, y: height * at } });
      await expect(menu).toBeVisible();
      await expect.poll(off).toBeLessThan(5);
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
    }
  },

  /** A year that no longer fits shows its latest week, until the reader has scrolled somewhere. */
  async heatmap(tools) {
    const { expect, assert } = tools;
    const root = (await variant(tools, 'full-year')).locator('[data-fui="heatmap"]');
    const view = root.locator('[data-part="scroll"]');
    const resize = (width) =>
      root.evaluate(async (element, width) => {
        element.style.cssText = 'max-inline-size: none; inline-size: ' + width + 'px';
        for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
      }, width);
    const hidden = () => view.evaluate((element) => element.scrollWidth - element.clientWidth);
    // The scroller runs the other way, so 0 is the latest week.
    const position = () => view.evaluate((element) => Math.round(Math.abs(element.scrollLeft)));
    await resize(1200);
    await expect.poll(hidden).toBe(0);
    for (const width of [600, 320]) {
      await resize(width);
      assert.ok((await hidden()) > 0, 'It scrolls at ' + width);
      assert.equal(await position(), 0, 'It shows the latest week at ' + width);
    }
    await view.evaluate((element) => element.scrollTo({ left: -200, behavior: 'instant' }));
    await expect.poll(position).toBeGreaterThan(150);
    // The name of a month is whole or not there: never half under the days, nor over the next one.
    const names = () =>
      root.evaluate((element) => {
        const [corner, ...heads] = element.querySelectorAll('thead tr:first-child > *');
        const box = (node) => node.getBoundingClientRect();
        return heads
          .filter((head) => head.querySelector('span') && box(head).right > box(corner).right)
          .filter((head) => getComputedStyle(head.firstElementChild).opacity === '1')
          .every((head) => {
            const name = box(head.firstElementChild);
            return name.left >= box(corner).right - 1 && name.right <= box(head).right + 0.5;
          });
      });
    for (const left of [-200, -210, -220, -230, -240, -250]) {
      await view.evaluate((element, left) => {
        element.style.scrollSnapType = 'none';
        element.scrollTo({ left, behavior: 'instant' });
      }, left);
      await expect.poll(names, 'the names of the months at ' + left).toBe(true);
    }
    await view.evaluate((element) => element.style.removeProperty('scroll-snap-type'));
    await view.evaluate((element) => element.scrollTo({ left: -200, behavior: 'instant' }));
    await expect.poll(position).toBeLessThan(230);
    const chosen = await position();
    for (const width of [360, 300, 330]) {
      await resize(width);
      assert.ok(Math.abs((await position()) - chosen) < 16, 'It stays where the reader left it');
    }
  },

  async autocomplete(tools) {
    const root = tools.example().locator('[data-fui="autocomplete"]').first();
    await root.scrollIntoViewIfNeeded();
    await root.getByRole('combobox').press('ArrowDown');
    const list = root.locator('[data-part="list"]');
    await tools.expect(list).toBeVisible();
    await list.evaluate((element) => (element.style.maxBlockSize = '4.5rem'));
    await checkFades(tools, list);
    await list.evaluate((element) => (element.style.maxBlockSize = 'none'));
    await checkWhole(tools, list);
  },

  async 'hover-card'(tools) {
    const root = tools.example().locator('[data-fui="hover-card"]').first();
    await root.scrollIntoViewIfNeeded();
    const link = root.getByRole('link');
    const card = root.locator('[data-part="surface"]');
    const away = () => tools.page.mouse.move(2, 2);
    await checkNoRoomBeside(tools, root, link, card, () => link.hover(), away);
  },

  async popover(tools) {
    const root = tools.example().locator('[data-fui="popover"]').first();
    await root.scrollIntoViewIfNeeded();
    const trigger = root.locator('[popovertarget]').first();
    const panel = root.locator('[data-part="surface"]');
    const press = (key) => () => trigger.press(key);
    await checkNoRoomBeside(tools, root, trigger, panel, press('Enter'), press('Escape'));
  },

  async sidebar(tools) {
    const { page, example, expect } = tools;
    const root = example().locator('[data-fui="sidebar"]').first();
    await root.scrollIntoViewIfNeeded();
    const groups = root.locator('[data-part="groups"]');
    await groups.evaluate((element) => (element.style.maxBlockSize = '7rem'));
    await checkFades(tools, groups);
    await groups.evaluate((element) => element.style.removeProperty('max-block-size'));
    await checkWheel(tools, groups);
    await groups.evaluate((element) => (element.style.flex = 'none'));
    await checkWhole(tools, groups);
    await groups.evaluate((element) => element.style.removeProperty('flex'));

    // On a narrow shell every Tab stays in the sheet, and Escape works wherever the focus is.
    await root.evaluate((element) => (element.style.inlineSize = '20rem'));
    const opener = root.locator('[data-part="content"] [data-sidebar-toggle]').first();
    const inside = () =>
      root.evaluate((element) =>
        element.querySelector('[data-part="panel"]').contains(element.ownerDocument.activeElement),
      );
    await opener.click();
    await expect(root).toHaveAttribute('data-open');
    for (const key of ['Shift+Tab', 'Shift+Tab', ...Array(14).fill('Tab')]) {
      await page.keyboard.press(key);
      expect(await inside(), key).toBe(true);
    }
    const drop = () => root.evaluate((element) => element.ownerDocument.activeElement.blur());
    await drop();
    await page.keyboard.press('Tab');
    expect(await inside(), 'Tab from the page behind the sheet').toBe(true);
    await drop();
    await page.keyboard.press('Escape');
    await expect(root).not.toHaveAttribute('data-open');
    await expect(opener).toBeFocused();
    // At a fixed width a new breakpoint can move the shell out of sheet mode.
    await root.evaluate((element) => {
      element.style.inlineSize = '48rem';
      element.dataset.breakpoint = 'lg';
    });
    await opener.click();
    const panel = root.locator('[data-part="panel"]').first();
    await expect(panel).toHaveAttribute('aria-modal', 'true');
    await root.evaluate((element) => (element.dataset.breakpoint = 'sm'));
    await expect(root).not.toHaveAttribute('data-open');
    await expect(panel).not.toHaveAttribute('aria-modal');
    await expect(root.locator('[data-part="content"]').first()).not.toHaveAttribute('inert');
    await root.evaluate((element) => {
      element.style.removeProperty('inline-size');
      delete element.dataset.breakpoint;
    });

    // The page scrolls under a resting pointer, and the words stay with the keyboard.
    await root.locator('[data-sidebar-toggle]').last().click();
    await expect(root).toHaveAttribute('data-collapsed');
    const tip = root.locator('[data-part="rail-tip"]');
    const link = root.getByRole('link', { name: 'Calendar' });
    await page.keyboard.press('Tab');
    await link.focus();
    await expect(tip).toHaveText('Calendar');
    // What the browser sends when only the page has moved.
    await root.evaluate((element) => {
      const { PointerEvent } = element.ownerDocument.defaultView;
      const send = (type, target) =>
        target.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true }));
      send('pointerover', element);
      send('pointerleave', element);
    });
    await page.waitForTimeout(300);
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText('Calendar');
    // A pointer that moves has the say again.
    await root.getByRole('link', { name: 'Published' }).hover();
    await expect(tip).toHaveText('Published');
  },

  async kanban(tools) {
    const { page, mode, example, expect, assert } = tools;
    if (mode === 'HTML') await checkWithoutReset(tools);
    const board = example().locator('[data-fui="kanban"]');
    await board.scrollIntoViewIfNeeded();
    // Lanes that do not fit fade out at the side where there are more of them.
    const row = board.locator('[data-part="lanes"]');
    await board.evaluate((element) => (element.style.inlineSize = '26rem'));
    await checkFades(tools, row);
    await board.evaluate((element) => (element.style.inlineSize = ''));
    await checkWhole(tools, row);
    const lanes = board.locator('[data-lane]');
    const card = lanes.first().locator('[data-card]').first();
    const id = await card.getAttribute('data-card');
    const home = lanes.first().locator('[data-card="' + id + '"]');
    const order = () =>
      board.locator('[data-card]').evaluateAll((all) => all.map((one) => one.dataset.card).join());
    const before = await order();
    const marks = board.locator(
      '[data-lifted], [data-dragging], [data-drop-target], [data-part="slot"]',
    );
    const grab = async () => {
      const { x, y } = await card.boundingBox();
      await page.mouse.move(x + 24, y + 16);
      await page.mouse.down();
      return [x + 24, y + 16];
    };

    // The card follows the pointer exactly, and a slot of its height keeps the place it would take.
    const size = await card.boundingBox();
    const [x, y] = await grab();
    const target = await middle(lanes.nth(1));
    await page.mouse.move(target[0], target[1], { steps: 8 });
    await expect(card).toHaveAttribute('data-lifted', '');
    await expect(lanes.nth(1)).toHaveAttribute('data-drop-target');
    const slot = lanes.nth(1).locator('[data-part="slot"]');
    await expect(slot).toHaveCount(1);
    assert.ok(
      Math.abs((await slot.boundingBox()).height - size.height) < 2,
      'the slot fits the card',
    );
    const held = await card.boundingBox();
    assert.ok(
      Math.abs(held.x + held.width / 2 - (size.x + size.width / 2) - (target[0] - x)) < 8 &&
        Math.abs(held.y - size.y - (target[1] - y)) < 8,
      'the card stays under the pointer',
    );

    // Escape puts it back, and the release that follows does nothing.
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(marks).toHaveCount(0);
    assert.equal(await order(), before);
    await expect(board.getByRole('status')).toBeEmpty();

    // A release drops it, and leaves nothing of the drag behind.
    await grab();
    await page.mouse.move(target[0], target[1], { steps: 8 });
    await page.mouse.up();
    await expect(lanes.nth(1).locator('[data-card="' + id + '"]')).toHaveCount(1);
    await expect(home).toHaveCount(0);
    await expect(marks).toHaveCount(0);
    await expect(board.locator('[data-card][popover], [data-card][style*="left"]')).toHaveCount(0);

    // A press that does not travel is a click.
    const moved = board.locator('[data-card="' + id + '"]');
    await moved.click({ position: { x: 24, y: 16 } });
    await expect(marks).toHaveCount(0);

    // The focus stays on the button that moved the card, however often it is pressed.
    const lane = () => moved.evaluate((element) => element.closest('[data-lane]')?.dataset.lane);
    const focused = () =>
      moved.evaluate((element) => element.contains(element.ownerDocument.activeElement));
    const button = (direction) => moved.locator('[data-move="' + direction + '"]');
    const names = await lanes.evaluateAll((all) => all.map((one) => one.dataset.lane));
    await button('previous').focus();
    await page.keyboard.press('Enter');
    await expect.poll(lane).toBe(names[0]);
    await expect(board.locator('[data-move]:focus')).toHaveCount(1);
    await button('next').focus();
    for (const name of names.slice(1, 3)) {
      await page.keyboard.press('Enter');
      await expect.poll(lane).toBe(name);
      await expect.poll(focused, 'after ' + name).toBe(true);
    }
    await moved.hover();
    await button('previous').click();
    await expect.poll(lane).toBe(names[1]);
    await expect(button('previous')).toBeFocused();
    if (mode !== 'HTML') return;

    // So it does when the app draws the card anew, after its server has answered.
    await board.evaluate((element) =>
      element.addEventListener('fui:kanban-move', (event) => {
        event.preventDefault();
        const { card, to } = event.detail;
        setTimeout(() => {
          const old = element.querySelector('[data-card="' + card + '"]');
          const drawn = old.cloneNode(true);
          old.remove();
          element.querySelector('[data-lane="' + to + '"] [data-part="cards"]').append(drawn);
        }, 200);
      }),
    );
    await button('previous').press('Enter');
    await expect.poll(lane).toBe(names[0]);
    await expect(button('next')).toBeVisible();
    await expect.poll(focused).toBe(true);

    // Code can take the card away while it is held. An error in the page fails the check.
    await grab();
    const taken = await board.locator('[data-lifted], [data-card]').first().elementHandle();
    await taken.evaluate((element) => element.remove());
    await page.mouse.move(target[0], target[1], { steps: 6 });
    await page.mouse.up();
    await expect(marks).toHaveCount(0);
  },

  async carousel({ page, mode, example, expect, assert }) {
    const root = example().locator('[data-fui="carousel"]');
    await root.scrollIntoViewIfNeeded();
    const track = root.locator('[data-part="track"]');
    const position = root.locator('[data-part="position"]');
    const [x, y] = await middle(track);
    // The script for it arrives with the first mouse.
    await expect(track).not.toHaveAttribute('data-draggable');
    await page.mouse.move(x, y);
    await expect(track).toHaveAttribute('data-draggable');
    const drag = async (travel, pause = 0) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + travel, y, { steps: 6 });
      if (pause) await page.waitForTimeout(pause);
      await page.mouse.up();
    };
    // Past the start it gives way a little, and comes back.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 200, y, { steps: 6 });
    const pull = await track.evaluate((element) => parseFloat(element.children[0].style.translate));
    assert.ok(pull > 10 && pull < 100, 'the first slide resists: ' + pull);
    await page.mouse.up();
    await expect(position).toHaveText('1 / 3');
    await expect
      .poll(() => track.evaluate((element) => element.children[0].style.translate))
      .toBe('');
    // A slow, short drag returns. A long one goes on to the next slide.
    await drag(-60, 150);
    await expect(position).toHaveText('1 / 3');
    await drag(-360, 150);
    await expect(position).toHaveText('2 / 3');
    await expect(track).not.toHaveAttribute('data-free');
    await root.locator('[data-step="next"]').click();
    await expect(position).toHaveText('3 / 3');

    // The buttons of a carousel in a slide are its own.
    if (mode === 'React') return;
    await track.evaluate((element) => {
      element.lastElementChild.innerHTML = `<section data-fui="carousel" aria-label="Inner">
        <button type="button" data-step="next">Next one</button>
        <div data-part="track"><div>One</div><div>Two</div></div></section>`;
      element.addEventListener('fui:slide-change', (event) => {
        element.dataset.heard = event.target.getAttribute('aria-label');
      });
    });
    await track.first().locator('[data-step="previous"], [data-step="next"]').first().click();
    await expect(track.first()).toHaveAttribute('data-heard', 'Inner');
    await expect(position).toHaveText('3 / 3');
  },

  async chart({ page, example, expect, assert }) {
    const root = example().locator('[data-fui="chart"]');
    await root.scrollIntoViewIfNeeded();
    const plot = root.locator('[data-part="plot"]');
    await expect(plot.locator('[data-axis="value"]').first()).toBeVisible();
    const axis = await plot.locator('[data-axis="value"]').allTextContents();
    assert.ok(!axis.some((label) => /\d{4}/.test(label)), 'thousands are grouped: ' + axis);
    assert.ok(
      new Set(axis.map((label) => /\p{L}/u.test(label))).size === 1,
      'one notation: ' + axis,
    );

    // The card says the same as the table, and the name on the axis stands out with it.
    const row = root.locator('tbody tr').nth(1);
    const [name] = await row.locator('th').allTextContents();
    const [value] = await row.locator('td').allTextContents();
    const label = plot.locator('[data-axis="row"]').filter({ hasText: name.trim() }).first();
    const [x] = await middle(label);
    await page.mouse.move(x, (await middle(plot))[1]);
    const readout = plot.locator('[data-part="readout"]');
    await expect(readout).toContainText(name.trim());
    const digits = (text) => text.replace(/\D/g, '');
    assert.equal(digits(await readout.locator('b').first().textContent()), digits(value));
    await expect(label).toHaveAttribute('data-active', '');
    await page.mouse.move(2, 2);
    await expect(readout).toBeHidden();

    // Past the end of a long bar there is no room, so the card goes under the bar, not over it.
    const lying = (await variant({ page, example }, 'lying-bars')).locator('[data-part="plot"]');
    const longest = lying.locator('[data-mark="bar"]').first();
    await page.mouse.move(...(await middle(longest)));
    const card = lying.locator('[data-part="readout"]');
    await expect(card).toBeVisible();
    const [bar, over] = [await longest.boundingBox(), await card.boundingBox()];
    assert.ok(
      over.x >= bar.x + bar.width || over.x + over.width <= bar.x || over.y >= bar.y + bar.height,
      'the card leaves the bar free: ' + JSON.stringify([bar, over]),
    );
    await page.mouse.move(2, 2);
    await root.scrollIntoViewIfNeeded();

    // Without numbers there are words in place of an empty frame, and the plot comes back with them.
    const body = await root.locator('tbody').evaluateHandle((element) => element);
    const rows = await body.evaluateHandle((element) => {
      const all = [...element.children];
      element.replaceChildren();
      return all;
    });
    await expect(plot.locator('[data-part="empty"]')).toBeVisible();
    await body.evaluate((element, all) => element.replaceChildren(...all), rows);
    await expect(plot.locator('[data-part="empty"]')).toHaveCount(0);
    await expect(plot.locator('[data-axis="row"]').first()).toBeVisible();

    // New numbers under a pointer that rests: the card stays and says them.
    await page.mouse.move(...(await middle(plot)));
    await expect(readout).toBeVisible();
    await root.evaluate((element) => {
      for (const cell of element.querySelectorAll('td')) {
        cell.removeAttribute('data-value');
        cell.textContent = '7';
      }
    });
    await expect(readout.locator('b').first()).toHaveText('7');
    await expect(readout).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(readout).toBeHidden();

    // Every label says exactly where its line is, for any step and in any format.
    const percent = { style: 'percent' };
    const euro = { style: 'currency', currency: 'EUR' };
    const highs = [
      0.004, 0.009, 0.03, 0.09, 0.7, 0.9, 3, 9, 23, 90, 900, 9000, 9999, 12000, 90000, 9e5, 9e6,
      25e6, 5e9, 9e9,
    ];
    const cases = [undefined, percent, euro].flatMap((format) =>
      highs.flatMap((high) => [
        [0, high, format],
        [-high, high * 0.3, format],
        [high * 100, high * 101, format, 'fit'],
      ]),
    );
    cases.push([0, 9, { maximumFractionDigits: 0 }]);
    await root.evaluate((element) => {
      for (const row of element.querySelectorAll('thead tr'))
        while (row.children.length > 2) row.lastElementChild.remove();
    });
    assert.deepEqual(await root.evaluate(wrongLabels, cases), []);
  },

  async command(tools) {
    const { page, example, expect, assert } = tools;
    const root = example().locator('[data-fui="command"]');
    const dialog = root.locator('dialog');
    await root.locator('[data-command-open]').click();
    const field = root.getByRole('combobox');
    const matches = () =>
      root.evaluate(() =>
        [...(CSS.highlights.get('fui-command-match') ?? [])].map((range) =>
          range.startContainer.data.slice(range.startOffset, range.endOffset),
        ),
      );
    await field.fill('EDI');
    // The start of a word comes before the middle of one.
    assert.deepEqual(await matches(), ['edi', 'edi']);
    await field.fill('');
    assert.deepEqual(await matches(), []);
    await expect(root.locator('[data-matched]')).toHaveCount(0);
    await expect(root.locator('[data-part="hints"]')).toBeVisible();
    // Keys move the highlight with no transition to wait for.
    await page.keyboard.press('ArrowDown');
    const active = root.locator('[data-active]');
    assert.equal(await active.evaluate((row) => getComputedStyle(row).transitionDuration), '0s');
    await field.fill('zzzz');
    await expect(root.locator('[data-part="empty"]')).toBeVisible();
    // Escape closes it at once, as the button beside the field says, also with text in the field.
    await field.fill('ed');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(dialog).toHaveAttribute('data-instant', '');
    // After a press on that button it keeps its size until it has faded.
    await root.locator('[data-command-open]').click();
    await field.fill('ed');
    await dialog.evaluate((element) => {
      element.style.transitionDuration = '400ms';
      const size = () => [element.offsetWidth, element.offsetHeight].join(' x ');
      const open = size();
      element.sizes = [];
      const { requestAnimationFrame } = element.ownerDocument.defaultView;
      requestAnimationFrame(function look() {
        if (!element.open && element.offsetHeight) element.sizes.push(size() === open || size());
        requestAnimationFrame(look);
      });
    });
    await root.locator('[data-command-close]').click();
    await expect(dialog).toBeHidden();
    const sizes = await dialog.evaluate((element) => element.sizes);
    // The others close it at once: they do not fade what is on its way to `display: none`.
    if (inChromium) assert.ok(sizes.length > 3, 'the exit was seen');
    assert.ok(!sizes.some((size) => size !== true), 'it keeps its size: ' + sizes);

    const inline = (await variant(tools, 'inline-command-list')).locator('[data-fui="command"]');
    await checkWheel(tools, inline.locator('[data-part="actions"]'));
  },

  /** A ring draws the share that its number says. */
  async meter(tools) {
    const { expect } = tools;
    const rings = (await variant(tools, 'rings')).locator('[data-fui="meter"]');
    await rings.first().scrollIntoViewIfNeeded();
    const drawn = () =>
      rings.evaluateAll((all) =>
        all.map((root) => {
          const { min, max, value } = root.querySelector('meter');
          const style = getComputedStyle(root.querySelector('circle + circle'));
          // Its round caps add the width of the line to the dash.
          const share = parseFloat(style.strokeDasharray) + parseFloat(style.strokeWidth);
          return Math.abs(share - ((value - min) / (max - min)) * 100) < 0.6 || share;
        }),
      );
    await expect.poll(drawn).toEqual([true, true]);
  },

  /** Once one hint is open the next ones answer at once, also those that the browser times. */
  async tooltip(tools) {
    const { page, expect } = tools;
    const bar = await variant(tools, 'action-toolbar');
    // A toolbar is quick by its styles alone. This is about a plain row of buttons.
    await bar.locator('[role="group"]').evaluate((group) => group.removeAttribute('role'));
    const links = bar.locator('[data-fui="tooltip"] > a');
    const tips = bar.locator('[role="tooltip"]');
    await links.first().scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    await links.first().evaluate((link) => {
      const next = link.parentElement.nextElementSibling;
      const { performance } = link.ownerDocument.defaultView;
      next.addEventListener('pointerenter', () => (next.since = performance.now()), {
        capture: true,
      });
      next.querySelector('[role="tooltip"]').addEventListener('beforetoggle', (event) => {
        if (event.newState === 'open') next.waited = performance.now() - next.since;
      });
    });
    await links.first().hover();
    await expect(tips.first()).toBeVisible();
    await links.nth(1).hover();
    await expect(tips.nth(1)).toBeVisible();
    await expect(tips.first()).toBeHidden();
    const waited = await links.nth(1).evaluate((link) => link.parentElement.waited);
    expect(waited).toBeLessThan(200);

    // A panel focuses its first button while it opens. The hint waits until the panel is there, and
    // does not come at all when the panel hands the focus on.
    const row = (await variant(tools, 'names-of-icon-buttons')).locator('[data-tips]');
    await row.scrollIntoViewIfNeeded();
    // Shift alone does not make a keyboard user in Firefox.
    await page.keyboard.press('Tab');
    const hints = await row.evaluate(async (tools) => {
      const panel = tools.parentElement;
      const doc = panel.ownerDocument;
      const button = tools.querySelector('button');
      const opened = [];
      doc.addEventListener(
        'beforetoggle',
        ({ target, newState }) => {
          if (target.dataset.part === 'tip' && newState === 'open')
            opened.push(panel.matches(':popover-open'));
        },
        { capture: true },
      );
      const rest = () => new Promise((done) => setTimeout(done, 50));
      panel.popover = 'manual';
      panel.tabIndex = -1;
      button.autofocus = true;
      panel.showPopover();
      panel.focus();
      await rest();
      const handedOn = opened.length;
      panel.hidePopover();
      await rest();
      panel.showPopover();
      await rest();
      const found = {
        handedOn,
        opened,
        words: doc.querySelector('[data-part="tip"]')?.textContent,
      };
      panel.hidePopover();
      for (const name of ['popover', 'tabindex']) panel.removeAttribute(name);
      button.removeAttribute('autofocus');
      return found;
    });
    expect(hints).toMatchObject({ handedOn: 0, opened: [true] });
    expect(hints.words).toContain('Undo');

    // The panel has left the focus on the button, and its hint stays for as long as that is there.
    const tip = row.locator('xpath=ancestor::body').locator('[data-part="tip"]:popover-open');
    await expect(tip).toBeVisible();
    await row.locator('button').first().blur();
    await expect(tip).toHaveCount(0);

    // Whoever reads with a magnifier goes on to the words, and they stay. On a busy machine the way
    // there can take longer than a hint waits for anyone, so the pointer may start again.
    await expect(async () => {
      await page.mouse.move(2, 2);
      await expect(tip).toHaveCount(0);
      await row.locator('button').first().hover();
      await expect(tip).toBeVisible({ timeout: 5000 });
      const { x, y, width, height } = await tip.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2, { steps: 4 });
      await page.waitForTimeout(400);
      await expect(tip).toBeVisible({ timeout: 100 });
    }).toPass({ timeout: patience });
    await page.mouse.move(2, 2);
    await expect(tip).toHaveCount(0);
  },

  async composer(tools) {
    const { page, example, expect } = tools;
    const root = example().locator('[data-fui="composer"]');
    await root.scrollIntoViewIfNeeded();
    const field = root.getByRole('textbox');
    const send = root.locator('[data-part="icon-send"]');
    await checkTip(tools, root, send, 'Send note');

    // Nothing to send is said in the page, for an empty message and for one of spaces.
    for (const text of ['', '   ']) {
      await field.fill(text);
      await send.click();
      await expect(field).toBeFocused();
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(field).toHaveAccessibleDescription('Write a message first.');
      await field.fill('Move the caldera to page twelve.');
      await expect(root.locator('[data-part="error"]')).toHaveCount(0);
      await expect(field).not.toHaveAttribute('aria-invalid', 'true');
    }
    const long = 'a-very-long-name-for-a-photograph-of-the-caldera-final.jpeg';
    await root
      .locator('input[type="file"]')
      .setInputFiles([{ name: long, mimeType: 'image/jpeg', buffer: Buffer.from('x') }]);
    const file = root.locator('[data-part="file"]');
    await expect(file).toContainText('final.jpeg');
    await expect(file).toContainText(long);
    await root.locator('[data-clear-files]').click();
    await expect(file).toHaveCount(0);
    await send.click();
    await expect(field).toHaveValue('');

    const counted = await variant(tools, 'annotated-proof');
    await counted.getByRole('textbox').fill('x'.repeat(260));
    await expect(counted.locator('[data-part="character-count"]')).toHaveAttribute('data-near', '');
    await page.mouse.move(2, 2);
  },

  async editor(tools) {
    const { page, example, expect } = tools;
    const root = example().locator('[data-fui="editor"][data-ready]');
    await root.scrollIntoViewIfNeeded();
    const bold = root.locator('[data-format="bold"]');
    await checkTip(tools, root, bold, 'Bold');
    // The hint names a heading without repeating the letters on the button.
    await checkTip(tools, root, root.locator('[data-format="heading"]'), /^Heading level 2/);
    const text = root.locator('[data-part="document"]');
    await text.click();
    await page.keyboard.press('ControlOrMeta+Alt+2');
    await expect(text.locator('h2')).toHaveCount(1);
    await expect(root.locator('[data-format="heading"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ControlOrMeta+Alt+0');
    await expect(text.locator('h2')).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+Shift+8');
    await expect(text.locator('ul > li')).toHaveCount(1);
    await expect(root.locator('[data-format="list"]')).toHaveAttribute('aria-pressed', 'true');

    // An editor that leaves the page and comes back has what was written in it, and its name.
    if (tools.mode === 'HTML') {
      await page.keyboard.type('Kept words');
      const name = await text.getAttribute('aria-label');
      await root.evaluate(async (element) => {
        const { nextSibling, parentNode } = element;
        element.remove();
        await new Promise((resolve) => setTimeout(resolve, 50));
        parentNode.insertBefore(element, nextSibling);
      });
      await expect(root).toHaveAttribute('data-ready', '');
      await expect(text).toContainText('Kept words');
      await expect(text).toHaveAttribute('aria-label', name);
      const value = root.locator('textarea[data-part="value"]');
      if (await value.count()) await expect(value).toHaveValue(/Kept words/);
    }

    const draft = await variant(tools, 'markdown-draft');
    await expect(draft.locator('[data-part="document"]')).toHaveAttribute('data-empty', '');
  },

  async 'number-input'(tools) {
    const { example, assert } = tools;
    // In a column too narrow for it the number stays in sight, and a long one is not cut.
    const room = (root) =>
      root.locator('[data-fui="number-input"]').evaluate((element) => {
        element.parentElement.style.inlineSize = '5rem';
        const input = element.querySelector('input');
        const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(input);
        const spare = parseFloat(paddingInlineStart) + parseFloat(paddingInlineEnd);
        const inside = input.getBoundingClientRect().right <= element.getBoundingClientRect().right;
        element.parentElement.style.inlineSize = '';
        return inside ? input.clientWidth - spare : 0;
      });
    assert.ok((await room(example())) >= 24, 'three digits fit');
    const quantity = await variant(tools, 'quantity-stepper');
    const field = quantity.locator('input');
    await field.evaluate((input) => input.removeAttribute('max'));
    await field.fill('1284000');
    assert.ok(
      await field.evaluate(
        // Safari counts the place of the caret as well.
        (input, caret) =>
          !CSS.supports('field-sizing', 'content') ||
          input.scrollWidth <= input.clientWidth + caret,
        engine === 'webkit' ? 2 : 0,
      ),
      'seven digits fit',
    );
  },

  async rating(tools) {
    const { expect } = tools;
    // A missing answer is said inside the group, and the first star is where it can be given.
    const form = await variant(tools, 'reader-feedback');
    const group = form.locator('fieldset[data-fui="rating"]');
    await form.getByRole('button', { name: 'Send feedback' }).click();
    await expect(group.locator('[data-part="error"]')).toHaveText('Choose from one to five stars.');
    await expect(group.getByRole('radio').first()).toBeFocused();
    await group.getByRole('radio', { name: '4 stars' }).check();
    await expect(group.locator('[data-part="error"]')).toHaveCount(0);
    await form.getByRole('button', { name: 'Send feedback' }).click();
    await expect(form.getByText('Sent with a rating of 4.')).toBeVisible();
  },

  async segmented(tools) {
    const narrow = tools.example().locator('[data-fui="segmented"]').first();
    await narrow.scrollIntoViewIfNeeded();
    await narrow.evaluate((element) => (element.style.inlineSize = '7rem'));
    await checkFades(tools, narrow.locator('[data-part="track"]'));
    await narrow.evaluate((element) => element.style.removeProperty('inline-size'));
    await checkWhole(tools, narrow.locator('[data-part="track"]'));

    const root = (await variant(tools, 'icon-toolbar')).locator('[data-fui="segmented"]');
    await checkTip(tools, root, root.locator('label').first(), 'List');
    await root.locator('input:checked').focus();
    await tools.page.keyboard.press('Shift+Tab');
    await tools.page.keyboard.press('Tab');
    const hint = root.locator('xpath=ancestor::body').locator('[data-part="tip"]:popover-open');
    await tools
      .expect(hint)
      .toHaveText(await root.locator('input:checked').getAttribute('aria-label'));
    // The chosen option keeps the ink that belongs to its fill when the system picks the colors.
    const { page, assert } = tools;
    await page.emulateMedia({ forcedColors: 'active' });
    const ink = await root.evaluate((element) => {
      const probe = element.appendChild(document.createElement('i'));
      probe.style.cssText = 'forced-color-adjust: none; color: HighlightText';
      const wanted = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(element.querySelector('label:has(:checked)')).color, wanted];
    });
    assert.equal(ink[0], ink[1]);
    // Without a track there is no frame around the choices either.
    const frames = await Promise.all(
      ['icon-toolbar', 'many-choices'].map(async (slug) =>
        (await variant(tools, slug))
          .locator('[data-fui="segmented"] > [data-part="track"]')
          .evaluate((track) => getComputedStyle(track).outlineStyle),
      ),
    );
    assert.deepEqual(frames, ['solid', 'none']);
    // Safari gave the thumb of one control to the choice of another, across an open panel.
    const scope = await root
      .locator('[data-part="track"]')
      .evaluate((track) => getComputedStyle(track).getPropertyValue('anchor-scope'));
    assert.equal(scope, '--_segment', 'The thumb looks for its choice in its own track');
  },
};
