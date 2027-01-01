import { selectLanguage, showExample } from '../catalog-browser.mjs';
import { engine } from '../engine.mjs';

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  const section = page.locator('[data-doc-example="' + slug + '"]');
  await showExample(page, slug);
  await example(slug).locator('[data-fui]').first().waitFor({ state: 'attached' });
  await section.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  return example(slug);
}
/** A page on a screen that can be touched. Only there the script for a finger is loaded. */
async function touchable({ page, mode, assert }) {
  const loaded = () =>
    page.evaluate(() => {
      const windows = [
        window,
        ...Array.from(document.querySelectorAll('iframe'), (frame) => frame.contentWindow),
      ];
      return windows
        .flatMap((view) => view.performance.getEntriesByType('resource'))
        .some(({ name }) => /\/swipe\b(?!-list)[^/]*\.js/.test(name));
    });
  assert.equal(await loaded(), false, 'nothing to swipe with a mouse');
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }),
  );
  await page.reload();
  await selectLanguage(page, mode);
}
/** A finger that goes down at the middle of the element, moves and lets go. */
export const swipe = (locator, { x = 0, y = 0, rest = 0 }) =>
  locator.evaluate(
    async (element, { x, y, rest }) => {
      const box = element.getBoundingClientRect();
      const [left, top] = [box.left + box.width / 2, box.top + Math.min(24, box.height / 2)];
      const send = (type, share) => {
        // Not every engine lets a page make a TouchEvent. This is all that is read of one.
        const touch = {
          identifier: 1,
          target: element,
          clientX: left + x * share,
          clientY: top + y * share,
        };
        const touches = type === 'touchend' ? [] : [touch];
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.assign(event, { touches, targetTouches: touches, changedTouches: [touch] });
        element.dispatchEvent(event);
      };
      const wait = (time) => new Promise((done) => setTimeout(done, time));
      send('touchstart', 0);
      for (let step = 1; step <= 8; step++) {
        await wait(16);
        send('touchmove', step / 8);
      }
      await wait(rest);
      send('touchend', 1);
    },
    { x, y, rest },
  );
const still = (locator) =>
  locator.evaluate((element) =>
    Promise.all(
      element
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished.catch(() => {})),
    ),
  );

/** Safari takes a surface away as it closes, whatever its styles say. There it has to be out by then. */
const leavesSlowly = engine !== 'webkit';
export const glide = leavesSlowly ? ['translate', 'display'] : ['outside'];
/** Notes what a surface still changes slowly once it has closed, and whether it was out before that. */
export const noteExit = (surface) =>
  surface.evaluate((element) => {
    element.exit = [];
    element.addEventListener('transitionrun', ({ target, propertyName, pseudoElement }) => {
      if (target === element && !pseudoElement && !element.open) element.exit.push(propertyName);
    });
    const { close } = element;
    element.close = (value) => {
      const { top, right, bottom, left } = element.getBoundingClientRect();
      const inside = top < innerHeight - 1 && left < innerWidth - 1 && bottom > 1 && right > 1;
      if (!inside) element.exit.push('outside');
      close.call(element, value);
    };
  });
export const exitOf = (surface) => surface.evaluate((element) => element.exit.splice(0));
/** What a swipe writes on a surface, and has to take away again. */
const written = (surface) =>
  surface.evaluate(({ style, dataset }) => [
    style.translate,
    style.transitionDuration,
    dataset.dragging,
  ]);

