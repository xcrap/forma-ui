import { only } from '../catalog-browser.mjs';
import { inChromium } from '../engine.mjs';
import { patience } from '../patience.mjs';
import { inWebKit, plain as bare, silent } from './standards.mjs';

/** A page of its own, once everything on it works. */
async function plain(page, body, options) {
  await bare(page, body, options);
  await page.evaluate(async () => (await import('/forma/src/index.js')).whenReady());
}

/** How many listeners the document has. Only one engine can tell. */
async function listenersOf(page) {
  if (!inChromium) return undefined;
  const session = await page.context().newCDPSession(page);
  const { result } = await session.send('Runtime.evaluate', { expression: 'document' });
  const { listeners } = await session.send('DOMDebugger.getEventListeners', result);
  await session.detach();
  return listeners.length;
}

const days = (week) => (week ? `<time datetime="${week}">${week}</time>` : '');
/** Two rows of days below a heading for each week. */
const heatmap = (weeks) =>
  '<figure data-fui="heatmap" data-selectable><figcaption>Stories</figcaption><div data-part="scroll">' +
  `<table><colgroup><col><col span="${weeks.length}"></colgroup><thead><tr data-part="weeks"><td></td>${weeks.map((week) => `<th scope="col">${days(week)}</th>`).join('')}</tr></thead><tbody>` +
  ['Mon', 'Tue']
    .map(
      (name, row) =>
        `<tr><th scope="row">${name}</th>` +
        weeks.map((_, week) => `<td data-level="1">${week}${row}</td>`).join('') +
        '</tr>',
    )
    .join('') +
  '</tbody></table></div></figure>';
const chart =
  '<figure data-fui="chart" data-variant="line" data-focusable><figcaption>Readers</figcaption>' +
  '<div data-part="plot" aria-hidden="true"></div><table data-fui="table"><thead><tr><th>Day</th><th>Readers</th></tr></thead>' +
  '<tbody><tr><th>Mon</th><td>1</td></tr><tr><th>Tue</th><td>2</td></tr></tbody></table></figure>';
const inDialog = (body) =>
  `<dialog data-fui="dialog" id="around"><button data-fui="button">First</button>${body}</dialog>`;
const openDialog = (page) => page.evaluate(() => document.querySelector('#around').showModal());

/** Puts the page into a shadow root, where the document does not know what has the focus. */
const inShadow = (page) =>
  page.evaluate(async () => {
    const { enhance, whenReady } = await import('/forma/src/index.js');
    const host = document.querySelector('#host');
    const { innerHTML } = host.firstElementChild;
    host.replaceChildren();
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<link rel="stylesheet" href="/forma/styles/index.css">' + innerHTML;
    enhance(root);
    await whenReady();
  });
const shadowed = (body) => `<div id="host"><template>${body}</template></div>`;
/**
 * Two fingers, a press that is lost, a key of an input method: what a browser cannot be asked for.
 * All of them in one go, because on a busy machine any time can pass between two calls.
 */
const sendAll = (locator, events) =>
  locator.evaluate(
    (node, events) =>
      events.map(([type, { kind = 'PointerEvent', ...options } = {}]) => {
        const event = new window[kind](type, { bubbles: true, cancelable: true, ...options });
        node.dispatchEvent(event);
        return event.defaultPrevented;
      }),
    events,
  );
const send = async (locator, type, options) =>
  (await sendAll(locator, [options ? [type, options] : [type]]))[0];
/** The Escape that ends what an input method is writing. */
const composed = { kind: 'KeyboardEvent', key: 'Escape', isComposing: true };
const wait = (page, time) =>
  page.evaluate((time) => new Promise((resolve) => setTimeout(resolve, time)), time);

/** Whether that dialog is still open, once the browser has done what a key asks for. */
const stays = (page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    return document.querySelector('#around').open;
  });

/** Keeps every text that comes into a live region which was on the page before it. */
const listen = (page) =>
  page.evaluate(() => {
    window.heard = [];
    const live = '[role="status"], [aria-live="polite"]';
    new MutationObserver((records) => {
      const added = records.flatMap(({ addedNodes }) => [...addedNodes]);
      const fresh = added.flatMap((node) =>
        node.matches ? [node, ...node.querySelectorAll(live)] : [],
      );
      for (const { target, addedNodes } of records) {
        const region = (target.closest ?? target.parentElement?.closest)?.call(target, live);
        if (!region || fresh.includes(region) || !region.isConnected) continue;
        const words = [...addedNodes].map((node) => node.textContent).join('');
        const modal = document.querySelector('dialog:modal');
        if (words && (!modal || modal.contains(region))) window.heard.push(words);
      }
    }).observe(document, { childList: true, subtree: true });
  });
const heard = (page) => page.evaluate(() => window.heard);
/** Safari and Firefox do not have it yet. */
const withoutNotice = (page) =>
  page.addInitScript(() => {
    for (const { prototype } of [Element, Document]) delete prototype.ariaNotify;
  });
const region = '<div data-fui="toast-region" id="region" role="status"></div>';
/** Shows messages in the region above, one after the other. */
const notify = (page, ...messages) =>
  page.evaluate(async (messages) => {
    const { notify } = await import('/forma/src/index.js');
    window.gone ??= [];
    for (const [message, options] of messages)
      notify(document.querySelector('#region'), message, {
        duration: 0,
        ...options,
        onDismiss: (reason) => window.gone.push([message, reason]),
      });
  }, messages);
const gone = (page) => page.evaluate(() => window.gone);

/** Rows with a box each, and a bar that lies over the tools once one of them is checked. */
const chosenRows = (count) =>
  '<section data-fui="table-frame"><div data-part="toolbar"><strong data-part="heading">Orders</strong>' +
  '<button data-fui="button" type="button">Filter</button></div>' +
  '<div data-part="selection"><span><span data-part="count">0</span> selected</span></div>' +
  '<div data-fui="table-scroll"><table data-fui="table" data-selectable><thead><tr>' +
  '<th><input type="checkbox" data-fui="checkbox" aria-label="All"></th><th>Order</th></tr></thead><tbody>' +
  Array.from(
    { length: count },
    (_, row) =>
      `<tr><td><input type="checkbox" data-fui="checkbox" value="${row}" aria-label="Order ${row}"></td><td>${row}</td></tr>`,
  ).join('') +
  '</tbody></table></div></section>';

/** What only shows at the edge: HTML that changes while something is open, a second finger, half a word. */
/**
 * Something on the page can ask for its layout before the stylesheet is here. What stands on the page
 * from the start has its own shape right after that, and not the one of a plain block for a moment.
 */
