import { only } from '../catalog-browser.mjs';
import { plain } from './standards.mjs';

/*
  An open menu or list while something changes: the page scrolls, rows come and go, and somebody
  goes on with the keys after the mouse. Each key is a catalog id.
*/

const row = (name, more = '') =>
  `<button type="button" role="menuitem" data-value="${name}" ${more}>${name}</button>`;
const nested = (name, inner) =>
  row(name, 'aria-haspopup="menu" aria-expanded="false"') +
  `<div id="${name}" data-part="submenu" popover role="menu" aria-label="${name}">${inner}</div>`;
const many = (name, count) => Array.from({ length: count }, (_, i) => row(name + i)).join('');
const dropdown = (inner) => `<div data-fui="dropdown">
  <button type="button" data-fui="button" popovertarget="menu">Open</button>
  <div id="menu" data-part="panel" popover role="menu" aria-label="Menu">${inner}</div></div>`;
const space = '<div style="block-size:240px"></div>';
const tall = '<div style="block-size:3000px"></div>';
const item = (page, name) => page.locator(`[data-value="${name}"]`);

/** Two frames, so what follows the page has caught up. */
const settle = (page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))),
      ),
  );
/** The page goes on by a few pixels at once, and what hangs on a part of it has to go along. */
async function staysBeside({ page, expect }, anchor, surface) {
  await expect(page.locator(surface)).toBeVisible();
  const distance = () =>
    page.evaluate(
      ([one, other]) => {
        const [a, b] = [one, other].map((name) =>
          document.querySelector(name).getBoundingClientRect(),
        );
        return b.height ? Math.round(b.top - a.top) : 'closed';
      },
      [anchor, surface],
    );
  await settle(page);
  const before = await distance();
  await page.evaluate(() => scrollBy({ top: 60, behavior: 'instant' }));
  await settle(page);
  expect(await page.evaluate(() => scrollY)).toBe(60);
  await expect.poll(distance).toBe(before);
}

