import { showExample } from '../catalog-browser.mjs';

/*
  Each key is a catalog id. The function runs once in HTML and once in React, on a fresh page.
  example() is the default example, example('slug') a variant, both as a Playwright locator.
*/
const record = (locator, ...types) =>
  locator.evaluate((element, names) => {
    element.log = [];
    for (const name of names)
      element.addEventListener(name, (event) =>
        element.log.push(event.detail?.open === undefined ? name : name + ':' + event.detail.open),
      );
  }, types);
const log = (locator) => locator.evaluate((element) => element.log);
const box = (locator) =>
  locator.evaluate((element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  });
/** Examples further down the page only exist once they are near the screen. */
async function reveal(page, example, slug) {
  const section = page.locator('[data-doc-example="' + slug + '"]');
  await showExample(page, slug);
  await example(slug).waitFor();
  await section.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  return example(slug);
}
const overlap = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export default {
  'alert-dialog': async ({ page, mode, example, expect, assert }) => {
    const root = example().locator('[data-fui="alert-dialog"]').first();
    const dialog = root.locator('dialog');
    const trigger = root.getByRole('button', { name: 'Delete', exact: true });
    const cancel = dialog.getByRole('button', { name: 'Keep draft' });
    await record(root, 'fui:confirm', 'fui:open-change');

    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveRole('alertdialog');
    await expect(dialog).toHaveAccessibleName('Delete “Harbor notes”?');
    await expect(dialog).toHaveAccessibleDescription(/You cannot undo this/);
    await expect(cancel, 'the safe action has focus').toBeFocused();
    const edge = await dialog.boundingBox();
    await page.mouse.click(edge.x + edge.width / 2, edge.y - 12);
    await expect(dialog, 'a click outside does nothing').toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger, 'focus comes back').toBeFocused();
    assert.deepEqual(await log(root), ['fui:open-change:true', 'fui:open-change:false']);

    // Someone who presses Enter twice has not deleted anything.
    await page.keyboard.press('Enter');
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    assert.ok(!(await log(root)).includes('fui:confirm'), 'cancel does not confirm');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Delete draft' }).click();
    await expect(dialog).toBeHidden();
    assert.equal((await log(root)).filter((name) => name === 'fui:confirm').length, 1);
    assert.equal(await dialog.evaluate((element) => element.returnValue), 'confirm');

    // A question inside the question answers only for itself.
    await trigger.click();
    await root.evaluate((element) => {
      const inner = element.cloneNode(true);
      inner.querySelectorAll('[id]').forEach((node) => (node.id = 'inner-' + node.id));
      inner.querySelector('[data-dialog-open]').dataset.dialogOpen = 'inner-delete-draft';
      element.log = [];
      element.querySelector('dialog').append(inner);
    });
    await root.locator('#delete-draft > [data-fui="alert-dialog"] > [data-dialog-open]').click();
    await root.locator('#inner-delete-draft [data-part="confirm"]').click();
    await expect(root.locator('#inner-delete-draft')).toBeHidden();
    await expect(root.locator('#delete-draft'), 'the outer question still waits').toBeVisible();
    // The inner one bubbles through here. The outer one would add a second.
    assert.equal((await log(root)).filter((name) => name === 'fui:confirm').length, 1);
    await page.keyboard.press('Escape');

    const guarded = await reveal(page, example, 'type-the-name');
    const remove = guarded.locator('[data-part="confirm"]');
    const field = guarded.getByRole('textbox');
    await guarded.locator('[data-dialog-open]').click();
    await expect(field).toBeFocused();
    await expect(remove).toBeDisabled();
    await field.fill('Pico');
    await page.keyboard.press('Enter');
    await expect(guarded.locator('dialog'), 'half a name confirms nothing').toBeVisible();
    await field.fill('Pico edition');
    await expect(remove).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect(guarded.locator('dialog')).toBeHidden();
    await guarded.locator('[data-dialog-open]').click();
    await expect(field, 'the name has to be typed every time').toHaveValue('');
    await expect(remove).toBeDisabled();
    // Names come from people: a spare space, and an accent stored as a letter plus a mark.
    await field.evaluate((element) => {
      element.dataset.phrase = ' Sa\u0303o  Jorge ';
    });
    await field.fill('são jorge');
    await expect(remove, 'capital letters matter').toBeDisabled();
    await field.fill('S\u00e3o Jorge');
    await expect(remove).toBeEnabled();
    await page.keyboard.press('Escape');
    if (mode === 'HTML') {
      const early = await guarded.locator('[data-fui="alert-dialog"]').evaluate(async (element) => {
        const copy = element.cloneNode(true);
        copy.querySelectorAll('[id]').forEach((node) => (node.id = 'early-' + node.id));
        copy.querySelector('[data-part="confirm"]').disabled = false;
        element.after(copy);
        // Open before the scripts have seen it.
        copy.querySelector('dialog').showModal();
        await new Promise(requestAnimationFrame);
        const { disabled } = copy.querySelector('[data-part="confirm"]');
        copy.remove();
        return disabled;
      });
      assert.ok(early, 'the guard holds in a dialog that was already open');
    }

    const waiting = await reveal(page, example, 'wait-for-the-server');
    const send = waiting.locator('[data-part="confirm"]');
    await waiting.locator('[data-dialog-open]').click();
    await send.click();
    await expect(send).toHaveAttribute('aria-busy', 'true');
    await expect(waiting.locator('[data-part="cancel"]')).toBeDisabled();
    // Chrome lets a page refuse Escape only once in a row.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(waiting.locator('dialog'), 'the work is not abandoned').toBeVisible();
    await expect(waiting.getByRole('alert')).toContainText('did not answer');
    await expect(waiting.locator('dialog'), 'a failure keeps it open').toBeVisible();
    await expect(send).not.toHaveAttribute('aria-busy');
    await send.click();
    await expect(send).toHaveAttribute('aria-busy', 'true');
    // Someone closes it from outside and asks again before the first answer is in.
    await waiting.locator('dialog').evaluate(async (element) => {
      element.close();
      await Promise.resolve();
      element.showModal();
    });
    await expect(send, 'a new question starts clean').not.toHaveAttribute('aria-busy');
    await expect(waiting.locator('[data-part="cancel"]')).toBeFocused();
    await page.waitForTimeout(1300);
    await expect(waiting.locator('dialog'), 'an old answer closes nothing').toBeVisible();
    await send.click();
    await expect(waiting.getByRole('alert')).toBeHidden();
    await expect(waiting.locator('dialog')).toBeHidden();

    const menu = await reveal(page, example, 'from-a-menu');
    await menu.locator('[popovertarget]').click();
    await menu.getByText('Unpublish story').click();
    await expect(menu.locator('[data-part="cancel"]')).toBeFocused();
    await expect(menu.locator('[data-part="panel"]')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(menu.locator('dialog')).toBeHidden();
    await expect(menu.locator('[popovertarget]'), 'the menu item is gone by now').toBeFocused();
    await menu.locator('[popovertarget]').click();
    await menu.getByText('Unpublish story').click();
    await expect(menu.locator('dialog'), 'it opens a second time').toBeVisible();
  },

  'hover-card': async ({ page, example, expect, assert }) => {
    const root = example().locator('[data-fui="hover-card"]').first();
    const link = root.getByRole('link');
    const card = root.locator('[data-part="surface"]');
    const away = () => page.mouse.move(2, 2);
    await root.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await record(root, 'fui:open-change');

    // Timed inside the page, because a busy machine can hold up a real pointer.
    await link.evaluate(async (element) => {
      const fire = (type) =>
        element.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true }));
      fire('pointerover');
      await new Promise((resolve) => setTimeout(resolve, 150));
      fire('pointerout');
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    assert.deepEqual(await log(root), [], 'passing over opens nothing');

    await link.hover();
    await expect(card).toBeVisible();
    const moved = await card.evaluate(async (element) => {
      const parts = [element, ...element.children];
      const layout = () =>
        parts.map((part) => [part.offsetTop, part.offsetHeight].join()).join(' ');
      const open = layout();
      element.hidePopover();
      const closing = layout();
      const visible = getComputedStyle(element).display !== 'none';
      element.showPopover();
      return visible && closing !== open;
    });
    assert.ok(!moved, 'nothing inside moves while it closes');
    await page.mouse.move(2, 2);
    await expect(card).toBeHidden();
    await root.evaluate((element) => (element.log = []));
    await link.hover();
    await expect(card).toBeVisible();
    assert.ok(!overlap(await box(link), await box(card)), 'the link stays in sight');
    // A slow pointer and a slow machine look the same, so give the crossing time.
    await root.evaluate((element) => (element.dataset.closeDelay = 1500));
    const target = await card.boundingBox();
    await page.mouse.move(target.x + 24, target.y + 24, { steps: 6 });
    await page.waitForTimeout(1800);
    await expect(card, 'it waits for a pointer inside').toBeVisible();
    await root.evaluate((element) => delete element.dataset.closeDelay);
    await away();
    await expect(card).toBeHidden();
    assert.deepEqual(await log(root), ['fui:open-change:true', 'fui:open-change:false']);

    await link.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(card).toBeVisible();
    await expect(link).toHaveAccessibleDescription(/Photo editor, Horta/);
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
    await expect(link).toBeFocused();
    await page.waitForTimeout(600);
    await expect(card, 'it stays closed after Escape').toBeHidden();
    await link.blur();

    await link.dispatchEvent('pointerover', { pointerType: 'touch', bubbles: true });
    await page.waitForTimeout(600);
    await expect(card, 'a tap only follows the link').toBeHidden();

    const above = (await reveal(page, example, 'story-preview')).locator('[data-fui="hover-card"]');
    await above.getByRole('link').hover();
    await expect(above.locator('[data-part="surface"]')).toBeVisible();
    const cover = await box(above.locator('[data-part="surface"]'));
    assert.ok(cover.top >= 0, 'the card is inside the page');
    assert.ok(!overlap(await box(above.getByRole('link')), cover), 'the link stays in sight');

    const credits = await reveal(page, example, 'credit-list');
    const cards = credits.locator('[data-part="surface"]');
    await credits.getByRole('link').first().hover();
    await expect(cards.first()).toBeVisible();
    await credits.getByRole('link').nth(1).hover();
    await expect(cards.nth(1)).toBeVisible();
    await expect(cards.first(), 'one card at a time').toBeHidden();
    await away();
    await expect(cards.nth(1)).toBeHidden();

    // A link that is replaced, as when a name has loaded, still brings its card along.
    const swapped = credits.locator('[data-fui="hover-card"]').first();
    await swapped.evaluate((element) => {
      const old = element.querySelector('a');
      const link = old.cloneNode(true);
      link.textContent = 'Inês Furtado Silveira';
      old.replaceWith(link);
    });
    await swapped.getByRole('link').hover();
    await expect(cards.first()).toBeVisible();
    const [from, to] = [await box(swapped.getByRole('link')), await box(cards.first())];
    assert.ok(Math.abs(to.left - from.right) < 12, 'the card is next to the new link');
  },

  banner: async ({ page, mode, example, expect, assert }) => {
    const plain = example().getByRole('region', { name: 'New issue' });
    const before = await box(plain);
    assert.ok(before.bottom - before.top < 64, 'one line on a wide page');
    await plain.evaluate((element) =>
      element.addEventListener('fui:dismiss', (event) => event.preventDefault(), { once: true }),
    );
    const dismiss = plain.getByRole('button', { name: 'Dismiss the new issue notice' });
    await dismiss.click();
    await expect(plain, 'a prevented event keeps it').toBeVisible();
    await dismiss.focus();
    await page.keyboard.press('Enter');
    await expect(plain).toBeHidden();

    const notice = await reveal(page, example, 'remember-the-choice');
    const strip = notice.locator('[data-fui="banner"]');
    await record(strip, 'fui:dismiss');
    const refused = strip.evaluate(
      (element) =>
        new Promise((resolve) =>
          element.addEventListener(
            'fui:dismiss',
            (event) => setTimeout(() => resolve(event.defaultPrevented)),
            { once: true },
          ),
        ),
    );
    for (let round = 0; round < 2; round += 1) {
      // From the keyboard, because Safari does not focus a button that is clicked.
      await strip.getByRole('button').press('Enter');
      await expect(strip).toBeHidden();
      await expect(
        notice.getByRole('button', { name: 'Show the notice again' }),
        'focus goes on to what comes after the strip',
      ).toBeFocused();
      await notice.getByRole('button', { name: 'Show the notice again' }).click();
      await expect(strip).toBeVisible();
    }
    assert.deepEqual(await log(strip), ['fui:dismiss', 'fui:dismiss']);
    assert.equal(await refused, mode === 'React', 'the hidden prop decides, not the script');
  },

  compare: async ({ page, example, expect, assert }) => {
    const root = (await reveal(page, example, 'overview')).locator('[data-fui="compare"]');
    const range = root.getByRole('slider');
    const value = async (locator = range) => Math.round(Number(await locator.inputValue()));
    const line = (locator) =>
      locator.evaluate((element) => {
        const frame = element.querySelector('[data-part="frame"]').getBoundingClientRect();
        const { x, y, width, height } = element
          .querySelector('[data-part="divider"]')
          .getBoundingClientRect();
        return {
          x: Math.round(((x + width / 2 - frame.x) / frame.width) * 100),
          y: Math.round(((y + height / 2 - frame.y) / frame.height) * 100),
        };
      });
    await range.scrollIntoViewIfNeeded();
    assert.equal((await line(root)).x, 50);

    const area = await root.locator('[data-part="frame"]').boundingBox();
    const at = (part) => [area.x + area.width * part, area.y + area.height * 0.7];
    // Waits until the mouse can reach it. Firefox needs a moment after the page has scrolled.
    await range.hover();
    await page.mouse.move(...at(0.5));
    await page.mouse.down();
    await page.mouse.move(...at(0.25), { steps: 5 });
    await page.mouse.up();
    assert.ok(Math.abs((await value()) - 25) <= 2, 'the value follows the pointer');
    assert.ok(Math.abs((await line(root)).x - 25) <= 2, 'the line is under the pointer');

    const start = await value();
    await range.focus();
    await page.keyboard.press('ArrowRight');
    assert.ok((await value()) > start, 'arrow keys move the line');
    await page.keyboard.press('End');
    await expect(range).toHaveAttribute('aria-valuetext', '100%');
    await page.keyboard.press('Home');
    assert.equal((await line(root)).x, 0);

    await root.evaluate((element) => (element.dir = 'rtl'));
    await page.mouse.click(...at(0.25));
    assert.ok(Math.abs((await value()) - 75) <= 2, 'right to left counts from the right');
    assert.ok(Math.abs((await line(root)).x - 25) <= 2);
    assert.equal(
      await range.evaluate((element) => getComputedStyle(element).touchAction),
      'pan-y',
      'the page scrolls under a finger',
    );

    const tall = (await reveal(page, example, 'top-to-bottom')).locator('[data-fui="compare"]');
    const upright = tall.getByRole('slider');
    await upright.focus();
    assert.equal(await value(upright), 58);
    await page.keyboard.press('ArrowDown');
    assert.equal(await value(upright), 59);
    await page.keyboard.press('PageUp');
    assert.equal(await value(upright), 49);
    assert.equal((await line(tall)).y, 49, 'the line follows the keys');
  },

  kbd: async ({ page, example, expect }) => {
    const bar = await reveal(page, example, 'editor-toolbar');
    const publish = bar.getByRole('button', { name: 'Publish' });
    await expect(publish, 'symbols are read as words').toHaveAccessibleName(
      /^Publish\s+Command\s+Enter$/,
    );
    const comment = bar.getByRole('button', { name: 'Comment' });
    await comment.hover();
    await expect(bar.getByRole('tooltip').filter({ hasText: 'Comment' })).toBeVisible();
    await expect(comment).toHaveAccessibleDescription(/Option\s*Command\s*M/);
  },
};