async function shapesOf({ page: catalog, expect }, name, markup) {
  const { origin } = new URL(catalog.url());
  const page = await catalog.context().browser().newPage({ reducedMotion: 'reduce' });
  const styles = Promise.withResolvers();
  await page.route(origin + '/forma/styles/index.css', async (route) => {
    await styles.promise;
    await route.continue();
  });
  const at = origin + '/early-' + name;
  await page.route(at, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" data-fui="page"><title>Early</title><script>
        window.shapes = { before: [], after: [] };
        setInterval(() => {
          const part = document.querySelector('[data-fui="${name}"]');
          if (!part) return;
          const { display } = getComputedStyle(part);
          const styled = getComputedStyle(document.documentElement).getPropertyValue('--fui-text');
          const list = shapes[styled ? 'after' : 'before'];
          if (list.at(-1) !== display) list.push(display);
        }, 1);
      </script><link rel="stylesheet" href="/forma/styles/index.css"><body>${markup}`,
    }),
  );
  await page.goto(at, { waitUntil: 'commit' });
  const shapes = (when) => page.evaluate((name) => window.shapes?.[name], when);
  await expect.poll(() => shapes('before')).toEqual(['block']);
  styles.resolve();
  await expect.poll(async () => (await shapes('after'))?.length).toBeGreaterThan(0);
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 600)));
  const after = await shapes('after');
  await page.close();
  return after;
}

/** Safari clears its memory now and then, and must not lose the end of a drag with it. */
const clearMemory = (page) =>
  page.evaluate(async () => {
    for (let turn = 0; turn < 60; turn++) {
      new Array(200_000).fill(turn);
      if (turn % 10 === 0) await new Promise((resolve) => setTimeout(resolve, 5));
    }
  });

/** What only Safari got wrong is checked there as well. */
const alsoInWebKit = (run) => async (tools) => {
  await run(tools);
  await inWebKit(tools.page, (page, origin) => run({ ...tools, page, origin }));
};

const checks = {
  editor: {
    'takes the mark of an open link with it': async ({ page, expect, assert }) => {
      await plain(
        page,
        '<div data-fui="editor"><div role="group" aria-label="Format" data-part="toolbar">' +
          '<button type="button" data-format="link" aria-label="Link">Link</button></div>' +
          '<div data-part="document" contenteditable="true" role="textbox" aria-label="Text"><p>Some words</p></div></div>',
      );
      const text = page.getByRole('textbox');
      await text.press('ControlOrMeta+a');
      await page.getByRole('button', { name: 'Link' }).click();
      await expect(page.locator('[data-part="link-form"]')).toBeVisible();
      const marked = () => page.evaluate(() => CSS.highlights.has('fui-link'));
      assert.equal(await marked(), true);
      await page.locator('[data-fui="editor"]').evaluate((root) => root.remove());
      await expect.poll(marked).toBe(false);
    },
    'its page changes no size while Safari measures': ({ page, assert }) =>
      inWebKit(page, async (page, origin) => {
        const errors = [];
        page.on('pageerror', ({ message }) => errors.push(message));
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(origin + '/components/editor/');
        await page.locator('#root main:not(.still)').waitFor();
        // Each example starts once it comes near.
        await page.evaluate(async () => {
          const pause = (time) => new Promise((resolve) => setTimeout(resolve, time));
          while (scrollY + innerHeight < document.documentElement.scrollHeight - 1) {
            scrollBy({ top: innerHeight * 0.6, behavior: 'instant' });
            await pause(150);
          }
          await pause(500);
        });
        assert.deepEqual(errors, []);
      }),
  },
  heatmap: {
    'a week without a date takes nothing from the others': async ({ page, expect, assert }) => {
      await plain(page, heatmap(['2026-01-05', '', '2026-01-19']));
      const cells = page.locator('td[data-level]');
      await expect(page.getByRole('grid')).toBeVisible();
      await page.evaluate(() => {
        window.picked = [];
        document.addEventListener('fui:day-select', ({ detail }) => window.picked.push(detail));
      });
      // The second week has no date, and the third one keeps its own.
      await cells.nth(1).click();
      await expect(page.locator('[data-part="readout"]')).toHaveText('10');
      await cells.nth(2).click();
      await expect(page.locator('[data-part="readout"]')).toHaveText('Monday, January 19, 202620');
      await expect(cells.nth(2)).toHaveAttribute('aria-label', 'Monday, January 19, 2026, 20');
      assert.deepEqual(await page.evaluate(() => window.picked), [
        { date: '2026-01-19', value: '20' },
      ]);
    },
    'the first Escape in a dialog closes the value of a day': async ({ page, expect, assert }) => {
      await plain(page, inDialog(heatmap(['2026-01-05', '2026-01-12'])));
      await openDialog(page);
      await page.locator('td[data-level]').first().click();
      const readout = page.locator('[data-part="readout"]');
      await expect(readout).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(readout).toBeHidden();
      assert.ok(await stays(page), 'the dialog went with it');
      await page.keyboard.press('Escape');
      await expect(page.locator('#around')).toBeHidden();
    },
  },
  chart: {
    'goes on reading a point in a shadow root when its number changes': async ({
      page,
      expect,
    }) => {
      await plain(page, shadowed(chart));
      await inShadow(page);
      const plot = page.getByRole('slider');
      await expect(plot).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(plot).toBeFocused();
      const readout = page.locator('[data-part="readout"]');
      await expect(readout).toContainText('2');
      await page
        .locator('td')
        .last()
        .evaluate((cell) => (cell.textContent = '7'));
      await expect(readout).toContainText('7');
      await expect(readout).toBeVisible();
    },
    'the first Escape in a dialog closes the value of a point': async ({
      page,
      expect,
      assert,
    }) => {
      await plain(page, inDialog(chart));
      await openDialog(page);
      await expect(page.getByRole('slider')).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('slider')).toBeFocused();
      const readout = page.locator('[data-part="readout"]');
      await expect(readout).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(readout).toBeHidden();
      assert.ok(await stays(page), 'the dialog went with it');
      await page.keyboard.press('Escape');
      await expect(page.locator('#around')).toBeHidden();
    },
  },
  dropdown: {
    'what opens over the page never scrolls it': async ({ page, assert }) => {
      const rows = Array.from({ length: 30 }, (_, at) => `Row ${at + 1}`);
      const menu = (name, inside, role = '') =>
        `<div data-fui="dropdown"><button type="button" data-fui="button" popovertarget="${name}">${name}</button>` +
        `<div id="${name}" popover data-part="panel" ${role}>${inside}</div></div>`;
      await page.setViewportSize({ width: 390, height: 844 });
      // The header covers what is at the top, so the browser keeps clear of it when it scrolls.
      await plain(
        page,
        '<div style="block-size:200vh"></div>' +
          menu(
            'Menu',
            rows.map((row) => `<button type="button" role="menuitem">${row}</button>`).join(''),
            'role="menu" aria-label="Rows"',
          ) +
          menu(
            'Search',
            '<div data-fui="command" data-inline><section data-part="palette" aria-label="Rows">' +
              '<div data-part="search"><input type="search" data-fui="input" aria-label="Rows"></div>' +
              `<div data-part="actions">${rows.map((row) => `<button type="button" data-command="${row}">${row}</button>`).join('')}</div></section></div>`,
          ) +
          '<div style="block-size:200vh"></div>',
        { root: 'style="scroll-padding-block-start: 8rem"' },
      );
      for (const name of ['Menu', 'Search'])
        for (const key of ['ArrowDown', 'ArrowUp']) {
          const button = page.getByRole('button', { name, exact: true });
          // A little below the middle, so the panel opens above it and reaches below the header.
          const from = await button.evaluate((element) => {
            element.scrollIntoView({ block: 'center', behavior: 'instant' });
            scrollBy({ top: -40, behavior: 'instant' });
            element.focus({ preventScroll: true });
            return scrollY;
          });
          await page.keyboard.press(name === 'Menu' ? key : 'Enter');
          await page.locator(':popover-open').waitFor();
          for (const next of [key, key, key]) await page.keyboard.press(next);
          await page.waitForTimeout(150);
          const [to, seen] = await page.evaluate(() => {
            const panel = document.querySelector(':popover-open');
            const row = panel.querySelector('[data-active]') ?? document.activeElement;
            const [outer, inner] = [panel, row].map((one) => one.getBoundingClientRect());
            return [scrollY, inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1];
          });
          assert.equal(to, from, `${name}, ${key}: the page stays where it is`);
          assert.ok(seen, `${name}, ${key}: the row is in view`);
          await page.keyboard.press('Escape');
          await page.locator(':popover-open').waitFor({ state: 'detached' });
        }
    },
    'an open submenu that is replaced opens again, and a field in it has its arrow keys': async (
      tools,
    ) => {
      const { page, expect } = tools;
      await plain(
        page,
        '<div data-fui="dropdown"><button type="button" data-fui="button" popovertarget="more">More</button>' +
          '<div id="more" popover data-part="panel" role="menu"><button type="button" role="menuitem" aria-haspopup="menu">Move</button>' +
          '<div id="inner" popover="manual" role="menu"><input aria-label="Find" value="ab"><button type="button" role="menuitem">Desk</button></div>' +
          '</div></div>',
      );
      const more = page.getByRole('button', { name: 'More' });
      await more.press('Enter');
      const row = page.getByRole('menuitem', { name: 'Move' });
      const inner = page.locator('#inner');
      await expect(row).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(inner).toBeVisible();
      const field = page.getByRole('textbox');
      await field.focus();
      await field.evaluate((input) => input.setSelectionRange(2, 2));
      await page.keyboard.press('ArrowLeft');
      await expect(field, 'the key moves the caret').toBeFocused();
      await expect(field).toHaveJSProperty('selectionStart', 1);
      await send(field, 'keydown', composed);
      await expect(field, 'the key was for the input method').toBeFocused();
      await inner.evaluate((old) => old.replaceWith(old.cloneNode(true)));
      await expect(inner).toBeHidden();
      await row.press('ArrowRight');
      await expect(inner).toBeVisible();
    },
    'says that it closed when its panel is replaced while it is open': async (tools) => {
      const { page, expect, assert } = tools;
      await plain(
        page,
        '<div data-fui="dropdown"><button type="button" data-fui="button" popovertarget="more">More</button>' +
          '<div id="more" popover data-part="panel" role="menu"><button type="button" role="menuitem">Copy</button></div></div>',
      );
      await page.evaluate(() => {
        window.told = [];
        document.addEventListener('fui:open-change', ({ detail }) => window.told.push(detail.open));
      });
      const button = page.getByRole('button', { name: 'More' });
      const told = () => page.evaluate(() => window.told);
      await button.click();
      await expect.poll(told).toEqual([true]);
      await page.evaluate(() => {
        const old = document.querySelector('#more');
        old.replaceWith(old.cloneNode(true));
      });
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(button).toBeFocused();
      assert.deepEqual(await told(), [true, false]);
      await button.click();
      await expect(page.getByRole('menuitem')).toBeVisible();
      await expect.poll(told).toEqual([true, false, true]);
    },
  },
  toast: {
    'a finger that holds it can let go after its words have changed': async ({ page, expect }) => {
      if (!inChromium) return;
      const context = await page.context().browser().newContext({ hasTouch: true });
      const other = await context.newPage();
      try {
        await plain(other, region, { origin: new URL(page.url()).origin });
        await notify(other, ['Sending…', { id: 'send' }]);
        const toast = other.locator('[data-fui="toast"]');
        const session = await context.newCDPSession(other);
        const { x, y, width, height } = await toast.locator('[data-part="content"]').boundingBox();
        const [left, top] = [x + width / 2, y + height / 2];
        const touch = (type, by) =>
          session.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: by === undefined ? [] : [{ x: left + by, y: top }],
          });
        // The script for a finger comes a moment later.
        await expect(async () => {
          await touch('touchStart', 0);
          await touch('touchMove', 10);
          await touch('touchMove', 20);
          const held = await toast.getAttribute('data-dragging');
          if (held === null) await touch('touchEnd');
          expect(held).toBe('');
        }).toPass({ timeout: patience });
        await notify(other, ['Sent', { id: 'send' }]);
        await touch('touchMove', 30);
        await touch('touchMove', 12);
        await touch('touchEnd');
        await expect(toast).toContainText('Sent');
        await expect(toast, 'it has gone back to its place').not.toHaveAttribute('data-dragging');
        await expect.poll(() => toast.evaluate(({ style }) => style.translate)).toBe('');
      } finally {
        await context.close();
      }
    },
    'stays as tall as it is when it goes while it grows': async ({ page, expect }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await plain(page, region);
      const seen = await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        const host = document.querySelector('#region');
        notify(host, 'Above', { duration: 0 });
        const growing = notify(host, 'Sending', { duration: 0 });
        const [above, toast] = host.children;
        for (const move of document.getAnimations()) move.finish();
        // So slow that nothing gets anywhere by itself.
        host.style.setProperty('--fui-duration-fast', '60s');
        host.style.setProperty('--fui-duration-slow', '60s');
        toast.style.transitionDuration = '60s';
        growing.update('It says much more now, '.repeat(12), { duration: 0 });
        const growth = toast
          .getAnimations()
          .find(({ effect }) => effect.getKeyframes().some((frame) => 'blockSize' in frame));
        growth.currentTime = growth.effect.getComputedTiming().duration / 10;
        const look = () => [toast.offsetHeight, above.getBoundingClientRect().top];
        const before = look();
        growing();
        return [before, look()];
      });
      const [before, after] = seen;
      expect(Math.abs(after[0] - before[0]), 'its height: ' + seen).toBeLessThan(3);
      expect(Math.abs(after[1] - before[1]), 'the one above: ' + seen).toBeLessThan(3);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    },
    'lets the others go on once one was closed with the mouse': async ({ page, expect }) => {
      await plain(page, region);
      await notify(page, ['One'], ['Two']);
      const host = page.locator('#region');
      await page.getByRole('button', { name: 'Dismiss notification' }).first().click();
      await expect(host.locator('[data-fui="toast"]')).toHaveCount(1);
      await page.mouse.move(5, 5);
      await expect(host, 'nobody looks at them any more').not.toHaveAttribute('data-expanded');
      // Somebody with a keyboard goes on from the next one, and that waits.
      await notify(page, ['Three']);
      const first = page.getByRole('button', { name: 'Dismiss notification' }).first();
      await first.focus();
      await first.press('Enter');
      await expect(host.locator('[data-fui="toast"]')).toHaveCount(1);
      await expect(host.getByRole('button')).toBeFocused();
      await expect(host).toHaveAttribute('data-expanded');
    },
    'says that a message has gone with its region': async ({ page, expect, assert }) => {
      await plain(page, region);
      await notify(page, ['One'], ['Two']);
      await page.evaluate(() => document.querySelector('#region').remove());
      await expect
        .poll(() => gone(page))
        .toEqual([
          ['One', 'program'],
          ['Two', 'program'],
        ]);
      assert.equal(await page.locator('[data-fui="toast"]').count(), 0);
    },
    'a message that comes again keeps the focus on its button': async (tools) => {
      const { page, expect, assert } = tools;
      await plain(page, region);
      await notify(page, ['Saved']);
      const button = page.getByRole('button', { name: 'Dismiss notification' });
      await button.focus();
      await notify(page, ['Saved']);
      await expect(page.locator('[data-fui="toast"]')).toHaveCount(1);
      await expect(button).toBeFocused();
      assert.deepEqual(await gone(page), [['Saved', 'program']]);
    },
    'opens its region again only for what has opened since': async ({ page, expect, assert }) => {
      await plain(page, region + '<div id="other" popover="manual">Other</div>');
      await page.evaluate(() => {
        window.turns = [];
        document
          .querySelector('#region')
          .addEventListener('beforetoggle', ({ newState }) => window.turns.push(newState));
      });
      const turns = () => page.evaluate(() => window.turns);
      await notify(page, ['One'], ['Two']);
      await notify(page, ['Three']);
      assert.deepEqual(await turns(), ['open'], 'a screen reader hears the whole pile again');
      await page.evaluate(() => document.querySelector('#other').showPopover());
      await notify(page, ['Four']);
      assert.deepEqual(await turns(), ['open', 'closed', 'open']);
      // It lies below by now, or it has gone.
      await notify(page, ['Five']);
      await page.evaluate(() => {
        document.querySelector('#other').hidePopover();
        document.querySelector('#other').showPopover();
        document.querySelector('#other').hidePopover();
      });
      await notify(page, ['Six']);
      assert.deepEqual(await turns(), ['open', 'closed', 'open']);
      await expect(page.locator('[data-fui="toast"]').last()).toContainText('Six');
    },
    'is read out in a dialog without a direct notice': async ({ page, expect }) => {
      await withoutNotice(page);
      await plain(page, region + inDialog(''));
      await openDialog(page);
      await listen(page);
      await notify(page, ['Draft saved', { description: 'In the desk' }]);
      await expect.poll(() => heard(page)).toEqual(['Draft saved. In the desk']);
      await notify(page, ['One'], ['Two']);
      await expect.poll(() => heard(page)).toEqual(['Draft saved. In the desk', 'One', 'Two']);
    },
  },
  field: {
    'the words of the page, for each thing that can be wrong': async ({ page, expect }) => {
      const wrong = [
        ['required', 'required', ''],
        ['bad', 'type="number"', '-'],
        ['type', 'type="email"', 'ana'],
        ['pattern', 'pattern="[a-z]+"', 'R2'],
        ['short', 'minlength="4"', 'fog'],
        ['min', 'type="number" min="5"', '4'],
        ['max', 'type="number" max="5"', '6'],
        ['step', 'type="number" step="5"', '7'],
      ];
      const fields = wrong.map(
        ([name, rule]) =>
          `<div data-fui="field"><label for="${name}">${name}</label><input data-fui="input"
            id="${name}" ${rule} data-error-${name}="Own words: ${name}"></div>`,
      );
      await plain(page, `<form>${fields.join('')}<button>Save</button></form>`);
      for (const [name, , text] of wrong) await page.locator('#' + name).pressSequentially(text);
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.locator('[data-part="error"]:visible')).toHaveText(
        wrong.map(([name]) => 'Own words: ' + name),
      );
    },
    'says in a dialog what is wrong, without a direct notice': async ({ page, expect }) => {
      await withoutNotice(page);
      await plain(
        page,
        inDialog(
          '<form data-validate><div data-fui="field"><label for="name">Name</label>' +
            '<input id="name" data-fui="input" required></div><button data-fui="button">Last</button></form>',
        ),
      );
      await openDialog(page);
      await listen(page);
      const field = page.getByRole('textbox', { name: 'Name' });
      await field.fill('A');
      await field.fill('');
      await page.getByRole('button', { name: 'First' }).focus();
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect.poll(async () => (await heard(page)).join()).toMatch(/^Name: ./);
    },
  },
  textarea: {
    'the limit belongs to the description, and what is left is said while typing': async (
      tools,
    ) => {
      const { page, expect, assert } = tools;
      await plain(
        page,
        '<div data-fui="field"><label for="note">Note</label><textarea id="note" data-fui="textarea" maxlength="40" ' +
          `aria-describedby="hint">${'a'.repeat(38)}</textarea><small data-part="hint" id="hint">For the desk.</small>` +
          '<small data-part="count"></small></div>',
      );
      const field = page.getByRole('textbox');
      await expect(field).toHaveAccessibleDescription('For the desk. At most 40 characters');
      const said = page.getByRole('status');
      const quiet = await said.evaluate(async (said) => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return said.textContent;
      });
      assert.equal(quiet, '', 'nobody has typed yet');
      await field.press('End');
      await field.pressSequentially('a');
      await expect(said).toHaveText('Characters left: 1');
      // React writes the attribute again.
      await field.evaluate((field) => field.setAttribute('aria-describedby', 'hint'));
      await expect(field).toHaveAccessibleDescription('For the desk. At most 40 characters');
      await field.evaluate((field) => (field.maxLength = 1000));
      await expect(field).toHaveAccessibleDescription('For the desk. At most 1000 characters');
      await field.evaluate((field) => field.removeAttribute('maxlength'));
      await expect(field).toHaveAccessibleDescription('For the desk.');
    },
  },
  'otp-input': {
    'a key without a name is no fault': async ({ page, assert }) => {
      await plain(
        page,
        '<div data-fui="otp-input"><label for="code">Code</label><div data-part="code"><input data-fui="input" id="code" inputmode="numeric" maxlength="6"></div></div>',
      );
      const errors = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      // Chrome sends one when it fills in a field.
      await send(page.locator('#code'), 'keydown', { kind: 'Event' });
      await wait(page, 0);
      assert.deepEqual(errors, []);
    },
    'a code of figures takes nothing else': async ({ page, expect, assert }) => {
      const code = (mode) =>
        `<div data-fui="otp-input"><label for="${mode}">${mode}</label><div data-part="code">` +
        `<input data-fui="input" id="${mode}" inputmode="${mode}" maxlength="6" size="6"></div></div>`;
      await plain(page, code('numeric') + code('text'));
      await page.evaluate(() => {
        window.codes = [];
        document.addEventListener('fui:complete', ({ detail }) => window.codes.push(detail.code));
        window.paste = (text) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData('text', text);
          const event = { clipboardData, bubbles: true, cancelable: true };
          document.activeElement.dispatchEvent(new ClipboardEvent('paste', event));
        };
      });
      const field = page.locator('#numeric');
      await field.pressSequentially('12a3b');
      await expect(field).toHaveValue('123');
      await field.pressSequentially('456');
      await expect(field).toHaveValue('123456');
      // A full code has no room, so the figure at the caret is selected. A letter leaves it alone.
      await field.evaluate((input) => input.setSelectionRange(0, 0));
      await page.keyboard.type('x');
      await expect(field).toHaveValue('123456');
      await page.keyboard.type('9');
      await expect(field).toHaveValue('923456');
      await field.fill('');
      await page.evaluate(() => window.paste('Your code: 654-321.'));
      await expect(field).toHaveValue('654321');
      await page.evaluate(() => window.paste('none'));
      await expect(field).toHaveValue('654321');
      // The figures of an Arabic keyboard, and the wide ones of a Japanese one.
      await field.fill('');
      await page.keyboard.insertText('٠١٢');
      await page.keyboard.insertText('７８９');
      await expect(field).toHaveValue('012789');
      assert.deepEqual(await page.evaluate(() => window.codes), [
        '123456',
        '923456',
        '654321',
        '012789',
      ]);
      // An input method writes letters of its own until it is done.
      if (inChromium) {
        await field.fill('12');
        const session = await page.context().newCDPSession(page);
        await session.send('Input.imeSetComposition', {
          text: 'あ',
          selectionStart: 1,
          selectionEnd: 1,
        });
        await session.send('Input.insertText', { text: 'あ' });
        await expect(field).toHaveValue('12');
      }
      const any = page.locator('#text');
      await any.pressSequentially('a1-B2');
      await expect(any).toHaveValue('a1-B2');
    },
  },
  gallery: {
    'its bar has its shape from the start': async (tools) => {
      const markup = `<div data-fui="gallery"><ul data-part="items"><li data-part="item">
        <label data-part="select"><input type="checkbox" data-fui="checkbox" aria-label="One" checked></label>
        </li></ul><div data-fui="action-bar" data-part="selection" data-layout="floating" role="group" aria-label="Photographs">
        <p data-part="message">1 selected</p></div></div>`;
      tools.expect(await shapesOf(tools, 'action-bar', markup)).toEqual(['flex']);
    },
  },
  'action-bar': {
    'stays, and keeps the focus, for as long as something is chosen': async ({ page, expect }) => {
      const box = (name) =>
        `<input type="checkbox" data-fui="checkbox" aria-label="${name}" value="${name}">`;
      const bar = (name) =>
        `<div data-fui="action-bar" role="group" aria-label="${name}" data-part="selection">
          <p data-part="message"><span data-part="count">0</span> selected</p><div data-part="actions">
          <button type="button" data-fui="button">${name}</button></div></div>`;
      const orders = (chosen = '') =>
        `<section data-fui="table-frame" ${chosen}><div data-fui="table-scroll"><table data-fui="table" data-selectable aria-label="Orders">
          <thead><tr><th>${box('All')}</th><th>Name</th></tr></thead><tbody><tr><td>${box('One')}</td><td>One</td></tr></tbody></table></div>${bar('Archive')}</section>`;
      await plain(
        page,
        `${orders()}<div data-fui="gallery"><ul data-part="items"><li data-part="item">
          <label data-part="select">${box('Dawn')}</label></li></ul>${bar('Delete')}</div>`,
      );
      for (const [name, action] of [
        ['One', 'Archive'],
        ['Dawn', 'Delete'],
      ]) {
        await page.getByRole('checkbox', { name }).check({ force: true });
        const button = page.getByRole('button', { name: action });
        await expect(button).toBeVisible();
        // In Safari it went and came at the end of every transition.
        const gone = await button.evaluate(async (button) => {
          const heights = [];
          const bar = button.closest('[data-part="selection"]');
          const observer = new ResizeObserver(([one]) => heights.push(one.contentRect.height));
          observer.observe(bar);
          button.focus();
          await new Promise((done) => setTimeout(done, 900));
          observer.disconnect();
          return heights.filter((height) => !height).length;
        });
        expect(gone, 'it is there all the time').toBe(0);
        await expect(button).toBeFocused();
      }
      // Rows that are chosen on another page count as well.
      await plain(page, orders('data-selection-count="3"'));
      await expect(page.getByRole('button', { name: 'Archive' })).toBeVisible();
    },
    'F6 goes to the messages, to the open bars and back': async ({ page, expect }) => {
      const row = (name) =>
        `<tr><td><input type="checkbox" data-fui="checkbox" aria-label="${name}" value="${name}"></td><td>${name}</td></tr>`;
      await plain(
        page,
        region +
          '<section data-fui="table-frame"><div data-fui="table-scroll"><table data-fui="table" data-selectable aria-label="Orders">' +
          '<thead><tr><th><input type="checkbox" data-fui="checkbox" aria-label="All"></th><th>Name</th></tr></thead><tbody>' +
          row('One') +
          row('Two') +
          '</tbody></table></div><div data-fui="action-bar" role="group" aria-label="Orders" data-part="selection">' +
          '<p data-part="message"><span data-part="count">0</span> selected</p><div data-part="actions">' +
          '<button type="button" data-fui="button">Archive</button></div></div></section>' +
          '<form><input name="title" aria-label="Title" value="A"><div data-fui="action-bar" data-show="changes" role="group" aria-label="Changes">' +
          '<p data-part="message">Unsaved</p><div data-part="actions"><button type="reset" data-fui="button">Discard</button></div></div></form>',
      );
      const box = page.getByRole('checkbox', { name: 'Two' });
      const archive = page.getByRole('button', { name: 'Archive' });
      const discard = page.getByRole('button', { name: 'Discard' });
      const press = () => page.keyboard.press('F6');
      await box.focus();
      // While nothing is open the key belongs to the browser, and Firefox goes to its address bar.
      if (inChromium) await press();
      await expect(box, 'nothing is open yet').toBeFocused();
      await page.keyboard.press('Space');
      await expect(archive).toBeVisible();
      const bars = page.locator('[data-fui="action-bar"]');
      await expect(bars.first()).toHaveAttribute('aria-keyshortcuts', 'F6');
      await press();
      await expect(archive).toBeFocused();
      await press();
      await expect(box).toBeFocused();

      const title = page.getByRole('textbox', { name: 'Title' });
      await title.fill('B');
      await expect(discard).toBeVisible();
      await notify(page, ['Archived', { action: { label: 'Undo' } }]);
      await box.focus();
      const undo = page.getByRole('button', { name: 'Undo' });
      for (const stop of [undo, archive, discard, box, undo]) {
        await press();
        await expect(stop).toBeFocused();
      }
      await page.keyboard.press('Enter');
      await expect(box, 'the message has gone').toBeFocused();
      // The app that archives the rows empties the selection, and the button goes with the bar.
      await archive.focus();
      await box.evaluate((input) => {
        input.checked = false;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await expect(page.getByRole('checkbox', { name: 'All' })).toBeFocused();
      // Behind an open dialog nothing can be reached.
      await page.evaluate(() => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button>Inside</button>';
        document.body.append(dialog);
        dialog.showModal();
      });
      // So the key belongs to the browser again.
      if (inChromium) await press();
      await expect(page.getByRole('button', { name: 'Inside' })).toBeFocused();
    },
  },
  table: {
    'all column handles are in place before the first width is read': async ({
      page,
      expect,
      assert,
    }) => {
      await plain(
        page,
        '<section data-fui="table-frame"><div data-fui="table-scroll"><table data-fui="table"><thead><tr>' +
          '<th>Name</th><th>Words</th><th>Date</th><th>State</th></tr></thead></table></div></section>',
      );
      const table = page.getByRole('table');
      const reads = await table.evaluate(async (table) => {
        // A template can be enhanced before the page gives the table a parent.
        const { enhance } = await import('/forma/src/index.js');
        const detached = table.cloneNode(true);
        detached.dataset.resizable = '';
        const dispose = enhance(detached);
        const count = detached.querySelectorAll('[data-part="grip"]').length;
        dispose();
        if (count !== 3) throw Error('Expected three handles before mounting the table');
        const reads = [];
        const { get } = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        for (const head of table.tHead.rows[0].cells)
          Object.defineProperty(head, 'offsetWidth', {
            configurable: true,
            get() {
              const grips = [...table.querySelectorAll('[data-part="grip"]')];
              reads.push([
                grips.length,
                grips.filter((g) => g.hasAttribute('aria-valuenow')).length,
              ]);
              return get.call(head);
            },
          });
        table.dataset.resizable = '';
        await Promise.resolve();
        for (const head of table.tHead.rows[0].cells) delete head.offsetWidth;
        return reads;
      });
      assert.deepEqual(reads, [
        [3, 0],
        [3, 0],
        [3, 0],
      ]);
      const grips = table.getByRole('separator');
      const widths = () =>
        grips.evaluateAll((grips) =>
          grips.every((grip) => {
            const width = grip.parentElement.offsetWidth;
            const room = grip.closest('table').parentElement.clientWidth;
            return (
              Number(grip.getAttribute('aria-valuenow')) === width &&
              Number(grip.getAttribute('aria-valuemax')) === Math.max(width, room) &&
              grip.getAttribute('aria-valuetext') === width + ' px'
            );
          }),
        );
      assert.ok(await widths());
      await grips.first().press('ArrowRight');
      await table
        .locator('thead tr')
        .evaluate((row) => row.insertAdjacentHTML('beforeend', '<th>Notes</th>'));
      await expect(grips).toHaveCount(4);
      assert.ok(await widths());
      const state = table.getByRole('separator', { name: 'State' });
      const before = Number(await state.getAttribute('aria-valuenow'));
      await state.press('ArrowRight');
      await expect(state).toHaveAttribute('aria-valuenow', String(before + 16));
      const header = table.locator('thead tr');
      await header.evaluate((row) => row.lastElementChild.remove());
      await expect(grips).toHaveCount(3);
      await expect(state).toHaveCount(0);
      assert.ok(await widths());
      await header.evaluate((row) => row.append(row.cells[1]));
      await expect(grips).toHaveCount(3);
      await expect(table.getByRole('separator', { name: 'Words' })).toHaveCount(0);
      assert.ok(await widths());
      await state.press('ArrowRight');
      assert.ok(await widths());
      // Removing a wide middle column leaves every other handle in place, but the table fits again.
      const wide = await state.evaluate((grip) => {
        const table = grip.closest('table');
        for (let step = 0; step < 24; step++)
          grip.dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight', shiftKey: true }),
          );
        const overflow = table.offsetWidth > table.parentElement.clientWidth;
        grip.parentElement.remove();
        return overflow;
      });
      assert.ok(wide);
      await expect(grips).toHaveCount(2);
      assert.ok(
        await table.evaluate((table) => table.offsetWidth <= table.parentElement.clientWidth),
      );
      assert.ok(await widths());
    },
    'a column stays as wide as it was let go': async ({ page, assert }) => {
      await plain(
        page,
        '<table data-fui="table" data-resizable><thead><tr><th>Name</th><th>Words</th></tr></thead>' +
          '<tbody><tr><td>Harbor</td><td>1,200</td></tr></tbody></table>',
      );
      const grip = page.getByRole('separator', { name: 'Name' });
      const width = () => grip.evaluate((node) => node.parentElement.offsetWidth);
      const box = await grip.boundingBox();
      const go = (x) => page.mouse.move(box.x + box.width / 2 + x, box.y + box.height / 2);
      await go(0);
      await page.mouse.down();
      await go(40);
      await clearMemory(page);
      await page.mouse.up();
      const before = await width();
      for (const x of [60, 90, 120]) await go(x);
      assert.equal(await width(), before);
    },
    'a column directly in the frame follows every resize in Safari': ({ page, assert }) =>
      inWebKit(page, async (page, origin) => {
        await plain(
          page,
          '<section data-fui="table-frame"><table data-fui="table" data-resizable><thead><tr>' +
            '<th>Name</th><th>Words</th><th>Date</th><th>State</th></tr></thead></table></section>',
          { origin },
        );
        const grip = page.getByRole('separator', { name: 'Name' });
        const width = () => grip.evaluate((el) => el.parentElement.offsetWidth);
        const start = await width();
        for (const step of [1, 2]) {
          await grip.press('ArrowRight');
          assert.equal(await width(), start + 16 * step);
        }
      }),
    'all of a long table is chosen as fast in Safari': ({ page, assert }) =>
      inWebKit(page, async (page, origin) => {
        /** The middle of six presses on the box for all rows. The first ones warm up. */
        const time = async (rows) => {
          await plain(page, chosenRows(rows), { origin });
          return page.getByRole('checkbox', { name: 'All' }).evaluate((all) => {
            const press = () => {
              const start = performance.now();
              all.click();
              document.body.getBoundingClientRect();
              return performance.now() - start;
            };
            press();
            press();
            return Array.from({ length: 6 }, press).sort((a, b) => a - b)[3];
          });
        };
        const few = await time(200);
        const many = await time(2000);
        // Ten times the rows. When each box looked through the whole table it was fifty times the work.
        assert.ok(many < few * 20, `200 rows take ${few} ms and 2000 take ${many} ms`);
      }),
    'the bar for chosen rows shows in Safari, with scripts and without': ({ page, expect }) =>
      inWebKit(page, async (page, origin) => {
        const follows = async (page) => {
          const row = page.getByRole('checkbox', { name: 'Order 1' });
          const bar = page.locator('[data-part="selection"]');
          const tool = page.locator('[data-part="toolbar"] button');
          for (const chosen of [true, false, true]) {
            await row.setChecked(chosen);
            await expect(bar).toHaveCSS('visibility', chosen ? 'visible' : 'hidden');
            await expect(bar).toHaveCSS('opacity', chosen ? '1' : '0');
            await expect(tool).toHaveCSS('visibility', chosen ? 'hidden' : 'visible');
          }
        };
        await plain(page, chosenRows(3), { origin });
        await follows(page);
        await silent(page, chosenRows(3), follows);
      }),
    'a second finger does not change the width that the first one sets': async (tools) => {
      const { page, assert } = tools;
      await plain(
        page,
        '<table data-fui="table" data-resizable><thead><tr><th>Name</th><th>Words</th><th>State</th></tr></thead>' +
          '<tbody><tr><td>One</td><td>2</td><td>Live</td></tr></tbody></table>',
      );
      const grip = page.locator('[data-part="grip"]').first();
      const [first, second] = await grip.evaluate((grip) => {
        grip.setPointerCapture = () => {};
        const { left, top } = grip.getBoundingClientRect();
        const send = (type, pointerId, by) =>
          grip.dispatchEvent(
            new PointerEvent(type, { bubbles: true, pointerId, clientX: left + by, clientY: top }),
          );
        const width = () => grip.parentElement.getBoundingClientRect().width;
        send('pointerdown', 1, 0);
        send('pointermove', 1, 60);
        const first = width();
        send('pointermove', 2, 300);
        send('pointerup', 2, 300);
        const second = width();
        send('pointerup', 1, 60);
        return [first, second];
      });
      assert.equal(second, first);
    },
    'reads its rows again only for what concerns it': async ({ page, expect, assert }) => {
      const names = Array.from({ length: 40 }, (_, at) => 'Row ' + String(at).padStart(2, '0'));
      const cells = (name) =>
        `<td><input type="checkbox" data-fui="checkbox" aria-label="${name}" value="${name}"></td><td>${name}</td>`;
      await plain(
        page,
        '<table data-fui="table" data-selectable data-sortable data-narrow="cards"><caption>Rows</caption>' +
          '<thead><tr><th><input type="checkbox" data-fui="checkbox" aria-label="All"></th><th><button type="button">Name</button></th></tr></thead>' +
          `<tbody>${names.map((name) => `<tr>${cells(name)}</tr>`).join('')}</tbody></table>`,
      );
      const table = page.getByRole('table');
      await page.getByRole('button', { name: 'Name' }).click();
      await expect(page.locator('[aria-sort="ascending"]')).toHaveCount(1);
      const [reads, moved, order] = await table.evaluate(async (table, cells) => {
        const pause = () => new Promise((resolve) => setTimeout(resolve, 20));
        const [body] = table.tBodies;
        // The label of a cell is read each time that the script goes through all of them.
        let reads = 0;
        const { get } = Object.getOwnPropertyDescriptor(HTMLTableRowElement.prototype, 'cells');
        for (const row of body.rows)
          Object.defineProperty(row, 'cells', { get: () => (reads++, get.call(row)) });
        body.rows[3].lastElementChild.textContent = 'Row 03';
        await pause();
        const afterWords = reads;
        let moved = 0;
        const watch = new MutationObserver((records) => {
          for (const { removedNodes } of records) moved += removedNodes.length;
        });
        watch.observe(body, { childList: true });
        // One that comes last and belongs in the middle, and one that belongs at the end.
        const late = document.createElement('tr');
        late.innerHTML = cells.replaceAll('NAME', 'Row 20b');
        body.append(late);
        const first = document.createElement('tr');
        first.innerHTML = cells.replaceAll('NAME', 'Row 99');
        body.prepend(first);
        await pause();
        return [afterWords, moved, [...body.rows].map((row) => row.lastElementChild.textContent)];
      }, cells('NAME'));
      assert.equal(reads, 0, 'new words in one cell');
      assert.deepEqual(order, [...names.slice(0, 21), 'Row 20b', ...names.slice(21), 'Row 99']);
      assert.equal(moved, 2, 'rows that are where they belong stay there');
      // A checkbox that takes the place of another one still counts.
      const all = page.getByRole('checkbox', { name: 'All' });
      await expect(all).toHaveJSProperty('indeterminate', false);
      await table.evaluate((table) => {
        const cell = table.tBodies[0].rows[1].firstElementChild;
        const next = cell.firstElementChild.cloneNode();
        next.setAttribute('checked', '');
        cell.replaceChildren(next);
      });
      await expect(all).toHaveJSProperty('indeterminate', true);
    },
  },
  rating: {
    'the stars up to the chosen one are lit in Safari': ({ page, assert }) =>
      inWebKit(page, async (page, origin) => {
        const star = (value, more = '') =>
          `<label ${more}><input type="radio" name="stars" value="${value}" aria-label="${value} stars"></label>`;
        const stars = (count) =>
          '<fieldset data-fui="rating"><legend>Story</legend><div data-part="stars">' +
          Array.from({ length: count }, (_, index) => star(index + 1)).join('') +
          star(0, 'data-part="clear"') +
          '</div></fieldset>';
        for (const count of [5, 10]) {
          await plain(page, stars(count), { origin });
          for (const chosen of [3, count, 1, 0]) {
            await page
              .getByRole('radio', { name: chosen + ' stars', exact: true })
              .evaluate((one) => {
                one.checked = true;
              });
            const lit = await page
              .locator('label:not([data-part])')
              .evaluateAll(
                (labels) =>
                  labels.filter((one) => getComputedStyle(one).getPropertyValue('--_lit') === '1')
                    .length,
              );
            assert.equal(lit, chosen, `${chosen} of ${count} stars`);
          }
        }
      }),
  },
  switch: {
    'the settings of a row follow it in Safari, with scripts and without': ({ page, expect }) =>
      inWebKit(page, async (page, origin) => {
        const row = (name, more = '') =>
          `<label data-fui="settings-row"><span>${name}</span><input type="radio" data-fui="radio" name="way" aria-label="${name}" ${more}></label>` +
          `<div data-part="options">${name} settings</div>`;
        const follows = async (page) => {
          const options = page.locator('[data-part="options"]');
          await expect(options.nth(0)).toBeVisible();
          await expect(options.nth(1)).toBeHidden();
          await page.getByRole('radio', { name: 'Post' }).check();
          await expect(options.nth(0)).toBeHidden();
          await expect(options.nth(1)).toBeVisible();
        };
        await plain(page, row('Harbor', 'checked') + row('Post'), { origin });
        await follows(page);
        // What a script sets counts as well.
        await page.getByRole('radio', { name: 'Harbor' }).evaluate((one) => {
          one.checked = true;
        });
        await expect(page.locator('[data-part="options"]').nth(1)).toBeHidden();
        await silent(page, row('Harbor', 'checked') + row('Post'), follows);
      }),
  },
  popover: {
    'says that it closed when its panel is replaced while it is open': async (tools) => {
      const { page, expect } = tools;
      await plain(
        page,
        '<div data-fui="popover"><button type="button" data-fui="button" popovertarget="more">More</button>' +
          '<div id="more" popover data-part="panel"><button type="button">Copy</button></div></div>',
      );
      await page.evaluate(() => {
        window.told = [];
        document.addEventListener('fui:open-change', ({ detail }) => window.told.push(detail.open));
      });
      const told = () => page.evaluate(() => window.told);
      const button = page.getByRole('button', { name: 'More' });
      await button.click();
      await expect.poll(told).toEqual([true]);
      await page.getByRole('button', { name: 'Copy' }).focus();
      await page.evaluate(() => {
        const old = document.querySelector('#more');
        old.replaceWith(old.cloneNode(true));
      });
      await expect.poll(told).toEqual([true, false]);
      await expect(button).toBeFocused();
      await button.click();
      await expect.poll(told).toEqual([true, false, true]);
    },
  },
  carousel: {
    'a press that ends beside the slides is over': async ({ page, expect, assert }) => {
      const slide = (name) =>
        `<div data-part="slide"><a href="#${name}">${name}</a><p>Text</p></div>`;
      await plain(
        page,
        '<div data-fui="carousel" aria-label="Places" style="inline-size:20rem"><div data-part="track" tabindex="0">' +
          ['One', 'Two', 'Three'].map(slide).join('') +
          '</div></div><p style="margin-block-start:4rem">Below</p>',
      );
      const track = page.locator('[data-part="track"]');
      const box = await track.boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await expect(track).toHaveAttribute('data-draggable', '');
      await page.mouse.down();
      await page.mouse.move(x, box.y + box.height + 40);
      await page.mouse.up();
      await page.mouse.move(x, y);
      await page.mouse.move(x - 60, y, { steps: 4 });
      await expect(track, 'no button is down').not.toHaveAttribute('data-dragging');
      assert.equal(await track.evaluate((track) => track.scrollLeft), 0);
      // The browser takes a drag away, such as for a menu. The next key on a link is a new press.
      const press = { pointerId: 7, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y };
      await track.evaluate((track) => (track.setPointerCapture = () => {}));
      await send(track, 'pointerdown', { ...press, buttons: 1 });
      await send(track, 'pointermove', { ...press, buttons: 1, clientX: x - 30 });
      await expect(track).toHaveAttribute('data-dragging', '');
      await send(track, 'pointercancel', press);
      await wait(page, 50);
      await page.getByRole('link', { name: 'One' }).press('Enter');
      await expect(page).toHaveURL(/#One$/);
    },
  },
  tooltip: {
    'the mouse that closes a dialog shows no hint': alsoInWebKit(
      async ({ page, origin, expect }) => {
        await plain(
          page,
          `<span data-fui="tooltip"><button type="button" interestfor="tip" aria-describedby="tip"
             data-dialog-open="ask">Rename</button><span role="tooltip" id="tip" popover="hint">Words</span></span>
           <dialog id="ask" data-fui="dialog" aria-label="Rename"><input data-fui="input" aria-label="Name">
             <button type="button" data-dialog-close>Save</button></dialog>`,
          { origin },
        );
        const opener = page.locator('[interestfor]');
        const tip = page.locator('#tip');
        await opener.click();
        await page.getByRole('textbox').fill('Atlantic');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.locator('#ask')).toBeHidden();
        await expect(opener).toBeFocused();
        await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
        await expect(tip).toBeHidden();
        // With a key it does.
        await opener.press('Enter');
        await expect(page.locator('#ask')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(tip).toBeVisible();
      },
    ),
    'a touch that is taken away does not cost the next tap': async ({ page, expect, assert }) => {
      await plain(
        page,
        '<span data-fui="tooltip"><button type="button" data-fui="button" aria-describedby="tip">Save</button>' +
          '<span role="tooltip" popover="hint" id="tip">Keep it</span></span>',
      );
      const button = page.getByRole('button', { name: 'Save' });
      const finger = (pointerId) => ({
        pointerId,
        pointerType: 'touch',
        isPrimary: pointerId === 1,
      });
      const lifted = { kind: 'Event' };
      await send(button, 'pointerdown', finger(1));
      await expect(page.getByRole('tooltip')).toBeVisible();
      assert.equal(await send(button, 'touchend', lifted), true, 'a rest is no press');
      await send(button, 'pointerdown', finger(1));
      await wait(page, 550);
      // The page begins to scroll, so no touchend comes.
      await send(button, 'pointercancel', finger(1));
      await send(button, 'touchcancel', lifted);
      const tap = [
        ['pointerdown', finger(1)],
        ['pointerup', finger(1)],
        ['touchend', lifted],
      ];
      assert.equal((await sendAll(button, tap))[2], false, 'a tap is a press');
      // Two fingers, and both go up at once.
      await page.evaluate(() => document.querySelector('#tip').hidePopover());
      const both = (type) => [1, 2].map((id) => [type, finger(id)]);
      await sendAll(button, [...both('pointerdown'), ...both('pointerup')]);
      await wait(page, 550);
      await expect(page.getByRole('tooltip')).toBeHidden();
    },
  },
  slider: {
    'a second finger leaves the thumb of the first one alone': async ({ page, assert }) => {
      await plain(
        page,
        '<fieldset data-fui="slider" data-range><legend>Price</legend><div data-part="control">' +
          '<input type="range" aria-label="Lowest" value="20"><input type="range" aria-label="Highest" value="80"></div></fieldset>',
      );
      const track = page.locator('[data-part="control"]');
      const values = await track.evaluate((track) => {
        track.setPointerCapture = () => {};
        const { left, top, width, height } = track.getBoundingClientRect();
        const send = (type, pointerId, share) =>
          track.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              pointerId,
              pointerType: 'touch',
              isPrimary: pointerId === 1,
              buttons: type === 'pointerup' ? 0 : 1,
              clientX: left + width * share,
              clientY: top + height / 2,
            }),
          );
        const read = () => [...track.querySelectorAll('input')].map(({ value }) => Number(value));
        send('pointerdown', 1, 0.1);
        const [first] = read();
        send('pointerdown', 2, 0.9);
        send('pointermove', 2, 0.6);
        const second = read();
        send('pointerup', 2, 0.6);
        send('pointermove', 1, 0.3);
        return { first, second, last: read() };
      });
      assert.ok(Math.abs(values.first - 10) < 4);
      assert.equal(values.second[0], values.first, 'the second finger moves nothing of the first');
      assert.ok(Math.abs(values.last[0] - 30) < 4, 'the first one still holds its thumb');
    },
    'a thumb stays where it was let go': alsoInWebKit(async ({ page, origin, assert }) => {
      await plain(
        page,
        '<fieldset data-fui="slider" data-range><legend>Price</legend><div data-part="control">' +
          '<input type="range" aria-label="Lowest" value="20"><input type="range" aria-label="Highest" value="60"></div></fieldset>',
        { origin },
      );
      const track = page.locator('[data-part="control"]');
      const { x, y, width, height } = await track.boundingBox();
      const go = (share) => page.mouse.move(x + width * share, y + height / 2);
      const read = () => track.locator('input').evaluateAll((all) => all.map(({ value }) => value));
      await go(0.9);
      await page.mouse.down();
      await clearMemory(page);
      await page.mouse.up();
      const before = await read();
      assert.equal(before[0], '20');
      assert.ok(before[1] > 85);
      for (const share of [0.8, 0.6, 0.4]) await go(share);
      assert.deepEqual(await read(), before);
    }),
  },
  'filter-bar': {
    'the clear button of one field leaves the others alone': async ({ page, expect }) => {
      await plain(
        page,
        '<form data-fui="filter-bar"><span data-fui="input-group" data-clearable><input data-fui="input" name="q" aria-label="Title" value="map"></span>' +
          '<select data-fui="select" name="status" aria-label="Status"><option value="">All</option><option selected>Live</option></select>' +
          '<button type="button" data-part="clear" hidden>All filters</button></form>',
      );
      await page.evaluate(() =>
        addEventListener('fui:filter-change', (event) => event.preventDefault()),
      );
      const group = page.locator('[data-fui="input-group"]');
      await group.locator('[data-part="clear"]').click();
      await expect(page.getByRole('textbox')).toHaveValue('');
      await expect(page.getByRole('combobox')).toHaveValue('Live');
      await page.getByRole('button', { name: 'All filters' }).click();
      await expect(page.getByRole('combobox')).toHaveValue('');
      await expect(group.locator('[data-part="clear"]'), 'it keeps its place').toBeAttached();
      await expect(group.locator('[data-part="clear"]')).toHaveJSProperty('hidden', false);
    },
    'waits for the end of a word that an input method writes': async ({ page, expect, assert }) => {
      if (!inChromium) return;
      await plain(
        page,
        '<form data-fui="filter-bar" data-auto-submit><input type="search" name="q" aria-label="Find"></form>',
      );
      await page.evaluate(() => {
        window.asked = [];
        document.addEventListener('submit', (event) => {
          event.preventDefault();
          window.asked.push(new FormData(event.target).get('q'));
        });
      });
      const field = page.getByRole('searchbox');
      await field.focus();
      const session = await page.context().newCDPSession(page);
      const half = { text: 'に', selectionStart: 1, selectionEnd: 1 };
      await session.send('Input.imeSetComposition', half);
      await wait(page, 500);
      assert.deepEqual(await page.evaluate(() => window.asked), [], 'half a word');
      await session.send('Input.insertText', { text: '日本' });
      await expect.poll(() => page.evaluate(() => window.asked)).toEqual(['日本']);
    },
  },
  navbar: {
    'leaves an Escape to what has used it': async ({ page, expect }) => {
      await plain(
        page,
        '<nav data-fui="navbar" aria-label="Main"><button type="button" data-part="trigger" aria-expanded="false" aria-controls="links">Menu</button>' +
          '<div data-part="links" id="links"><input aria-label="Find"></div></nav>',
      );
      await page.setViewportSize({ width: 400, height: 700 });
      const button = page.getByRole('button', { name: 'Menu' });
      await button.click();
      const field = page.getByRole('textbox');
      await field.focus();
      await send(field, 'keydown', composed);
      await expect(button, 'an input method has used it').toHaveAttribute('aria-expanded', 'true');
      await field.evaluate((field) =>
        field.addEventListener('keydown', (event) => event.preventDefault(), { once: true }),
      );
      await page.keyboard.press('Escape');
      await expect(button, 'a list of the field has used it').toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await page.keyboard.press('Escape');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
    },
  },
  sidebar: {
    'leaves an Escape to an input method': async ({ page, expect }) => {
      await page.setViewportSize({ width: 400, height: 700 });
      await plain(
        page,
        '<div data-fui="sidebar"><aside data-part="panel" id="panel"><nav aria-label="Main"><input aria-label="Find"><a href="#a">One</a></nav></aside>' +
          '<div data-part="content"><button type="button" data-sidebar-toggle>Menu</button></div></div>',
      );
      const root = page.locator('[data-fui="sidebar"]');
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(root).toHaveAttribute('data-open', '');
      const field = page.getByRole('textbox');
      await field.focus();
      await send(field, 'keydown', composed);
      await expect(root).toHaveAttribute('data-open', '');
      await page.keyboard.press('Escape');
      await expect(root).not.toHaveAttribute('data-open');
    },
  },
  'hover-card': {
    'leaves an Escape to an input method': async ({ page, expect }) => {
      await plain(
        page,
        '<p><span data-fui="hover-card" data-open-delay="0"><a href="#a">Ana</a>' +
          '<span popover="manual" data-part="surface">Editor <input aria-label="Note"></span></span></p>',
      );
      await page.keyboard.press('Tab');
      const card = page.locator('[data-part="surface"]');
      await expect(card).toBeVisible();
      const field = page.getByRole('textbox');
      await field.focus();
      await send(field, 'keydown', composed);
      await expect(field).toBeFocused();
      await expect(card).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(card).toBeHidden();
    },
  },
  calendar: {
    'keeps the focus on a day in a shadow root': async ({ page, expect }) => {
      await plain(
        page,
        shadowed(
          '<div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>' +
            '<input data-fui="input" type="date" id="day" value="2026-11-25"></div></div><div data-part="month"></div></div>',
        ),
      );
      await inShadow(page);
      const day = page.locator('button[data-date="2026-11-25"]').first();
      await day.focus();
      await page.locator('#day').evaluate((field) => (field.max = '2027-11-25'));
      await page
        .locator('[data-fui="calendar"]')
        .dispatchEvent('fui:refresh', {}, { strict: true });
      await expect(day).toBeFocused();
    },
    'stays at the month whose prices arrive': async ({ page, expect }) => {
      await plain(
        page,
        '<div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>' +
          '<input data-fui="input" type="date" id="day" value="2027-01-15"></div></div><div data-part="month"></div>' +
          '<ul data-part="day-notes"></ul></div>',
      );
      const root = page.locator('[data-fui="calendar"]');
      const title = page.locator('[data-part="month-title"]');
      await page.locator('[data-part="next"]').click();
      await expect(title).toHaveText('February 2027');
      await root.evaluate((root) => {
        root.querySelector('[data-part="day-notes"]').innerHTML =
          '<li data-date="2027-02-10" data-short="€9">Low season</li>';
        root.dispatchEvent(new Event('fui:refresh'));
      });
      await expect(page.locator('button[data-date="2027-02-10"]')).toContainText('€9');
      await expect(title).toHaveText('February 2027');
      // Another day from the page is still shown.
      await root.evaluate((root) => {
        root.querySelector('input').value = '2027-06-03';
        root.dispatchEvent(new Event('fui:refresh'));
      });
      await expect(title).toHaveText('June 2027');
    },
    'a press on a day that is out of reach leaves the stay as it is': alsoInWebKit(
      async ({ page, origin, expect }) => {
        await plain(
          page,
          '<div data-fui="calendar" data-range="nights" data-min-days="2" data-max-days="12"><div data-part="fields">' +
            '<div><label for="from">From</label><input data-fui="input" type="date" id="from" value="2027-11-10"></div>' +
            '<div><label for="to">To</label><input data-fui="input" type="date" id="to" value="2027-11-14"></div>' +
            '</div><div data-part="month"></div></div>',
          { origin },
        );
        await page.locator('#to').focus();
        // The days are drawn again as the field is left, and Safari leaves it with the press.
        await page.locator('button[data-date="2027-11-27"]').click({ force: true });
        await expect(page.locator('#from')).toHaveValue('2027-11-10');
        await expect(page.locator('#to')).toHaveValue('2027-11-14');
      },
    ),
    'to the page the focus never leaves a picker that opens': alsoInWebKit(
      async ({ page, origin, expect }) => {
        await plain(
          page,
          '<div id="cell"><div data-fui="date-picker"><label for="day">Day</label>' +
            '<input data-fui="input" type="date" id="day" value="2027-11-25"></div></div>',
          { origin },
        );
        await page.evaluate(() => {
          const cell = document.querySelector('#cell');
          window.left = 0;
          cell.addEventListener('focusout', (event) => {
            if (!cell.contains(event.relatedTarget)) window.left++;
          });
        });
        await page.locator('[data-part="calendar-trigger"]').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('button[data-date="2027-11-25"]')).toBeFocused();
        expect(await page.evaluate(() => window.left)).toBe(0);
      },
    ),
    'takes the first press on a day after a form that was not complete': alsoInWebKit(
      async ({ page, origin, expect }) => {
        await plain(
          page,
          '<form><div data-fui="calendar" data-min-days="2"><div data-part="fields">' +
            '<div><label for="from">From</label><input data-fui="input" type="date" id="from" value="2027-02-02"></div>' +
            '<div><label for="to">To</label><input data-fui="input" type="date" id="to" required></div>' +
            '</div><div data-part="month"></div></div><button>Send</button></form>',
          { origin },
        );
        // The browser puts the focus in the field that is missing, and Safari tells nobody.
        await page.getByRole('button', { name: 'Send' }).click();
        await expect(page.locator('#to')).toBeFocused();
        await page.locator('button[data-date="2027-02-09"]').click();
        await expect(page.locator('#to')).toHaveValue('2027-02-09');
      },
    ),
    'writes the years as it writes the days': async ({ page, expect }) => {
      await plain(
        page,
        '<div data-fui="calendar" lang="ar-EG"><div data-part="fields"><div><label for="day">Day</label>' +
          '<input data-fui="input" type="date" id="day" value="2027-01-15"></div></div><div data-part="month"></div></div>',
      );
      await page.locator('[data-part="month-title"]').click();
      await expect(page.locator('[data-unit="year"] [aria-pressed="true"]')).toHaveText('٢٠٢٧');
    },
    'begins at today on a page that has been open for weeks': async ({ page, expect }) => {
      await plain(
        page,
        '<div data-fui="date-picker"><div data-part="fields"><div><label for="day">Day</label>' +
          '<input data-fui="input" type="date" id="day"></div></div></div>',
      );
      await page.evaluate(() => {
        const Real = Date;
        const now = () => Real.UTC(2031, 4, 20, 12);
        window.Date = class extends Real {
          constructor(...parts) {
            super(...(parts.length ? parts : [now()]));
          }
          static now = now;
        };
      });
      await page.locator('[data-part="calendar-trigger"]').click();
      await expect(page.locator('button[data-date="2031-05-20"]')).toBeFocused();
    },
  },
  'time-picker': {
    'a night shift goes on after midnight': async ({ page, expect }) => {
      const field = (id, more = '') =>
        `<div data-fui="time-picker" data-format="iso"><div data-part="fields"><div><label for="${id}">${id}</label>` +
        `<input data-fui="input" type="time" id="${id}" min="22:00" max="06:00" value="02:00" ${more}></div></div></div>`;
      await plain(page, field('Shift') + field('Break', 'step="1800"'));
      const [shift, pause] = await page.locator('[data-fui="time-picker"]').all();
      await shift.locator('[data-part="calendar-trigger"]').click();
      await shift.locator('[data-unit="minute"]').getByText('30', { exact: true }).click();
      await expect(page.locator('#Shift')).toHaveValue('02:30');
      await page.keyboard.press('Escape');
      await pause.locator('[data-part="calendar-trigger"]').click();
      await expect(pause.getByRole('button', { name: '02:00', exact: true })).toBeFocused();
    },
  },
  'phone-input': {
    'reads the figures of every script': async ({ page, expect }) => {
      await plain(
        page,
        '<form><div data-fui="phone-input" data-country="IN"><input data-fui="input" type="tel" name="phone" aria-label="Phone"></div></form>',
      );
      const phone = page.getByRole('textbox', { name: 'Phone' });
      for (const text of ['९८७६५४३२१०', '৯৮৭৬৫৪৩২১০', '٩٨٧٦٥٤٣٢١٠', '９８７６５４３２１０']) {
        await phone.fill(text);
        await phone.blur();
        await expect(phone).toHaveValue('98765 43210');
        await expect
          .poll(() => page.evaluate(() => new FormData(document.forms[0]).get('phone')))
          .toBe('+919876543210');
        await phone.fill('');
      }
      // Bold and other figures that people copy from a profile. They follow each other without a gap.
      await page.locator('[data-fui="phone-input"]').evaluate((root) => {
        const figures = [...'9876543210'].map(Number);
        const from = (zero) => String.fromCodePoint(...figures.map((figure) => zero + figure));
        root.dataset.bold = [0x1d7ce, 0x1d7d8, 0x1d7e2, 0x1d7ec, 0x1d7f6].map(from).join();
      });
      const bold = await page.locator('[data-fui="phone-input"]').getAttribute('data-bold');
      for (const text of bold.split(',')) {
        await phone.fill(text);
        await phone.blur();
        await expect(phone).toHaveValue('98765 43210');
        await phone.fill('');
      }
    },
  },
  'file-upload': {
    'takes every file where the page accepts all of them': async ({ page, expect }) => {
      await plain(
        page,
        '<div data-fui="file-upload"><div data-part="dropzone"><label for="files">Choose</label>' +
          '<input type="file" id="files" accept="*/*" multiple></div><ul data-part="files"></ul>' +
          '<small data-part="status" role="status"></small></div>',
      );
      await page.locator('#files').setInputFiles([
        { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('a') },
        { name: 'plan.unknown', mimeType: '', buffer: Buffer.from('b') },
      ]);
      await expect(page.locator('[data-part="files"] > li')).toHaveCount(2);
    },
  },
  checkbox: {
    'a fieldset that is off leaves what the box for all of them shows': async (tools) => {
      const { page, assert } = tools;
      const box = (name, rest = '') =>
        `<label data-fui="checkbox"><input type="checkbox" ${rest}>${name}</label>`;
      await plain(
        page,
        '<form><fieldset id="around"><div data-fui="checkbox-group" role="group" aria-label="All of them">' +
          box('All', 'data-select-all') +
          box('One', 'checked') +
          '<fieldset id="inner">' +
          box('Two') +
          '</fieldset></div></fieldset></form>',
      );
      const all = page.getByRole('checkbox', { name: 'All' });
      const shows = () =>
        all.evaluate(async (all) => {
          await new Promise((resolve) => setTimeout(resolve));
          return all.checked ? 'on' : all.indeterminate ? 'mixed' : 'off';
        });
      const turn = (id, off) =>
        page.evaluate(([id, off]) => (document.querySelector(id).disabled = off), [id, off]);
      assert.equal(await shows(), 'mixed');
      await turn('#around', true);
      assert.equal(await shows(), 'mixed', 'the form is being saved');
      await turn('#around', false);
      // One that nobody can turn on does not hold back the others.
      await turn('#inner', true);
      assert.equal(await shows(), 'on');
      await all.click();
      assert.equal(await shows(), 'off');
      await all.click();
      assert.equal(await shows(), 'on');
      await turn('#inner', false);
      assert.equal(await shows(), 'mixed');
    },
  },
  composer: {
    'the focus goes with the button that takes its place in a shadow root': async (tools) => {
      const { page, expect } = tools;
      await plain(
        page,
        shadowed(
          '<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>' +
            '<button type="submit">Send</button><button type="button" data-part="stop" hidden>Stop</button></form>',
        ),
      );
      await inShadow(page);
      await page.getByRole('button', { name: 'Send' }).focus();
      await page.locator('form').evaluate((form) => form.setAttribute('data-busy', ''));
      await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused();
    },
    'no list for a sign that comes after the caret': async ({ page, expect }) => {
      await plain(
        page,
        '<form data-fui="composer"><textarea data-part="message" aria-label="Note"></textarea>' +
          '<datalist data-mention="@"><option value="Ana"></option></datalist></form>',
      );
      const input = page.getByRole('textbox');
      const list = page.getByRole('listbox');
      await input.pressSequentially('@');
      await expect(list).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(list).toBeHidden();
      await input.evaluate((input) => input.setSelectionRange(0, 0));
      await page.keyboard.press('Delete');
      await page.keyboard.type('@');
      await expect(list).toBeVisible();
      await input.evaluate((input) => {
        input.setSelectionRange(0, 0);
        input.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      await expect(list).toBeHidden();
    },
  },
  dialog: {
    'one that is open in another goes on when the page closes that one': alsoInWebKit(
      async ({ page, origin, expect }) => {
        for (const layout of ['', 'data-layout="sheet" closedby="any"']) {
          await plain(
            page,
            `<button type="button" data-dialog-open="outer">Order</button>
             <dialog data-fui="dialog" ${layout} id="outer" aria-label="Order">
               <button type="button" data-dialog-open="inner">Discount</button>
               <dialog data-fui="dialog" closedby="any" id="inner" aria-label="Discount">
                 <label>Code <input data-fui="input"></label></dialog></dialog>`,
            { origin },
          );
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          await page.getByRole('button', { name: 'Order' }).focus();
          await page.keyboard.press('Enter');
          await page.getByRole('button', { name: 'Discount' }).focus();
          await page.keyboard.press('Enter');
          const [outer, inner] = [page.locator('#outer'), page.locator('#inner')];
          await expect(inner).toBeVisible();
          // Not with a key, so a sheet glides out. Here it needs a minute for that.
          await outer.evaluate((dialog) => {
            dialog.style.setProperty('--fui-motion-duration', '60s');
            dialog.querySelector('dialog').style.setProperty('--fui-motion-duration', '0s');
            return new Promise((done) =>
              setTimeout(() => {
                if (dialog.requestClose) dialog.requestClose();
                else dialog.close();
                done();
              }, 50),
            );
          });
          await inner.getByRole('textbox').click();
          await expect(inner, 'a press in it is no press outside').toBeVisible();
          await outer.evaluate((dialog) => dialog.style.removeProperty('--fui-motion-duration'));
          await page.keyboard.press('Escape');
          await expect(inner).toBeHidden();
          await expect(outer).toHaveJSProperty('open', false);
          await expect(page.getByRole('button', { name: 'Order' })).toBeFocused();
        }
      },
    ),
    'a page can refuse to close it as often as it wants': alsoInWebKit(
      async ({ page, origin, expect }) => {
        const dialog =
          '<dialog id="ask" data-fui="dialog" closedby="any" aria-label="Sure?"><button>Yes</button></dialog>';
        const ask = page.locator('#ask');
        const begin = async (listen) => {
          await plain(page, dialog, { origin });
          await ask.evaluate((dialog) => {
            window.told = [];
            dialog.addEventListener('fui:open-change', ({ detail }) => told.push(detail.open));
          });
          await ask.evaluate(listen);
          await ask.evaluate((dialog) => dialog.showModal());
          await ask.getByRole('button').click();
        };
        await begin((dialog) => {
          for (const type of ['cancel', 'fui:before-open-change'])
            dialog.addEventListener(type, (event) => event.preventDefault());
        });
        for (let time = 1; time <= 4; time++) {
          await page.keyboard.press('Escape');
          await expect(ask, 'Escape ' + time).toBeVisible();
        }
        // One that the page closes by itself is not asked about any more.
        await begin((dialog) => {
          dialog.addEventListener('cancel', () => dialog.close('mine'));
          dialog.addEventListener('fui:before-open-change', ({ detail }) => {
            if (!detail.open) told.push('asked');
          });
        });
        await page.keyboard.press('Escape');
        await expect(ask).toBeHidden();
        await expect.poll(() => page.evaluate(() => window.told.at(-1))).toBe(false);
        expect(await page.evaluate(() => window.told)).not.toContain('asked');
      },
    ),
    'gives the focus back when a page takes it away while it is open': async ({ page, expect }) => {
      for (const opens of ['command="show-modal" commandfor="ask"', 'data-dialog-open="ask"']) {
        await plain(
          page,
          `<button type="button" ${opens}>Ask</button><div id="around">` +
            '<dialog id="ask" data-fui="dialog" aria-label="Sure?"><button autofocus>Yes</button></dialog></div>',
        );
        const opener = page.getByRole('button', { name: 'Ask' });
        await opener.press('Enter');
        await expect(page.getByRole('button', { name: 'Yes' })).toBeFocused();
        const around = await page.evaluateHandle(() => document.querySelector('#around'));
        await around.evaluate((part) => part.remove());
        await expect(opener, opens).toBeFocused();
        // The same dialog can come back, and works as before.
        await around.evaluate((part) => document.body.append(part));
        await expect(page.locator('#ask')).toHaveAttribute('data-mounted');
        await page.evaluate(() => document.querySelector('#ask').close());
        await opener.press('Enter');
        await page.keyboard.press('Escape');
        await expect(opener, opens).toBeFocused();
      }
    },
    'knows a press outside in a document of its own': async ({ page, expect }) => {
      await plain(
        page,
        '<iframe title="Preview" style="inline-size:20rem;block-size:20rem"></iframe>',
      );
      await page.evaluate(async () => {
        const { enhance, whenReady } = await import('/forma/src/index.js');
        const doc = document.querySelector('iframe').contentDocument;
        doc.body.innerHTML =
          '<div data-fui="dropdown"><button type="button" popovertarget="more">More</button>' +
          '<div id="more" popover data-part="panel"><button type="button">Copy</button></div></div>' +
          '<p style="margin-top:12rem">Text</p>';
        window.told = [];
        doc.addEventListener('fui:open-change', ({ detail }) => window.told.push(detail.reason));
        enhance(doc);
        await whenReady();
      });
      const frame = page.frameLocator('iframe');
      const told = () => page.evaluate(() => window.told);
      await frame.getByRole('button', { name: 'More' }).click();
      await expect.poll(told).toEqual(['trigger']);
      await frame.locator('p').click();
      await expect.poll(told).toEqual(['trigger', 'outside']);
      // A key opens it without a transition.
      await frame.getByRole('button', { name: 'More' }).press('Enter');
      await expect.poll(told).toEqual(['trigger', 'outside', 'trigger']);
      await expect(frame.locator('#more')).toHaveAttribute('data-instant', '');
    },
  },
  pillbox: {
    'the search keeps the focus in a shadow root': async ({ page, expect }) => {
      await plain(
        page,
        shadowed(
          '<fieldset data-fui="pillbox"><legend>Tags</legend><div data-part="pills"></div><details>' +
            '<summary data-fui="button">Choose</summary><div data-part="choices">' +
            '<label data-fui="checkbox"><input type="checkbox" value="a">Atlantic</label></div></details></fieldset>',
        ),
      );
      await inShadow(page);
      await page.locator('summary').click();
      const search = page.getByRole('searchbox');
      await search.fill('atl');
      await page.getByRole('checkbox').evaluate((box) => box.click());
      await expect(page.getByRole('checkbox')).toBeChecked();
      await expect(search).toBeFocused();
    },
    'the focus goes on to the next pill, and at last to the button': async ({ page, expect }) => {
      const boxes = ['Atlantic', 'Harbor', 'Tides'].map(
        (name) =>
          `<label data-fui="checkbox"><input type="checkbox" value="${name}" checked>${name}</label>`,
      );
      await plain(
        page,
        '<fieldset data-fui="pillbox"><legend>Tags</legend><div data-part="pills"></div><details>' +
          `<summary data-fui="button">Choose</summary><div data-part="choices">${boxes.join('')}` +
          '</div></details></fieldset>',
      );
      const pill = (name) => page.locator(`[data-part="pills"] button[data-value="${name}"]`);
      await pill('Harbor').focus();
      for (const next of ['Tides', 'Atlantic']) {
        await page.keyboard.press('Enter');
        await expect(pill(next)).toBeFocused();
      }
      await page.keyboard.press('Enter');
      await expect(page.locator('summary')).toBeFocused();
    },
    'nothing listens any more for a list that was replaced while it was open': async (tools) => {
      const { page, expect, assert } = tools;
      await plain(
        page,
        '<fieldset data-fui="pillbox"><legend>Tags</legend><div data-part="pills"></div><details>' +
          '<summary data-fui="button">Choose</summary><div data-part="choices">' +
          '<label data-fui="checkbox"><input type="checkbox" value="a">A</label></div></details></fieldset>',
      );
      const before = await listenersOf(page);
      for (let round = 0; round < 3; round++) {
        await page.locator('summary').click();
        await expect(page.getByRole('searchbox')).toBeFocused();
        await page.evaluate(() => {
          const old = document.querySelector('[data-fui="pillbox"]');
          const next = old.cloneNode(true);
          next.querySelector('details').open = false;
          old.replaceWith(next);
        });
        await expect(page.getByRole('searchbox', { includeHidden: true })).toHaveCount(1);
      }
      assert.equal(await listenersOf(page), before);
    },
  },
};

export const fixture = Object.keys(checks);

/** They are about the behaviors on the page, which are the same in React. */
export default Object.fromEntries(
  Object.entries(checks).map(([id, all]) => [
    id,
    only('HTML', async (tools) => {
      for (const run of Object.values(all)) await run(tools);
    }),
  ]),
);