/** A row that takes itself away once it is chosen leaves the keys to its menu, not to the page. */
async function keepsKeys({ page, expect }) {
  await page.evaluate(() => {
    for (const type of ['fui:dropdown-select', 'fui:context-select'])
      addEventListener(type, ({ detail }) =>
        document.querySelector(`[data-value="${detail.value}"]`).remove(),
      );
  });
  await page.keyboard.press('Enter');
  await expect(item(page, 'Copy')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(item(page, 'Unpin')).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await expect(item(page, 'Copy')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open' })).toBeFocused();
}
const pinned = row('Copy') + row('Unpin', 'data-keep-open') + row('Print');

const checks = {
  dropdown: {
    'an open submenu goes along with the page': async (tools) => {
      const { page } = tools;
      await plain(page, space + dropdown(nested('Move', row('Inbox'))) + tall);
      await page.getByRole('button', { name: 'Open' }).click();
      await item(page, 'Move').hover();
      await staysBeside(tools, '[data-value="Move"]', '#Move');
    },
    'a submenu that scrolls closes the one it has opened': async ({ page, expect }) => {
      const inner = nested('Shared', row('Team')) + many('Folder', 20);
      await plain(page, dropdown(nested('Move', inner)), {
        style: '#Move { max-block-size: 160px; overflow: auto }',
      });
      await page.getByRole('button', { name: 'Open' }).click();
      await item(page, 'Move').hover();
      await item(page, 'Shared').hover();
      await expect(page.locator('#Shared')).toBeVisible();
      await page.locator('#Move').evaluate((menu) => (menu.scrollTop = 100));
      await expect(page.locator('#Shared')).toBeHidden();
      await expect(page.locator('#Move')).toBeVisible();
    },
    'two keys right after each other open the submenu of a row further down': async ({
      page,
      expect,
    }) => {
      const inner = many('Folder', 8) + nested('Shared', row('Team'));
      await plain(page, dropdown(nested('Move', inner)), {
        style: '#Move { max-block-size: 160px; overflow: auto }',
      });
      await page.getByRole('button', { name: 'Open' }).focus();
      for (const key of ['Enter', 'ArrowRight', 'End', 'ArrowUp']) await page.keyboard.press(key);
      await expect(item(page, 'Folder7')).toBeFocused();
      await page.locator('#Move').evaluate((menu) => (menu.scrollTop = 0));
      await settle(page);
      // Of the first one the menu scrolls, and says so only when the second has opened the next.
      await page.evaluate(() => {
        for (const key of ['ArrowDown', 'ArrowRight'])
          document.activeElement.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
          );
      });
      await settle(page);
      await expect(page.locator('#Shared')).toBeVisible();
      await expect(item(page, 'Team')).toBeFocused();
      // When its menu scrolls all the same, the keys go on from the row that opened it.
      await page.locator('#Move').evaluate((menu) => (menu.scrollTop = 0));
      await expect(page.locator('#Shared')).toBeHidden();
      await expect(item(page, 'Shared')).toBeFocused();
    },
    'a key that goes to another row closes what the mouse has opened': async ({ page, expect }) => {
      await plain(page, dropdown(nested('Move', row('Inbox')) + row('Print')));
      await page.getByRole('button', { name: 'Open' }).click();
      await item(page, 'Move').hover();
      await expect(page.locator('#Move')).toBeVisible();
      await expect(item(page, 'Move')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(item(page, 'Print')).toBeFocused();
      await expect(page.locator('#Move')).toBeHidden();
      await expect(item(page, 'Move')).toHaveAttribute('aria-expanded', 'false');
      // The mouse that goes on in its row means it again.
      const { x, y } = await item(page, 'Move').boundingBox();
      await page.mouse.move(x + 12, y + 8);
      await expect(page.locator('#Move')).toBeVisible();
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('#Move')).toBeHidden();
      // A key that does not leave the row changes nothing.
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowRight');
      await expect(item(page, 'Inbox')).toBeFocused();
    },
    'rows that come once a submenu is open fit in the window': async ({ page, expect }) => {
      await plain(page, space + dropdown(nested('Move', row('Loading'))));
      await page.getByRole('button', { name: 'Open' }).click();
      await item(page, 'Move').hover();
      const menu = page.locator('#Move');
      await expect(menu).toBeVisible();
      const { height } = page.viewportSize();
      const rows = many('Folder', Math.floor(height / 45));
      await menu.evaluate((node, html) => (node.innerHTML = html), rows);
      const bottom = () => menu.evaluate((node) => node.getBoundingClientRect().bottom);
      await expect.poll(bottom).toBeLessThanOrEqual(height);
    },
    'a row that goes leaves the keys to the menu': async (tools) => {
      await plain(tools.page, dropdown(pinned) + tall);
      await tools.page.getByRole('button', { name: 'Open' }).focus();
      await keepsKeys(tools);
    },
    'a row that goes leaves the keys to its own submenu': async ({ page, expect }) => {
      const inner = ['One', 'Two', 'Three'].map((name) => row(name)).join('');
      await plain(page, dropdown(row('Copy') + nested('Move', inner)));
      await page.getByRole('button', { name: 'Open' }).focus();
      for (const key of ['Enter', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
      await expect(item(page, 'One')).toBeFocused();
      await item(page, 'One').evaluate((one) => one.remove());
      await page.keyboard.press('ArrowDown');
      await expect(item(page, 'Two')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(item(page, 'Move')).toBeFocused();
    },
  },
  context: {
    'a row that goes leaves the keys to the menu': async (tools) => {
      await plain(
        tools.page,
        `<div data-fui="context"><button type="button" data-fui="button" data-context-trigger>Open</button>
          <div data-part="surface" popover="manual" role="menu" aria-label="Menu">${pinned}</div></div>${tall}`,
      );
      await tools.page.getByRole('button', { name: 'Open' }).focus();
      await keepsKeys(tools);
    },
  },
  autocomplete: {
    'Escape and Enter also send away what is still to come': async ({ page, expect }) => {
      for (const key of ['Escape', 'Enter']) {
        await plain(
          page,
          `<div data-fui="autocomplete" data-loading data-loading-label="Searching"><label for="city">City</label>
            <input data-fui="input" id="city" list="cities" /><datalist id="cities"></datalist></div>`,
        );
        const field = page.getByRole('combobox', { name: 'City' });
        const list = page.locator('[data-part="suggestions"]');
        await field.click();
        await field.pressSequentially('po');
        await expect(list).toContainText('Searching');
        await page.keyboard.press(key);
        await expect(list).toBeHidden();
        await page.evaluate(() => {
          document.querySelector('#cities').innerHTML = '<option value="Porto"></option>';
          delete document.querySelector('[data-fui="autocomplete"]').dataset.loading;
        });
        await settle(page);
        await expect(list, key).toBeHidden();
        // Who types on wants the list again.
        await field.pressSequentially('r');
        await expect(list.getByRole('option', { name: 'Porto' })).toBeVisible();
      }
    },
  },
  composer: {
    'its list of names goes along with the page': async (tools) => {
      await plain(
        tools.page,
        `<div style="block-size:400px"></div><form data-fui="composer"><label for="note" data-part="sr-label">Note</label>
          <textarea data-part="message" id="note" rows="2"></textarea>
          <div data-part="actions"><button type="submit" data-fui="button">Send</button></div>
          <datalist data-mention="@"><option value="Ana"></option><option value="Anton"></option></datalist></form>${tall}`,
      );
      const field = tools.page.getByRole('textbox', { name: 'Note' });
      await field.click();
      await field.pressSequentially('@an');
      await staysBeside(tools, '[data-fui="composer"]', '[data-part="suggestions"]');
    },
    'a name that was chosen closes the list, and the next Enter sends': async ({
      page,
      expect,
    }) => {
      await plain(
        page,
        `<form data-fui="composer" data-submit-key="enter"><textarea data-part="message" aria-label="Note"></textarea>
          <div data-part="actions"><button type="submit" data-fui="button">Send</button></div>
          <datalist data-mention="@"><option value="ana" label="Ana Freitas"></option></datalist></form>`,
      );
      await page.evaluate(() => {
        window.sent = 0;
        addEventListener('submit', (event) => (event.preventDefault(), window.sent++));
      });
      const field = page.getByRole('textbox', { name: 'Note' });
      await field.pressSequentially('Hi @an');
      await expect(page.getByRole('option')).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(field).toHaveValue('Hi @ana ');
      await expect(page.locator('[data-part="suggestions"]')).toBeHidden();
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => window.sent)).toBe(1);
    },
  },
  editor: {
    'its list of blocks goes along with the page': async (tools) => {
      await plain(
        tools.page,
        `<div style="block-size:160px"></div><div data-fui="editor" data-slash><div role="group" aria-label="Tools" data-part="toolbar">
          <button type="button" data-format="bold" aria-label="Bold">B</button></div>
          <div data-part="document" aria-label="Story"><p></p></div></div>${tall}`,
      );
      await tools.page.locator('[data-ready] [data-part="document"]').focus();
      await tools.page.keyboard.type('/');
      await staysBeside(tools, '[data-part="document"] p', '[role="listbox"]');
    },
    'a form that is reset takes the list of blocks with it': async ({ page, expect }) => {
      await plain(
        page,
        `<form><div data-fui="editor" data-slash><div role="group" aria-label="Tools" data-part="toolbar">
          <button type="button" data-format="bold" aria-label="Bold">B</button></div>
          <div data-part="document" aria-label="Story"><p></p></div><textarea name="story" hidden></textarea></div></form>${tall}`,
      );
      await page.locator('[data-ready] [data-part="document"]').focus();
      await page.keyboard.type('One two three');
      await page.keyboard.press('Enter');
      await page.keyboard.type('/');
      await expect(page.getByRole('listbox')).toBeVisible();
      // Scrolling used to ask for a place that the text does not have any more.
      await page.evaluate(() => document.forms[0].reset());
      await expect(page.getByRole('listbox')).toBeHidden();
      await page.evaluate(() => scrollBy(0, 60));
      await settle(page);
    },
  },
};

export const fixture = true;
export default Object.fromEntries(
  Object.entries(checks).map(([id, all]) => [
    id,
    only('HTML', async (tools) => {
      for (const run of Object.values(all)) await run(tools);
    }),
  ]),
);
