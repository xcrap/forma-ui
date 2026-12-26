import { only } from '../catalog-browser.mjs';
import { plain } from './standards.mjs';

export const fixture = true;

export default {
  button: only('HTML', async ({ page, expect }) => {
    await plain(
      page,
      `<form data-busy="auto">
        <input type="hidden" name="getAttribute" value="name">
        <button data-fui="button" type="submit">Save</button>
      </form>`,
    );
    // A role query also calls the shadowed method on the form.
    const save = page.locator('form button[type="submit"]');
    const busy = await save.evaluate((submitter) => {
      // Listen after Forma on the window. Read the busy state before cancellation clears it.
      window.addEventListener('submit', (event) => event.preventDefault(), { once: true });
      submitter.form.requestSubmit(submitter);
      return submitter.getAttribute('aria-busy');
    });
    expect(busy).toBe('true');
    await expect(save).not.toHaveAttribute('aria-busy');
  }),
  'select-menu': only('HTML', async ({ page, expect }) => {
    await plain(
      page,
      `<label><strong>Choose</strong> a city
      <span data-fui="select-menu" data-search="always">
        <select data-fui="select" multiple>
          <option value="1">Porto</option><option value="2">Lisbon</option>
          <option value="3">Faro</option>
        </select>
      </span></label>`,
    );
    const trigger = page.locator('[data-part="trigger"]');
    await expect(trigger).toHaveAttribute('aria-label', 'Choose a city');
    await trigger.click();
    const search = page.locator('[data-part="search"]');
    const lisbon = page.getByRole('option', { name: 'Lisbon' });
    const original = await lisbon.elementHandle();
    await search.fill('lis');
    await expect(lisbon).toHaveAttribute('data-index', '0');
    expect(await lisbon.evaluate((node, before) => node === before, original)).toBe(true);
    await search.fill('');
    await expect(lisbon).toHaveAttribute('data-index', '1');
    // A listener can reject the selection before the view is refreshed.
    await page.locator('select').evaluate((select) =>
      select.addEventListener(
        'change',
        () => {
          select.selectedIndex = -1;
        },
        { once: true },
      ),
    );
    await lisbon.click();
    await expect(lisbon).toHaveAttribute('aria-selected', 'false');
    await lisbon.click();
    await expect(lisbon).toHaveAttribute('aria-selected', 'true');
    await page.locator('option[value="2"]').evaluate((option) => {
      option.label = 'Lisboa';
      option.disabled = true;
    });
    await expect(page.getByRole('option', { name: 'Lisboa' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(page.locator('[role="option"][data-active]')).toHaveCount(1);
  }),
  command: only('HTML', async ({ page, expect }) => {
    await plain(
      page,
      `<div data-command="outside"><div data-fui="command">
      <input type="search" data-fui="input" aria-label="Find">
      <div data-part="actions">${['One', 'Two', 'Three'].map((name) => '<button type="button" data-command="' + name + '">' + name + '</button>').join('')}</div>
    </div></div>`,
    );
    const rows = page.getByRole('option');
    await expect(rows).toHaveCount(3);
    const active = page.locator('[data-command][data-active]');
    // The surrounding action is outside the list, even when the pointer is over the search.
    const search = page.getByRole('combobox');
    await search.dispatchEvent('pointerdown', { pointerType: 'mouse' });
    await expect(active).toHaveText('One');
    await expect(page.locator('[data-command="outside"][aria-selected]')).toHaveCount(0);
    for (const index of [1, 2, 1]) {
      await rows.nth(index).dispatchEvent('pointerdown', { pointerType: 'mouse' });
      await expect(active).toHaveText(index === 1 ? 'Two' : 'Three');
      await expect(page.getByRole('option', { selected: true })).toHaveCount(1);
      await expect(page.getByRole('combobox')).toHaveAttribute(
        'aria-activedescendant',
        await active.getAttribute('id'),
      );
    }
    await active.evaluate((node) => node.remove());
    await expect(active).toHaveText('One');
  }),
};
