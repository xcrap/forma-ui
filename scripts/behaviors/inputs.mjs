import { showExample } from '../catalog-browser.mjs';
import { engine } from '../engine.mjs';
import { checkWhole } from './finish.mjs';

/** How far the thumb is from an option, in place and in width. */
const thumbOffset = (input) => {
  const box = input.closest('label').getBoundingClientRect();
  const track = input.closest('[data-part="track"]');
  const thumb = getComputedStyle(track, '::before');
  const left = track.getBoundingClientRect().left + parseFloat(thumb.left) - track.scrollLeft;
  return Math.abs(left - box.left) + Math.abs(parseFloat(thumb.width) - box.width);
};

const checkedValue = (group) =>
  group.evaluate((node) => node.querySelector('input:checked')?.value ?? null);

/** Counts what a form library or React would hear. */
async function recordEvents(input) {
  await input.evaluate((node) => {
    node.heard = { input: 0, change: 0 };
    for (const type of ['input', 'change']) {
      node.addEventListener(type, () => node.heard[type]++);
    }
  });
  return () => input.evaluate((node) => node.heard);
}

/** Puts a control inside a form of its own and reads what it would submit. */
const inForm = (control) =>
  control.evaluate((node) => {
    const doc = node.ownerDocument;
    let form = doc.getElementById('behavior-form');
    if (!form) {
      form = doc.createElement('form');
      form.id = 'behavior-form';
      form.innerHTML = '<button type="reset">Reset</button>';
      node.after(form);
      for (const field of node.querySelectorAll('input')) field.setAttribute('form', form.id);
    }
    return Object.fromEntries(new FormData(form));
  });

/** A real press: a scripted reset() hides code that reads the fields before they are reset. */
async function resetForm(control) {
  await inForm(control);
  const button = await control.evaluateHandle((node) =>
    node.ownerDocument.querySelector('#behavior-form > button'),
  );
  await button.click();
  return inForm(control);
}

/** Presses a button that Playwright would refuse to click, for as long as asked. */
async function press(page, button, duration = 0) {
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.waitForTimeout(duration);
  await page.mouse.up();
}

/** Variants further down the page mount when they come near the viewport. */
const scrollTo = showExample;