export default {
  dialog: async (tools) => {
    const { page, expect, assert } = tools;
    await variant(tools, 'bottom-sheet');
    await touchable(tools);
    const sheet = await variant(tools, 'bottom-sheet');
    const dialog = sheet.locator('dialog');
    const trigger = sheet.getByRole('button', { name: 'Sort stories' });
    await dialog.evaluate((element) => {
      element.reasons = [];
      element.addEventListener('fui:before-open-change', (event) => {
        element.reasons.push(event.detail.reason);
        if (element.keep) event.preventDefault();
      });
    });
    await noteExit(dialog);

    // A small move goes back, a long one closes, and the focus returns to the button.
    await trigger.click();
    await still(dialog);
    await swipe(dialog, { y: 20, rest: 150 });
    await still(dialog);
    await expect(dialog).toBeVisible();
    assert.deepEqual(await written(dialog), ['', '', undefined]);
    const { height } = await dialog.boundingBox();
    // What takes the finger inside, at once or after a moment, leaves the sheet where it is.
    for (const from of [1, 4]) {
      await dialog.evaluate((element, from) => {
        const piece = document.createElement('p');
        piece.id = 'piece';
        piece.textContent = 'Hold me';
        let moves = 0;
        piece.addEventListener('touchmove', (event) => ++moves >= from && event.preventDefault());
        element.prepend(piece);
      }, from);
      await swipe(dialog.locator('#piece'), { y: height * 0.6, rest: 150 });
      await still(dialog);
      await expect(dialog).toBeVisible();
      assert.deepEqual(await written(dialog), ['', '', undefined], 'taken at move ' + from);
      await dialog.locator('#piece').evaluate((piece) => piece.remove());
    }
    await swipe(dialog, { y: height * 0.6, rest: 150 });
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    const faded = await exitOf(dialog);
    assert.equal(faded.includes('opacity'), leavesSlowly, 'it fades: ' + faded);
    assert.ok(!glide.some((step) => step !== 'display' && faded.includes(step)), 'and stays there');
    await expect.poll(() => written(dialog)).toEqual(['', '', undefined]);

    // With motion it goes on from under the finger to its edge, and takes nothing along.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await trigger.click();
    await still(dialog);
    await swipe(dialog, { y: height * 0.6, rest: 150 });
    await expect(dialog).toBeHidden();
    expect(await exitOf(dialog), 'it glides out').toEqual(expect.arrayContaining(glide));
    await expect.poll(() => written(dialog)).toEqual(['', '', undefined]);

    // On its way it closes at once for who cannot wait, and comes back if the page opens it again.
    for (const again of [false, true]) {
      await trigger.click();
      await still(dialog);
      await dialog.evaluate((element, again) => {
        const act = () =>
          again
            ? element.dispatchEvent(new CustomEvent('fui:set-open', { detail: { open: true } }))
            : element.querySelector('[data-dialog-close]').click();
        const soon = () => requestAnimationFrame(act);
        element.addEventListener('fui:before-open-change', soon, { once: true });
      }, again);
      await swipe(dialog, { y: height * 0.6, rest: 150 });
      if (!again) await expect(dialog).toBeHidden();
      await expect.poll(() => written(dialog)).toEqual(['', '', undefined]);
      await still(dialog);
      assert.equal(await dialog.evaluate((element) => element.open), again);
      const asked = await dialog.evaluate((element) => element.reasons.slice(-2));
      assert.deepEqual(asked, ['trigger', 'swipe'], 'the page is asked once');
    }
    // The frame of an example can end on a part of a pixel.
    await expect(dialog).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Someone who refuses the change keeps the sheet where it was.
    await trigger.click();
    await still(dialog);
    await dialog.evaluate((element) => (element.keep = true));
    await swipe(dialog, { y: height * 0.6, rest: 150 });
    await still(dialog);
    await expect(dialog).toBeVisible();
    assert.deepEqual(await written(dialog), ['', '', undefined]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await dialog.evaluate((element) => (element.keep = false));
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    assert.deepEqual(await dialog.evaluate((element) => element.reasons.slice(-3)), [
      'trigger',
      'swipe',
      'escape',
    ]);

    // The head and the actions stay in view while the content scrolls.
    const long = await variant(tools, 'scrolling-content');
    await page.setViewportSize({ width: 1366, height: 480 });
    await long.getByRole('button', { name: 'Check the credits' }).click();
    const credits = long.locator('dialog');
    const body = credits.locator('[data-part="body"]');
    assert.ok(await body.evaluate((element) => element.scrollHeight > element.clientHeight));
    await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(credits.getByRole('heading')).toBeInViewport({ ratio: 1 });
    await expect(credits.getByRole('button', { name: 'Approve credits' })).toBeInViewport({
      ratio: 1,
    });
    await expect(credits).toHaveAccessibleDescription(/Twelve pictures/);
  },

  popover: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'as-wide-as-its-button');
    const trigger = root.getByRole('button', { name: /Print order/ });
    const panel = root.locator('[data-part="surface"]');
    await trigger.click();
    await expect(panel).toBeVisible();
    await still(root);
    const [button, box] = [await trigger.boundingBox(), await panel.boundingBox()];
    assert.ok(Math.abs(button.width - box.width) < 1, 'as wide as the button');
    assert.ok(Math.abs(button.x - box.x) < 1, 'lined up with its start');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();

    // On a phone the same panel comes from the bottom of its window, which is a frame in HTML.
    await page.setViewportSize({ width: 390, height: 800 });
    await trigger.click();
    await still(panel);
    const room = await panel.evaluate((element) => {
      const { bottom, width } = element.getBoundingClientRect();
      const page = element.ownerDocument.documentElement;
      // The page keeps room for a scrollbar, also where the browser of this check hides it.
      const { width: whole } = page.getBoundingClientRect();
      return { below: page.clientHeight - bottom, width, whole };
    });
    assert.ok(Math.abs(room.below) < 1.5, 'at the bottom: ' + room.below);
    const { width, whole } = room;
    assert.ok(Math.abs(whole - width) < 1.5, `from side to side: ${width} of ${whole}`);
  },

  toast: async (tools) => {
    const { page, expect, assert } = tools;
    await variant(tools, 'undo-in-a-pile');
    await touchable(tools);
    const root = await variant(tools, 'undo-in-a-pile');
    const archive = root.getByRole('button', { name: 'Archive a story' });
    const region = root.locator('[data-fui="toast-region"]');
    const toasts = region.locator('[data-fui="toast"]:not([data-state="closing"])');
    const left = root.locator('[data-left]');
    // This is about the pile and not about the time, which a busy machine can use up on the way.
    await archive.evaluate((button) => (button.dataset.duration = '600000'));
    // Four at once: the messages cover the button of a small preview, and the first one must not end.
    await archive.click();
    await archive.evaluate((button) => {
      for (let count = 0; count < 3; count++) button.click();
    });
    await expect(left).toHaveText('10');
    await expect(toasts, 'three at most').toHaveCount(3);

    // The pile opens for the pointer, so each message can be read and used.
    const spread = () =>
      toasts.evaluateAll((all) => {
        const tops = all.map((node) => node.getBoundingClientRect().top);
        return Math.max(...tops) - Math.min(...tops);
      });
    await page.mouse.move(0, 0);
    await expect(region).not.toHaveAttribute('data-expanded');
    await still(region);
    // The page can lift them over a bar of its own.
    const above = () =>
      region.evaluate((node) => innerHeight - Math.round(node.getBoundingClientRect().bottom));
    assert.equal(await above(), 16);
    await region.evaluate((node) => node.style.setProperty('--fui-toast-offset', '80px'));
    assert.equal(await above(), 80);
    await region.evaluate((node) => node.style.removeProperty('--fui-toast-offset'));
    const closed = await spread();
    await toasts.last().hover();
    await expect(region).toHaveAttribute('data-expanded');
    await still(region);
    assert.ok((await spread()) > closed + 20, 'the pile opens');
    await toasts.last().getByRole('button', { name: 'Undo' }).click();
    await expect(left).toHaveText('11');
    await expect(toasts).toHaveCount(2);
    // They stand at the bottom end, so the side is the edge they came from and not the bottom.
    await still(region);
    await swipe(toasts.last(), { y: 80 });
    await expect(toasts, 'pushed along its edge').toHaveCount(2);
    await swipe(toasts.last(), { x: 240 });
    await expect(toasts, 'pushed out over its edge').toHaveCount(1);
  },

  accordion: async (tools) => {
    const { page, mode, expect, assert } = tools;
    const root = (await variant(tools, 'separate-sections')).locator('[data-fui="accordion"]');
    const sections = root.locator('> details');
    await root.evaluate((element) => {
      element.said = [];
      element.addEventListener('fui:accordion-change', ({ detail }) => element.said.push(detail));
    });
    await sections.nth(1).locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(sections.nth(1)).toHaveAttribute('open');
    await expect(sections.first(), 'they are independent').toHaveAttribute('open');
    await expect
      .poll(() => root.evaluate((element) => element.said.at(-1)?.values))
      .toEqual(mode === 'React' ? ['pictures', 'text'] : ['0', '1']);
    await root.evaluate((element) =>
      element.addEventListener('fui:before-accordion-change', (event) => event.preventDefault(), {
        once: true,
      }),
    );
    await sections.nth(2).locator('summary').click();
    await expect(sections.nth(2), 'refused').not.toHaveAttribute('open');
    await sections.nth(2).locator('summary').click();
    await expect(sections.nth(2)).toHaveAttribute('open');
    await sections.nth(2).evaluate((element) => {
      element.open = false;
      element.dataset.disabled = '';
    });
    // It takes no pointer, so the click has to go to its place on the page and not to the element.
    await sections.nth(2).locator('summary').click({ force: true });
    await expect(sections.nth(2), 'disabled').not.toHaveAttribute('open');
    assert.equal(await root.getAttribute('data-fui'), 'accordion');
  },

  carousel: async (tools) => {
    const { page, expect, assert } = tools;
    const row = (await variant(tools, 'several-at-once')).locator('[data-fui="carousel"]');
    const next = row.getByRole('button', { name: 'Next slide' });
    const position = row.locator('[data-part="position"]');
    await expect(position).toHaveText('1–3 / 6');
    // A step is a page, and the last page is full.
    await next.click();
    await expect(position).toHaveText('4–6 / 6');
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    const whole = await row.locator('[data-part="track"]').evaluate((track) => {
      const frame = track.getBoundingClientRect();
      return [...track.children].filter((slide) => {
        const box = slide.getBoundingClientRect();
        return box.left >= frame.left - 1 && box.right <= frame.right + 1;
      }).length;
    });
    assert.equal(whole, 3, 'three whole slides');

    const pictures = (await variant(tools, 'thumbnails')).locator('[data-fui="carousel"]');
    await pictures.evaluate((element) => {
      element.said = [];
      element.addEventListener('fui:slide-change', ({ detail }) => element.said.push(detail.index));
    });
    const third = pictures.getByRole('button', { name: /^Slide 3/ });
    const top = await page.evaluate(() => scrollY);
    await third.click();
    await expect(third).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => pictures.evaluate((element) => element.said.at(-1))).toBe(2);
    assert.equal(await page.evaluate(() => scrollY), top, 'the page stays where it is');
    await pictures.evaluate((element) =>
      element.dispatchEvent(new CustomEvent('fui:set-slide', { detail: { index: 0 } })),
    );
    await expect(pictures.getByRole('button', { name: /^Slide 1/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  },

  progress: async (tools) => {
    const { mode, expect, assert } = tools;
    const ring = (await variant(tools, 'ring')).locator('progress');
    await expect(ring).toHaveAccessibleName('Uploading 18 pictures');
    const share = () =>
      ring.evaluate((element) => element.style.getPropertyValue('--fui-progress-value').trim());
    assert.equal(await share(), '0.64');
    // In React the value is a prop, and the ring follows that one.
    if (mode === 'HTML') {
      await ring.evaluate((element) => (element.value = 0.9));
      await expect.poll(share).toBe('0.9');
    }
    const steps = (await variant(tools, 'steps')).locator('progress');
    await expect(steps).toHaveAccessibleName('Checks before print');
    await expect(steps).toHaveJSProperty('position', 0.6);
  },

  card: async (tools) => {
    const { expect, assert } = tools;
    const card = (await variant(tools, 'one-link')).locator('[data-fui="card"]');
    // The whole card belongs to its one link, down to the corner of the picture.
    const hits = await card.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const link = element.querySelector('[data-part="link"]');
      return [
        [box.left + 20, box.top + 20],
        [box.right - 20, box.bottom - 12],
      ].map(([x, y]) => element.getRootNode().elementFromPoint(x, y) === link);
    });
    assert.deepEqual(hits, [true, true]);
    await expect(card.getByRole('link')).toHaveCount(1);
    await expect(card.getByRole('link')).toHaveAccessibleName('Harbor notes');
  },

  callout: async (tools) => {
    const { expect, assert } = tools;
    // At the end of the row, on the middle of the text, and under it where there is no room.
    const rows = (await variant(tools, 'actions-in-the-row')).locator('[data-fui="callout"]');
    const places = (width) =>
      rows.evaluateAll((all, width) => {
        return all.map((element) => {
          element.style.inlineSize = width;
          const box = (part) => element.querySelector(part).getBoundingClientRect();
          const button = box('[data-fui="button"]');
          const first = box('[data-part="heading"]');
          const last = element.querySelector('[data-part="body"]')
            ? box('[data-part="body"]')
            : first;
          return {
            beside: button.left > last.right - 1,
            under: button.top > last.bottom,
            off: Math.abs(button.top + button.bottom - first.top - last.bottom) / 2,
          };
        });
      }, width);
    for (const { beside, off } of await places('36rem'))
      assert.ok(beside && off < 1, 'beside the text, off its middle by ' + off);
    assert.ok(
      (await places('20rem')).every(({ under }) => under),
      'under the text',
    );

    const note = (await variant(tools, 'dismiss-and-act')).locator('[data-fui="callout"]');
    const dismiss = note.getByRole('button', { name: 'Dismiss' });
    await note.evaluate((element) =>
      element.addEventListener('fui:dismiss', (event) => event.preventDefault(), { once: true }),
    );
    await dismiss.click();
    await expect(note, 'refused').toBeVisible();
    await dismiss.click();
    await expect(note).toBeHidden();
  },

  skeleton: async (tools) => {
    const { expect, assert } = tools;
    const root = await variant(tools, 'nothing-moves');
    const slot = root.locator('[data-slot]');
    const before = await slot.boundingBox();
    await root.getByRole('button', { name: 'Show the text' }).click();
    await expect(slot).toHaveAttribute('aria-busy', 'false');
    const after = await slot.boundingBox();
    assert.ok(Math.abs(before.height - after.height) < 1, 'the text moves nothing');
  },

  resizable: async ({ example, expect }) => {
    const group = example().locator('[data-fui="resizable"]').first();
    const handle = group.locator('> [data-part="handle"]').first();
    // The behavior makes it reachable, and only then does it hear the event.
    await expect(handle).toHaveAttribute('tabindex', '0');
    const count = await group.locator('> [data-part="panel"]').count();
    const sizes = count === 2 ? [40, 60] : [40, ...Array(count - 1).fill(60 / (count - 1))];
    await group.evaluate(
      (element, sizes) =>
        element.dispatchEvent(new CustomEvent('fui:set-sizes', { detail: { sizes } })),
      sizes,
    );
    await expect(handle).toHaveAttribute('aria-valuenow', '40');
  },
};
