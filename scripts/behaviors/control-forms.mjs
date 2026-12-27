import { showExample } from '../catalog-browser.mjs';

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  return example(slug);
}

/** The values a control would send, without a form around the example. */
const values = (root) =>
  root.evaluate((node) =>
    [...node.querySelectorAll('input, select')]
      .filter((input) => input.name && (!/radio|checkbox/.test(input.type) || input.checked))
      .map((input) => input.name + '=' + input.value),
  );

export default {
  field: async (tools) => {
    const { page, expect, assert } = tools;
    const counted = await variant(tools, 'character-count');
    const input = counted.locator('input');
    const count = counted.locator('[data-part="count"] > [aria-hidden]');
    const words = counted.locator('[data-part="count-words"]');
    await expect(count).toHaveText('27/40');
    // Far from the end nothing is read out.
    await expect(words).toBeEmpty();

    // Over the limit no letter is lost. The field says by how much, and is not valid.
    const long = 'The first ferry of the year leaves at dawn';
    await input.fill(long);
    await expect(input).toHaveValue(long);
    await expect(count).toHaveText('42/40');
    await expect(words).toHaveText('Characters over the limit: 2');
    assert.equal(await input.evaluate((node) => node.validity.customError), true);
    await input.press('Backspace');
    await input.press('Backspace');
    await expect(words).toHaveText('Characters left: 0');
    assert.equal(await input.evaluate((node) => node.validity.valid), true);

    // A second click on the label leaves no word of it marked, and the field keeps focus.
    await counted.locator('label').dblclick();
    await expect(input).toBeFocused();
    // Firefox counts what is selected in the field as well.
    assert.equal(
      await input.evaluate(({ ownerDocument: doc, value }) =>
        String(doc.getSelection()).replace(value, ''),
      ),
      '',
    );

    // A column of labels lines the controls up, and gives way where there is no room.
    const column = await variant(tools, 'labels-in-a-column');
    await expect(column.locator('input').first()).toBeVisible();
    const starts = () =>
      column.evaluate((node) =>
        [...node.querySelectorAll('input, textarea, label')].map((part) => {
          const { x, y } = part.getBoundingClientRect();
          return { control: part.localName !== 'label', x: Math.round(x), y };
        }),
      );
    const wide = await starts();
    assert.equal(new Set(wide.filter((part) => part.control).map(({ x }) => x)).size, 1);
    assert.ok(wide[0].x < wide[1].x, 'The label stands beside its control');
    await page.setViewportSize({ width: 375, height: 800 });
    const narrow = await starts();
    assert.equal(new Set(narrow.map(({ x }) => x)).size, 1, 'All start at one line on a phone');
    assert.ok(narrow[0].y < narrow[1].y);
  },

  input: async (tools) => {
    const { expect, assert } = tools;
    const root = await variant(tools, 'checked-address');
    const input = root.locator('input');
    const group = root.locator('[data-fui="input-group"]');
    const clear = root.getByRole('button', { name: /^Clear/ });
    await expect(clear).toBeVisible();
    await expect(group).toHaveAttribute('data-tone', 'success');

    const { width } = await input.boundingBox();
    await clear.click();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    // One focus line surrounds the group, including the space left by the clear button.
    await expect(group).toHaveCSS('outline-offset', '2px');
    await expect(group).toHaveCSS('outline-style', 'solid');
    await expect(input).toHaveCSS('outline-width', '0px');
    await expect(root.locator('[data-part="clear"]')).toBeHidden();
    await expect(root).toContainText('Letters and hyphens.');

    // The answer takes 600 ms. On a busy computer that is over before anyone looks, so it is noted.
    await group.evaluate((node) => {
      new MutationObserver(() => {
        if (node.hasAttribute('data-loading')) node.waited = true;
      }).observe(node, { attributes: true });
    });
    await input.pressSequentially('culture');
    await expect.poll(() => group.evaluate((node) => node.waited)).toBe(true);
    await expect(root).toContainText('Another story has this address.');
    await expect(group).toHaveAttribute('data-tone', 'warning');
    await expect(input).toBeFocused();
    assert.equal((await input.boundingBox()).width, width, 'The signs do not move the text');

    // The line stays outside the field and keeps its color when an error appears.
    const fields = await variant(tools, 'appearances');
    const soft = fields.locator('input[name="soft"]');
    await soft.focus();
    await expect(soft).toHaveCSS('outline-width', '1px');
    await expect(soft).toHaveCSS('outline-offset', '2px');
    await expect(soft).toHaveCSS('box-shadow', 'none');
    await soft.evaluate((node) => node.style.setProperty('--fui-field-focus', '#0f766e'));
    await expect(soft).toHaveCSS('outline-color', 'rgb(15, 118, 110)');
    await soft.evaluate((node) => node.setAttribute('aria-invalid', 'true'));
    await expect(soft).toHaveCSS('outline-color', 'rgb(15, 118, 110)');
    await expect(soft).toHaveCSS('box-shadow', 'none');
    await soft.evaluate((node) => {
      node.removeAttribute('aria-invalid');
      node.style.removeProperty('--fui-field-focus');
    });
    await soft.press('Tab');
    const underline = fields.locator('input[name="underline"]');
    await expect(underline).toBeFocused();
    await expect(underline).toHaveCSS('box-shadow', /inset/);
    const line = await underline.evaluate((node) => getComputedStyle(node).boxShadow);
    await underline.evaluate((node) => node.setAttribute('aria-invalid', 'true'));
    await expect(underline).not.toHaveCSS('box-shadow', line);
    await expect
      .poll(() =>
        underline.evaluate((node) => {
          const style = getComputedStyle(node);
          return style.boxShadow.includes(style.borderBottomColor);
        }),
      )
      .toBe(true);
    await underline.evaluate((node) => node.removeAttribute('aria-invalid'));
  },

  textarea: async (tools) => {
    const { expect, assert } = tools;
    const root = await variant(tools, 'grows-with-its-text');
    const area = root.locator('textarea');
    const height = async () => (await area.boundingBox()).height;
    const before = await height();
    await area.fill(Array(6).fill('One more line').join('\n'));
    assert.ok((await height()) > before, 'It grows with its text');
    await area.fill(Array(40).fill('Line').join('\n'));
    assert.equal(await height(), 192, 'It stops at its greatest height');
    await expect(root.locator('[data-part="count"] > [aria-hidden]')).toHaveText('199/280');
  },

  select: async (tools) => {
    const { page, expect } = tools;
    const root = await variant(tools, 'filters-above-a-list');
    const status = root.locator('[data-fui="select-menu"]').first();
    const button = status.getByRole('button');
    const list = status.getByRole('listbox');
    await expect(button).toContainText('Status');
    await expect(button).toContainText('In review');
    await expect(button).toHaveAttribute('data-active', '');

    // A short list has no search field. The letters find an option, and the empty one resets.
    await button.press('Enter');
    await expect(list).toBeVisible();
    await expect(status.locator('input')).toBeHidden();
    await page.keyboard.type('pu');
    await page.keyboard.press('Enter');
    await expect(status.locator('select')).toHaveValue('published');
    await expect(button).toBeFocused();
    await button.press('Enter');
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(status.locator('select')).toHaveValue('');
    await expect(button).toContainText('All');
    await expect(button).not.toHaveAttribute('data-active', '');
  },

  checkbox: async ({ page, example, expect, assert }) => {
    const root = example();
    const group = root.locator('[data-fui="checkbox-group"]');
    // Looked up by its name each time, the Firefox of Playwright crashes further down.
    const [all, reviews, publication] = [0, 1, 2].map((at) => group.getByRole('checkbox').nth(at));
    await expect(all).toHaveAccessibleName('All optional updates');
    await expect(reviews).toHaveAccessibleName(/^Review requests/);
    await expect(publication).toHaveAccessibleName(/^Publication updates/);
    const mixed = (yes) => expect(all).toHaveJSProperty('indeterminate', yes);
    await group.evaluate((element) => {
      const form = element.ownerDocument.createElement('form');
      form.id = 'updates-form';
      element.after(form);
      for (const box of element.querySelectorAll('input')) box.setAttribute('form', form.id);
      element.heard = [];
      element.addEventListener('change', ({ target }) => element.heard.push(target.value));
    });
    const form = root.locator('#updates-form');
    const sent = () => form.evaluate((element) => [...new FormData(element)].map(String));

    // A script that sets a box is followed, and so is a reset. Disabled ones have no say.
    await publication.evaluate((box) => (box.checked = true));
    await expect(all).toBeChecked();
    await reviews.evaluate((box) => (box.checked = false));
    await mixed(true);
    await form.evaluate((element) => element.reset());
    await expect(reviews).toBeChecked();
    await expect(publication).not.toBeChecked();
    await mixed(true);
    for (const off of [true, false]) {
      await publication.evaluate((box, off) => (box.disabled = off), off);
      await mixed(!off);
    }

    // From the keyboard. The form hears of it, and sends the boxes and not the one for all.
    await all.focus();
    await page.keyboard.press('Space');
    await expect(publication).toBeChecked();
    await expect(all).toBeChecked();
    assert.deepEqual(await sent(), ['updates,reviews', 'updates,publication']);
    assert.ok((await group.evaluate((element) => element.heard)).length > 0);
    await page.keyboard.press('Space');
    await expect(all).not.toBeChecked();
    await mixed(false);
    assert.deepEqual(await sent(), []);

    // Where one is asked for, a choice says that it is missing, and any of them is enough.
    const wrong = () =>
      group.evaluate((element) => {
        element.dataset.required = '';
        element.dispatchEvent(new Event('fui:refresh'));
        const boxes = element.querySelectorAll('input');
        return Array.from(boxes, (box) => box.validity.customError).indexOf(true);
      });
    await group.getByRole('checkbox', { name: 'Security notices' }).evaluate((box) => {
      box.checked = false;
    });
    assert.equal(await wrong(), 1, 'the first choice, and not the box for all');
    await all.check();
    assert.equal(await wrong(), -1);
  },

  switch: async (tools) => {
    const { expect, assert } = tools;
    const root = await variant(tools, 'settings-that-depend');
    const post = root.locator('[name="post"]');
    const price = root.locator('[name="price"]');
    await expect(root.locator('[name="hours"]')).toBeVisible();
    await expect(price).toBeHidden();
    await post.press('Space');
    await price.fill('6.00');
    await post.press('Space');
    await expect(price).toBeHidden();
    // What was typed is still there when the setting comes back.
    await post.press('Space');
    await expect(price).toHaveValue('6.00');

    const words = await variant(tools, 'words-and-marks');
    const color = words.locator('[name="color"]');
    const { width } = await color.boundingBox();
    await color.press('Space');
    await expect(color).not.toBeChecked();
    assert.equal((await color.boundingBox()).width, width, 'Both words take the same room');
  },

  slider: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'price-range');
    const low = root.getByRole('slider', { name: 'Lowest' });
    const high = root.getByRole('slider', { name: 'Highest' });
    const output = root.locator('output');
    await expect(output).toHaveText('€20 – €80');
    await low.press('ArrowRight');
    await expect(output).toHaveText('€25 – €80');
    await expect(low).toHaveAttribute('aria-valuetext', '€25');
    // Neither thumb passes the other.
    await low.press('End');
    await expect(low).toHaveValue('80');
    await high.press('Home');
    await expect(high).toHaveValue('80');
    assert.deepEqual(await values(root), ['from=80', 'to=80']);

    // The nearest thumb comes to where the track is pressed.
    const box = await root.locator('[data-part="control"]').boundingBox();
    await page.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
    assert.ok(Number(await low.inputValue()) <= 20);
    await expect(high).toHaveValue('80');

    const marked = await variant(tools, 'marks');
    await expect(marked.locator('[data-part="marks"]')).toContainText('Regular');
  },

  'otp-input': async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'two-groups');
    const input = root.locator('input');
    await input.evaluate((node) => {
      window.codes = [];
      node
        .closest('[data-fui="otp-input"]')
        .addEventListener('fui:complete', (event) => window.codes.push(event.detail.code));
    });
    // The characters are drawn a second time, for the eyes only.
    await expect(root.locator('[data-part="slots"]')).toHaveAttribute('aria-hidden', 'true');
    await input.focus();
    await expect(root.locator('[data-part="slots"] > [data-current]')).toHaveCSS(
      'outline-offset',
      '2px',
    );
    // Codes are often copied as they are printed.
    await input.evaluate((node) => {
      const data = new DataTransfer();
      data.setData('text/plain', '123-456');
      node.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    });
    await expect(input).toHaveValue('123456');
    assert.deepEqual(await input.evaluate(() => window.codes), ['123456']);
    // The space between the groups is wider than between two characters.
    const [second, third, fourth] = await root
      .locator('[data-part="slots"] > span')
      .evaluateAll((all) => all.slice(1, 4).map((slot) => slot.getBoundingClientRect().x));
    assert.ok(fourth - third > third - second + 4);
  },

  autocomplete: async (tools) => {
    const { expect } = tools;
    const root = await variant(tools, 'groups-and-new-names');
    const input = root.getByRole('combobox');
    await input.click();
    await expect(root.getByRole('group', { name: 'São Miguel' })).toBeVisible();
    await input.pressSequentially('ma');
    await expect(root.getByRole('option').first().locator('mark')).toHaveText(/ma/i);
    await input.fill('Calheta');
    await expect(root.getByRole('option')).toHaveText(['Add “Calheta”']);
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(input).toHaveValue('Calheta');
    await input.fill('cal');
    await expect(root.getByRole('option').first()).toHaveText('Calheta');
    await expect(root.getByRole('group', { name: 'Added by you' })).toBeVisible();
  },
};