export default {
  async segmented({ page, example, expect, assert }) {
    const group = example().getByRole('group', { name: 'Show stories' });
    const option = (name) => group.getByRole('radio', { name });
    const thumbIsOn = (radio) => expect.poll(() => radio.evaluate(thumbOffset)).toBeLessThan(1);

    await expect(option('All')).toBeChecked();
    await thumbIsOn(option('All'));
    await option('Published').click();
    await expect(option('Published')).toBeChecked();
    await thumbIsOn(option('Published'));
    assert.deepEqual(await inForm(group), { 'story-status': 'published' });

    // Safari gives no focus to a choice that is clicked.
    await option('Published').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(option('Drafts')).toBeFocused();
    await expect(option('Drafts')).toBeChecked();
    await thumbIsOn(option('Drafts'));
    assert.deepEqual(await resetForm(group), { 'story-status': 'all' });
    await thumbIsOn(option('All'));

    await group.evaluate((node) => (node.dir = 'rtl'));
    await option('Drafts').click();
    await thumbIsOn(option('Drafts'));

    // Every pixel of the control picks something, up to the edge of the track.
    const track = group.locator('[data-part="track"]');
    const { width, height } = await track.boundingBox();
    await track.click({ position: { x: 1, y: height / 2 } });
    await expect(option('Published')).toBeChecked();
    await track.click({ position: { x: width - 1, y: height / 2 } });
    await expect(option('All')).toBeChecked();
    await track.click({ position: { x: width / 2, y: 1 } });
    await expect(option('Drafts')).toBeChecked();

    // Where the options do not fit, no word is cut and the choice is in view.
    const widths = () =>
      group.evaluate((node) =>
        Array.from(node.querySelectorAll('label'), (label) => {
          const text = label.querySelector('span');
          return { box: label.clientWidth, needs: text.scrollWidth };
        }),
      );
    const isInView = (radio) =>
      expect
        .poll(() =>
          radio.evaluate((node) => {
            const box = node.closest('label').getBoundingClientRect();
            const view = node.closest('[data-part="track"]').getBoundingClientRect();
            return box.left >= view.left && box.right <= view.right;
          }),
        )
        .toBe(true);
    const fitting = await widths();
    assert.ok(Math.abs(fitting[0].box - fitting[2].box) <= 1, 'options share one width');
    for (const dir of ['ltr', 'rtl']) {
      await group.evaluate((node, value) => {
        node.dir = value;
        node.style.inlineSize = '10rem';
      }, dir);
      for (const { box, needs } of await widths()) assert.ok(box >= needs, 'an option is cut');
      await option('All').check({ force: true });
      await isInView(option('All'));
      await option('Published').check({ force: true });
      await isInView(option('Published'));
      if (dir === 'ltr') await thumbIsOn(option('Published'));
      await resetForm(group);
      await isInView(option('All'));
    }
    await group.evaluate((node) => {
      node.dir = 'ltr';
      node.style.inlineSize = '';
    });

    await group.evaluate((node) => node.setAttribute('aria-invalid', 'true'));
    await expect(track).toHaveCSS('outline-style', 'solid');
    await group.evaluate((node) => node.removeAttribute('aria-invalid'));

    await scrollTo(page, 'unavailable-option');
    const formats = example('unavailable-option').getByRole('group', { name: 'Edition format' });
    await formats.getByRole('radio', { name: 'Audio' }).click({ force: true });
    await expect(formats.getByRole('radio', { name: 'Print' })).toBeChecked();
    await formats.getByRole('radio', { name: 'Web' }).check();
    await formats.getByRole('radio', { name: 'Web' }).focus();
    // Back, because Safari does not go on from the last choice to the first.
    await page.keyboard.press('ArrowLeft');
    await expect(formats.getByRole('radio', { name: 'Print' })).toBeFocused();

    // Without a track nothing scrolls away: what does not fit goes on in the next line.
    await scrollTo(page, 'many-choices');
    const many = example('many-choices').getByRole('group', { name: 'Section' });
    await many.evaluate((node) => (node.style.inlineSize = '14rem'));
    const rows = await many.locator('[data-part="track"]').evaluate((node) => {
      const outer = node.getBoundingClientRect();
      const boxes = Array.from(node.children, (label) => label.getBoundingClientRect());
      return {
        lines: new Set(boxes.map(({ top }) => Math.round(top))).size,
        inside: boxes.every(({ left, right }) => left >= outer.left && right <= outer.right),
        scrolls: node.scrollWidth > node.clientWidth,
      };
    });
    assert.ok(rows.lines > 2, 'It goes on in ' + rows.lines + ' lines');
    assert.ok(rows.inside && !rows.scrolls, 'Every choice is in view');
    const ground = (name) =>
      many
        .locator('label', { hasText: name })
        .evaluate((node) => getComputedStyle(node).backgroundColor);
    const none = await ground('Letters');
    assert.notEqual(await ground('Harbor'), none, 'The choice stands on a ground of its own');
    await many.getByRole('radio', { name: 'Ferries' }).click();
    await many.getByRole('radio', { name: 'Ferries' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(many.getByRole('radio', { name: 'Letters' })).toBeChecked();
    await expect.poll(() => ground('Letters')).not.toBe(none);
    await expect.poll(() => ground('Harbor')).toBe(none);
  },

  async radio({ page, example, expect, assert }) {
    await scrollTo(page, 'picture-tiles');
    const group = example('picture-tiles').getByRole('group', { name: 'Cover of the issue' });
    const tile = (name) =>
      group.locator('[data-part="tile"]').filter({ has: page.locator('label', { hasText: name }) });
    const cover = (name) => group.getByRole('radio', { name, exact: true });
    const framed = (name) =>
      tile(name)
        .locator('[data-part="picture"]')
        .evaluate((node) => getComputedStyle(node).outlineStyle);

    await expect(cover('First light')).toBeChecked();
    assert.equal(await framed('First light'), 'solid');
    assert.equal(await framed('Sunset'), 'none');
    // The picture is as much a target as the name, up to its corner.
    await tile('Sunset').click({ position: { x: 2, y: 2 } });
    await expect(cover('Sunset')).toBeChecked();
    assert.equal(await framed('First light'), 'none');
    await cover('Sunset').focus();
    await page.keyboard.press('ArrowRight');
    await expect(cover('Violet hour')).toBeChecked();
    await expect(cover('Violet hour')).toBeFocused();
    assert.deepEqual(await inForm(group), { cover: 'violet' });
    const heights = await group
      .locator('[data-part="picture"]')
      .evaluateAll((all) => all.map((node) => Math.round(node.getBoundingClientRect().height)));
    assert.equal(new Set(heights).size, 1, 'Pictures of any shape make one row: ' + heights);
  },

  async 'number-input'({ page, example, expect, assert }) {
    const control = example().locator('[data-fui="number-input"]');
    const input = control.getByRole('spinbutton', { name: 'Copies for each shop' });
    const more = control.getByRole('button', { name: 'Increase' });
    const less = control.getByRole('button', { name: 'Decrease' });
    const heard = await recordEvents(input);

    await more.click();
    await expect(input).toHaveValue('45');
    await expect(input).toBeFocused();
    assert.deepEqual(
      await heard(),
      { input: 1, change: 1 },
      'one press is one input and one change',
    );
    await less.click();
    await less.click();
    await expect(input).toHaveValue('35');
    await page.keyboard.press('ArrowUp');
    await expect(input).toHaveValue('40');

    // Holding repeats, and the change waits for the release.
    const before = await heard();
    await more.hover();
    await page.mouse.down();
    await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(60);
    assert.equal((await heard()).change, before.change);
    await page.mouse.up();
    assert.equal((await heard()).change, before.change + 1);
    const settled = await input.inputValue();
    await page.waitForTimeout(200);
    await expect(input).toHaveValue(settled);

    // It stops at the limit by itself, and typing past it says so too.
    await input.fill('190');
    await more.hover();
    await page.mouse.down();
    await expect(input).toHaveValue('200');
    await expect(more).toBeDisabled();
    await page.mouse.up();
    await expect(less).toBeEnabled();
    await input.fill('10');
    await expect(less).toBeDisabled();
    await expect(more).toBeEnabled();
    await input.fill('');
    await more.click();
    await expect(input).toHaveValue('10');

    await input.hover();
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(100);
    await expect(input).toHaveValue('10');

    await resetForm(control);
    await expect(input).toHaveValue('40');
    await expect(less).toBeEnabled();

    // A typed value and the step after it are one change, also once the field is left.
    await input.press('ControlOrMeta+a');
    await input.pressSequentially('50');
    const typed = await heard();
    await more.click();
    await input.blur();
    await expect(input).toHaveValue('55');
    assert.equal((await heard()).change, typed.change + 1, 'one value is one change');

    // A disabled fieldset stops the buttons, even while one is held.
    await control.evaluate((node) => {
      const fieldset = node.ownerDocument.createElement('fieldset');
      node.replaceWith(fieldset);
      fieldset.append(node);
    });
    const setDisabled = (disabled) =>
      control.evaluate((node, value) => (node.parentElement.disabled = value), disabled);
    await more.hover();
    await page.mouse.down();
    await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(60);
    await setDisabled(true);
    const stopped = await input.inputValue();
    await page.waitForTimeout(250);
    await expect(input).toHaveValue(stopped);
    await page.mouse.up();
    await press(page, more);
    await press(page, less, 600);
    await expect(input).toHaveValue(stopped);
    await setDisabled(false);
    await less.click();
    await expect(input).toHaveValue(String(stopped - 5));
    await control.evaluate((node) => node.parentElement.replaceWith(node));

    await input.evaluate((node) => (node.readOnly = true));
    await expect(more).toBeHidden();
    await input.evaluate((node) => {
      node.readOnly = false;
      node.disabled = true;
    });
    await expect(more).toBeDisabled();

    await scrollTo(page, 'with-units');
    const price = example('with-units').getByRole('spinbutton', { name: 'Cover price' });
    await example('with-units').getByRole('button', { name: 'Raise the price' }).click();
    await expect(price).toHaveValue('8');

    // Controls in a prefix or suffix keep their own clicks and focus.
    const addon = example('with-units').locator('[data-part="addon"]').first();
    await addon.evaluate((node) =>
      node.insertAdjacentHTML(
        'beforeend',
        '<button type="button">Tax</button><select aria-label="Currency"><option>EUR</option></select>',
      ),
    );
    await addon.getByRole('button', { name: 'Tax' }).click();
    await expect(price).toHaveValue('8');
    await press(page, addon.getByRole('combobox', { name: 'Currency' }));
    await expect(addon.getByRole('combobox', { name: 'Currency' })).toBeFocused();
    await page.keyboard.press('Escape');
    await addon.evaluate((node) => {
      for (const added of node.querySelectorAll('button, select')) added.remove();
    });

    await scrollTo(page, 'over-the-limit');
    const long = example('over-the-limit');
    await expect(long.getByRole('button', { name: 'Longer' })).toBeDisabled();
    await long.getByRole('button', { name: 'Shorter' }).click();
    await expect(long.getByRole('spinbutton')).toHaveValue('1800');
  },

  async 'password-input'({ page, example, expect, assert }) {
    const control = example().locator('[data-fui="password-input"]');
    const input = control.locator('input');
    const toggle = control.getByRole('button', { name: 'Show password' });
    const items = control.getByRole('listitem');

    await expect(input).toHaveAttribute('type', 'password');
    await expect(items).toHaveText([/: Not met$/, /: Not met$/, /: Met$/]);
    await input.focus();
    await input.evaluate((node) => node.setSelectionRange(2, 5));
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(input).toHaveAttribute('type', 'text');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('paper-boat');
    assert.deepEqual(
      await input.evaluate((node) => [node.selectionStart, node.selectionEnd]),
      [2, 5],
    );

    // Typing must not hide it again.
    // On a Mac the End key scrolls the page instead.
    await input.evaluate((node) => node.setSelectionRange(99, 99));
    await input.pressSequentially('-1987');
    await expect(input).toHaveAttribute('type', 'text');
    await expect(items).toHaveText([/: Met$/, /: Met$/, /: Met$/]);
    await expect(control.locator('[data-part="status"]')).not.toBeEmpty();
    await expect(control.getByRole('meter')).toHaveAttribute('aria-valuetext', '3 / 3');
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(input).toHaveAttribute('type', 'password');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    // A pattern that does not compile is reported and left out. The others still count.
    const { messages, score } = await items.first().evaluate((node) => {
      const { console, Event } = node.ownerDocument.defaultView;
      const root = node.closest('[data-fui]');
      const field = root.querySelector('input');
      const { error } = console;
      const { pattern } = node.dataset;
      const messages = [];
      console.error = (message) => messages.push(message);
      node.dataset.pattern = '[\\!]';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('input', { bubbles: true }));
      console.error = error;
      node.dataset.pattern = pattern;
      return { messages, score: root.querySelector('meter').getAttribute('aria-valuetext') };
    });
    assert.equal(messages.length, 1, 'an invalid pattern is reported once');
    assert.ok(messages[0].includes('[\\!]'), 'the report names the pattern');
    assert.equal(score, '2 / 2');
    await expect(input).toHaveAccessibleDescription(/At least 12 characters.*A number/);

    await toggle.click();
    await expect(input).toHaveAttribute('type', 'text');
    await resetForm(control);
    await expect(input).toHaveAttribute('type', 'password');
    await expect(input).toHaveValue('paper-boat');
    await expect(items).toHaveText([/: Not met$/, /: Not met$/, /: Met$/]);

    await scrollTo(page, 'sign-in');
    const form = example('sign-in');
    const password = form.locator('[data-fui="password-input"] input');
    await form.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await password.press('Enter');
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue('not-a-real-password');
    await expect(form.getByText('Signed in. The password is hidden again.')).toBeVisible();

    const pressWithCapsLock = (modifierCapsLock) =>
      password.evaluate(
        (node, on) =>
          node.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', modifierCapsLock: on })),
        modifierCapsLock,
      );
    await expect(form.getByText('Caps lock is on')).toBeHidden();
    await pressWithCapsLock(true);
    await expect(form.getByText('Caps lock is on')).toBeVisible();
    await pressWithCapsLock(false);
    await expect(form.getByText('Caps lock is on')).toBeHidden();
  },

  async rating({ page, example, expect, assert }) {
    const group = example().getByRole('group', { name: 'Rate this photograph' });
    const star = (name) => group.getByRole('radio', { name, exact: true });
    const lit = () =>
      group.evaluate(
        (node) =>
          Array.from(node.querySelectorAll('label:not([data-part])')).filter(
            (label) => getComputedStyle(label, '::after').opacity === '1',
          ).length,
      );

    await expect(star('4 stars')).toBeChecked();
    await expect.poll(lit).toBe(4);
    await star('2 stars').hover();
    await expect.poll(lit).toBe(2);
    await star('5 stars').hover();
    await expect.poll(lit).toBe(5);
    await page.mouse.move(0, 0);
    await expect.poll(lit).toBe(4);
    assert.equal(await checkedValue(group), '4', 'a preview must not rate');

    await star('2 stars').click();
    await page.mouse.move(0, 0);
    await expect.poll(lit).toBe(2);
    assert.deepEqual(await inForm(group), { 'photograph-rating': '2' });
    await star('2 stars').focus();
    await page.keyboard.press('ArrowRight');
    await expect(star('3 stars')).toBeFocused();
    await expect(star('3 stars')).toBeChecked();

    await star('No rating').click();
    await page.mouse.move(0, 0);
    await expect.poll(lit).toBe(0);
    assert.deepEqual(await inForm(group), { 'photograph-rating': '' });
    // With nothing to clear, the empty choice is out of the pointer's reach.
    await group.evaluate((node) => (node.querySelector('input:checked').checked = false));
    await press(page, group.locator('[data-part="clear"]'));
    assert.equal(await checkedValue(group), null, 'an invisible choice was clicked');
    await resetForm(group);
    await expect.poll(lit).toBe(4);

    await scrollTo(page, 'average-score');
    await expect(
      example('average-score').getByRole('img', { name: '4.6 out of 5 stars' }),
    ).toBeVisible();

    await scrollTo(page, 'reader-feedback');
    const form = example('reader-feedback');
    const guide = form.getByRole('group', { name: 'How was the island guide?' });
    await expect(guide.getByRole('radio')).toHaveCount(5);
    await form.getByRole('button', { name: 'Send feedback' }).click();
    await expect(form.getByText('The rating is required.')).toBeVisible();
    await guide.getByRole('radio', { name: '5 stars' }).check();
    await form.getByRole('button', { name: 'Send feedback' }).click();
    await expect(form.getByText('Sent with a rating of 5.')).toBeVisible();
  },

  async 'button-group'(tools) {
    const { page, example, expect, assert } = tools;
    const corners = (node) => {
      const style = getComputedStyle(node);
      return [
        style.borderStartStartRadius,
        style.borderStartEndRadius,
        style.borderEndEndRadius,
        style.borderEndStartRadius,
      ].map((radius) => (parseFloat(radius) ? 'round' : 'square'));
    };
    const all = Array(4).fill('round');
    const none = Array(4).fill('square');
    const start = ['round', 'square', 'square', 'round'];
    const end = ['square', 'round', 'round', 'square'];

    const actions = example().getByRole('group', { name: 'Story actions' });
    const buttons = actions.getByRole('button');
    const width = (value) => actions.evaluate((node, value) => (node.style.width = value), value);
    await width('8rem');
    await checkWhole(tools, actions, false);
    await actions.evaluate((node) =>
      node.scrollTo({ left: node.scrollWidth, behavior: 'instant' }),
    );
    await width('');
    await checkWhole(tools, actions);
    for (const [index, expected] of [start, none, end].entries()) {
      assert.deepEqual(await buttons.nth(index).evaluate(corners), expected);
    }
    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON()),
    );
    assert.ok(Math.abs(boxes[0].right - boxes[1].left - 1) < 0.1, 'neighbors share one line');

    // Whatever is focused sits above its neighbors, so they cannot cut into the ring.
    await buttons.nth(0).focus();
    await page.keyboard.press('Tab');
    await expect(buttons.nth(1)).toBeFocused();
    const layers = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => Number(getComputedStyle(node).zIndex) || 0),
    );
    assert.ok(layers[1] > layers[0] && layers[1] > layers[2], 'the focused member is on top');

    await actions.evaluate((node) => node.setAttribute('data-orientation', 'vertical'));
    assert.deepEqual(await buttons.first().evaluate(corners), [
      'round',
      'round',
      'square',
      'square',
    ]);
    await actions.evaluate((node) => {
      node.removeAttribute('data-orientation');
      const alone = node.cloneNode();
      alone.id = 'alone';
      alone.append(node.children[0].cloneNode(true));
      node.after(alone);
    });
    assert.deepEqual(await example().locator('#alone > button').evaluate(corners), all);
    await example()
      .locator('#alone')
      .evaluate((node) => node.remove());

    // Wrapped buttons join too, and a closed dialog beside them takes no corner.
    await actions.evaluate((node) => {
      const group = node.cloneNode();
      group.id = 'wrapped';
      for (const button of node.querySelectorAll('button')) {
        const tooltip = node.ownerDocument.createElement('span');
        const trigger = button.cloneNode(true);
        tooltip.dataset.fui = 'tooltip';
        trigger.setAttribute('interestfor', 'nothing');
        tooltip.append(trigger);
        group.append(tooltip);
      }
      group.append(node.ownerDocument.createElement('dialog'));
      node.after(group);
    });
    const wrapped = example().locator('#wrapped');
    for (const [index, expected] of [start, none, end].entries()) {
      assert.deepEqual(await wrapped.getByRole('button').nth(index).evaluate(corners), expected);
    }
    // A long row scrolls inside itself, and brings the focused member into view with its ring.
    await wrapped.evaluate((node) => (node.style.maxInlineSize = '8rem'));
    await wrapped.getByRole('button').first().focus();
    for (const index of [1, 2]) {
      await page.keyboard.press('Tab');
      await expect
        .poll(() =>
          wrapped.evaluate((node, member) => {
            const box = node.querySelectorAll('button')[member].getBoundingClientRect();
            const view = node.getBoundingClientRect();
            return box.left >= view.left && box.right <= view.right;
          }, index),
        )
        .toBe(true);
    }
    await wrapped.evaluate((node) => node.remove());

    await scrollTo(page, 'split-button');
    const split = example('split-button');
    const trigger = split.getByRole('button', { name: 'More ways to publish' });
    const item = split.getByRole('button', { name: 'Schedule for tomorrow' });
    assert.deepEqual(
      await split.getByRole('button', { name: 'Publish', exact: true }).evaluate(corners),
      start,
    );
    assert.deepEqual(await trigger.evaluate(corners), end);
    await split.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(split.getByText('Published to every edition.')).toBeVisible();
    await expect(item).toBeHidden();
    await trigger.click();
    await expect(item).toBeVisible();
    const [menu, last] = await Promise.all([
      split.locator('[data-part="panel"]').boundingBox(),
      trigger.boundingBox(),
    ]);
    assert.ok(
      Math.abs(menu.x + menu.width - last.x - last.width) < 1,
      'the menu lines up with the end',
    );
    await page.keyboard.press('Escape');
    await expect(item).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    await item.click();
    await expect(split.getByText('Scheduled for tomorrow at 08:00.')).toBeVisible();
  },
};
