// What people do with buttons, menus and navigation: menus inside menus, a filter, tabs that close,
// many pages, a sidebar that remembers, and a tree that chooses several rows or loads them late.

import { selectLanguage, showExample } from '../catalog-browser.mjs';

/** A variant mounts when it comes near the window. Keys go astray until its script has run. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  const root = example(slug);
  await root.evaluate(({ ownerDocument: doc }) => {
    if (doc.readyState === 'complete') return;
    return new Promise((done) =>
      doc.defaultView.addEventListener('load', () => done(), { once: true }),
    );
  });
  return root;
}
const focused = (locator) =>
  locator.evaluate((node) => {
    const { activeElement } = node.ownerDocument;
    return activeElement.textContent.trim().replace(/\s+/g, ' ');
  });
const openMenus = (locator) =>
  locator.evaluate(
    (node) =>
      [...node.querySelectorAll('[popover]')].filter((menu) => menu.matches(':popover-open'))
        .length,
  );
/** Links in the examples lead to other pages. Here only what the component does counts. */
const stayOnPage = (locator) =>
  locator.evaluate((node) =>
    node.addEventListener(
      'click',
      (event) => event.target.closest('a[href]') && event.preventDefault(),
    ),
  );
const once = (locator, name) =>
  locator.evaluate(
    (node, type) => node.addEventListener(type, (event) => event.preventDefault(), { once: true }),
    name,
  );

export default {
  dropdown: async (tools) => {
    const { page, expect, assert } = tools;
    // The values at the end of the rows line up, and belong to the names of the rows.
    const accounts = await variant(tools, 'values-in-rows');
    await accounts.getByRole('button', { name: 'All accounts' }).click();
    const savings = accounts.getByRole('menuitemradio', { name: 'Savings €12,414.24' });
    await expect(savings).toBeVisible();
    const ends = await accounts
      .locator('[data-part="trailing"]')
      .evaluateAll((all) => all.map((value) => Math.round(value.getBoundingClientRect().right)));
    assert.equal(new Set(ends).size, 1, 'One edge: ' + ends);
    await savings.click();
    await expect(accounts.getByRole('button', { name: 'Savings' })).toBeVisible();

    const root = await variant(tools, 'nested-menus');
    const trigger = root.getByRole('button', { name: 'Story' });
    const move = root.getByRole('menuitem', { name: 'Move to' });
    const now = (words) => expect.poll(() => focused(root)).toBe(words);

    // By keyboard. The arrows go in and out, and Escape closes one menu at a time.
    await trigger.press('Enter');
    await page.keyboard.press('m');
    await page.keyboard.press('ArrowDown');
    await now('Move to');
    await page.keyboard.press('ArrowRight');
    await now('Issue 12');
    await expect(move).toHaveAttribute('aria-expanded', 'true');
    assert.equal(await openMenus(root), 2);
    await page.keyboard.press('ArrowLeft');
    await now('Move to');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await now('Move to');
    assert.equal(await openMenus(root), 1);

    // A switch keeps the menu open, a choice closes all of them.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    const notes = root.getByRole('menuitemcheckbox', { name: 'Show notes' });
    await expect(notes).toHaveAttribute('aria-checked', 'false');
    assert.equal(await openMenus(root), 1);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(root.locator('[data-part="description"]')).toHaveText('In Issue 14');
    assert.equal(await openMenus(root), 0);
    await expect(trigger).toBeFocused();

    // By pointer. The straight way to a row of the inner menu crosses other rows.
    await trigger.click();
    await move.hover();
    await expect.poll(() => openMenus(root)).toBe(2);
    const from = await move.boundingBox();
    const last = root.getByRole('menuitemradio', { name: 'Issue 14' });
    const to = await last.boundingBox();
    const start = { x: from.x + 90, y: from.y + from.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 14 });
    await now('Issue 14');
    assert.equal(await openMenus(root), 2, 'The inner menu waits for the pointer');
    await root.getByRole('menuitem', { name: 'Open the editor' }).hover();
    await expect.poll(() => openMenus(root)).toBe(1);
    await page.keyboard.press('Escape');

    // A pointer at rest where the inner menu opens and closes does not take the row from the keys.
    await page.mouse.move(to.x + 40, to.y + to.height / 2);
    await trigger.press('Enter');
    await page.keyboard.press('m');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await now('Issue 12');
    // In a window of another size it stays open beside its row, with the focus.
    const { width, height } = page.viewportSize();
    const gap = async () => {
      const [outer, inner] = await Promise.all([move, last].map((row) => row.boundingBox()));
      return Math.round(inner.x - outer.x - outer.width);
    };
    const beside = await gap();
    await page.setViewportSize({ width: width - 120, height: height - 40 });
    await expect.poll(gap).toBe(beside);
    await now('Issue 12');
    assert.equal(await openMenus(root), 2, 'A new size of the window closes no menu');
    await page.setViewportSize({ width, height });
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => openMenus(root)).toBe(1);
    await page.waitForTimeout(150);
    await now('Move to');
    await page.keyboard.press('Escape');

    // A filter for a long list has focus at once and forgives a missing accent.
    const filter = await variant(tools, 'filter-a-long-list');
    await filter.getByRole('button', { name: 'Choose an island' }).click();
    await expect(filter.getByRole('combobox')).toBeFocused();
    await page.keyboard.type('sao');
    await expect(filter.locator('[data-command]:not([hidden])')).toHaveCount(2);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(filter.locator('[data-part="description"]')).toHaveText('São Miguel');
    assert.equal(await openMenus(filter), 0);
  },

  command: async (tools) => {
    const { page, expect } = tools;
    const root = await variant(tools, 'nested-pages');
    const search = root.getByRole('combobox');
    const rows = root.locator('[data-command]:not([hidden])');
    await expect(rows).toHaveCount(4);
    // An attribute of the page around it is not a page of the palette.
    await root.evaluate((node) => node.setAttribute('data-page', '7'));
    await search.fill('a');
    await search.fill('');
    await expect(rows).toHaveCount(4);
    await search.fill('assi');
    await search.press('Enter');
    await expect(search).toHaveValue('');
    await expect(rows.first()).toContainText('Ana Freitas');
    // An empty search field goes back, to the command that led here.
    await search.press('Backspace');
    await expect(root.locator('[data-active]')).toContainText('Assign');
    await search.press('Enter');
    await search.press('ArrowDown');
    await search.press('Enter');
    await expect(root.locator('[data-part="description"]')).toHaveText('Assigned to Marta Rocha.');
    await expect(page.locator('html')).toBeVisible();

    // An icon, a face, a dot and a ring take one place, so every name begins on one line.
    const desk = await variant(tools, 'faces-and-dots');
    const names = () =>
      desk.locator('[data-command]:visible').evaluateAll((rows) =>
        rows.map((row) => {
          const range = document.createRange();
          const name = [...row.childNodes].find(
            (node) => node.nodeType === Node.TEXT_NODE && node.data.trim(),
          );
          range.selectNodeContents(name);
          return Math.round(range.getBoundingClientRect().left - row.getBoundingClientRect().left);
        }),
      );
    const first = await names();
    tools.assert.equal(new Set(first).size, 1, 'Names begin at ' + first);
    // A row that opens a page and has a key is as high as the others.
    const heights = await desk
      .locator('[data-command]:visible')
      .evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));
    tools.assert.equal(new Set(heights).size, 1, 'Rows are ' + heights + ' high');
    await desk.locator('[data-command]', { hasText: 'Add a label' }).click();
    tools.assert.deepEqual(new Set(await names()), new Set(first), 'A dot takes the same place');
  },

  context: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'overview');
    const menu = root.getByRole('menu');
    // Safari on a phone reports no right click, so a finger that rests opens the menu.
    // Several in one go: on a slow machine more than the 500 ms can pass between two calls.
    const finger = (...events) =>
      root.locator('strong').evaluate((node, events) => {
        for (const [name, clientX, clientY] of events)
          node.dispatchEvent(
            new PointerEvent(name, {
              bubbles: true,
              pointerType: 'touch',
              isPrimary: true,
              clientX,
              clientY,
            }),
          );
      }, events);
    await finger(['pointerdown', 40, 30], ['pointermove', 40, 60]);
    await page.waitForTimeout(600);
    await expect(menu, 'a finger that scrolls opens nothing').toBeHidden();
    await finger(['pointerup', 40, 60], ['pointerdown', 40, 30]);
    await expect(menu).toBeVisible({ timeout: 1500 });
    await finger(['pointerup', 40, 30]);
    await root.locator('strong').evaluate((node) => node.click());
    await expect(menu, 'lifting the finger is no click').toBeVisible();
    const place = await menu.evaluate((node) => node.getBoundingClientRect().left);
    assert.ok(Math.abs(place - 40) < 2);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  },

  tabs: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'closable-tabs');
    const tabs = root.getByRole('tab');
    const levada = root.getByRole('tab', { name: 'The long levada' });
    const panel = root.getByRole('tabpanel');
    await levada.click();
    // The first one has no cross, so the key does nothing there.
    await tabs.first().focus();
    await page.keyboard.press('Delete');
    await expect(tabs).toHaveCount(3);
    await levada.click();
    await levada.press('Delete');
    await expect(tabs).toHaveCount(2);
    await expect(root.getByRole('tab', { selected: true })).toHaveText('A vineyard on lava');
    await expect(root.getByRole('tab', { selected: true })).toBeFocused();
    await expect(panel).toContainText('salt off the vines');
    // Closing another tab leaves the open one alone. The last in the row hands over to the left.
    await tabs.last().locator('[data-part="close"]').click();
    await expect(tabs).toHaveCount(1);
    await expect(tabs).toHaveAttribute('aria-selected', 'true');
    await expect(panel).toContainText('High water in Horta');

    const counts = await variant(tools, 'tabs-with-counts');
    const boxes = await counts
      .getByRole('tab')
      .evaluateAll((all) => all.map((tab) => tab.getBoundingClientRect().width));
    assert.ok(Math.max(...boxes) - Math.min(...boxes) < 1, 'Full width shares the row');
    await expect(counts.getByRole('tab').first()).toHaveAccessibleName(/^Waiting\s*12$/);

    const links = await variant(tools, 'tabs-as-links');
    await expect(links.getByRole('navigation', { name: 'Issue 12' })).toBeVisible();
    await expect(links.getByRole('tab')).toHaveCount(0);
    await expect(links.getByRole('link', { name: /Stories/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },

  breadcrumbs: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'long-path');
    await stayOnPage(root);
    const more = root.getByRole('button', { name: 'Show 3 more' });
    await expect(root.getByRole('listitem')).toHaveCount(4);
    await more.click();
    await expect(root.getByRole('link', { name: 'Autumn' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();

    const line = await variant(tools, 'one-line');
    const height = () => line.locator('ol').evaluate((list) => list.offsetHeight);
    const one = await height();
    await line.evaluate((node) => (node.style.inlineSize = '260px'));
    assert.equal(await height(), one, 'It stays on one line');
    const cut = await line
      .locator('ol')
      .evaluate((list) => [
        list.scrollWidth <= list.clientWidth,
        list.querySelector('a').offsetWidth,
      ]);
    assert.ok(cut[0], 'Nothing sticks out');
    assert.ok(cut[1] > 24, 'The first step stays whole');
  },

  pagination: async (tools) => {
    const { page, mode, expect, assert } = tools;
    // Beside its source the example is too narrow for the numbers. Here it has a row of its own.
    await page.setViewportSize({ width: 1160, height: 900 });
    const root = await variant(tools, 'large-result-list');
    const nav = root.getByRole('navigation', { name: 'Photographs' });
    const numbers = nav.locator('li > a:not([rel])');
    await expect(numbers.last()).toBeVisible();
    await expect(numbers).toHaveText(['1', '2', '3', '4', '5', '13']);
    const box = await nav.getByRole('link', { name: 'Next' }).boundingBox();
    if (mode === 'React') {
      const status = nav.getByRole('status');
      for (let step = 0; step < 4; step++) await nav.getByRole('link', { name: 'Next' }).click();
      await expect(status).toHaveText('145–168 of 312');
      await expect(numbers).toHaveText(['1', '6', '7', '8', '13']);
      const later = await nav.getByRole('link', { name: 'Next' }).boundingBox();
      assert.ok(Math.abs(later.x - box.x) < 1, 'The arrow stays under the pointer');
      await nav.getByRole('link', { name: 'Page 13' }).click();
      await expect(status).toHaveText('289–312 of 312');
      await expect(nav.locator('a[rel="next"]')).toHaveAttribute('aria-disabled', 'true');
      await nav.getByLabel('Rows per page').selectOption('96');
      await expect(status).toHaveText('1–96 of 312');
      await expect(numbers).toHaveText(['1', '2', '3', '4']);
    } else {
      // An app that shows the page itself hears which one, also from an arrow, and stays here.
      const asked = await nav.evaluate((node) => {
        const pages = [];
        node.addEventListener('fui:before-page-change', (event) => {
          event.preventDefault();
          pages.push(event.detail.page);
        });
        node.querySelector('[rel="next"]').click();
        node.querySelector('[data-page="13"]').click();
        return pages;
      });
      assert.deepEqual(asked, ['4', '13']);
    }
    // Without room for the numbers, the arrows keep the count between them.
    await root.evaluate((node) => (node.style.inlineSize = '300px'));
    await expect(numbers.first()).toBeHidden();
    await expect(nav.locator('[data-part="status"]')).toBeVisible();
    await expect(page.locator('html')).toBeVisible();

    // An arrow that has come to the last page keeps the focus, and goes nowhere.
    const short = await variant(tools, 'previous-and-next');
    const next = short.getByRole('link', { name: 'Next' });
    await next.focus();
    for (let step = 0; step < 3; step++) await page.keyboard.press('Enter');
    await expect(short.getByText('Credits proof')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toBeFocused();
    await short.getByRole('link', { name: 'Previous' }).press('Enter');
    await expect(short.getByText('Contents proof')).toBeVisible();
    await expect(next).not.toHaveAttribute('aria-disabled');
  },

  navbar: async (tools) => {
    const { page, expect, assert } = tools;
    // At the bottom of a phone every link is in view, as wide as the others, however narrow it is.
    const bottom = await variant(tools, 'bottom-of-a-phone');
    await bottom.evaluate((node) => (node.style.inlineSize = '300px'));
    await expect(bottom.getByRole('button')).toHaveCount(0);
    const links = bottom.getByRole('link');
    await expect(links).toHaveCount(4);
    for (const link of await links.all()) await expect(link).toBeVisible();
    const sizes = await links.evaluateAll((all) =>
      all.map((link) => {
        const { width, height } = link.getBoundingClientRect();
        return [Math.round(width), height, link.scrollWidth <= link.clientWidth];
      }),
    );
    assert.equal(new Set(sizes.map(([width]) => width)).size, 1, 'One width: ' + sizes);
    assert.ok(
      sizes.every(([, height, fits]) => height >= 44 && fits),
      'Room for a finger and for the names: ' + sizes,
    );
    // In forced colors the current link stands on the ground its text is made for, in every form.
    await page.emulateMedia({ forcedColors: 'active' });
    for (const current of [undefined, 'text', 'underline'])
      await expect
        .poll(
          () =>
            bottom.evaluate((node, value) => {
              const bar = node.querySelector('[data-fui="navbar"]');
              if (value) bar.dataset.current = value;
              const link = bar.querySelector('[aria-current="page"]');
              const probe = node.ownerDocument.createElement('i');
              probe.style.cssText = 'forced-color-adjust: none; background: Highlight';
              node.append(probe);
              const [is, wanted] = [link, probe].map((el) => getComputedStyle(el).backgroundColor);
              probe.remove();
              return is === wanted;
            }, current),
          { message: `The current link in forced colors, ${current ?? 'plain'}` },
        )
        .toBe(true);
    await page.emulateMedia({ forcedColors: 'none' });

    const root = await variant(tools, 'page-header');
    await stayOnPage(root);
    const menu = root.getByRole('button', { name: 'Menu' });
    const link = root.getByRole('link', { name: 'Islands' });
    const action = root.getByRole('button', { name: 'Subscribe' });
    await root.evaluate((node) => (node.style.inlineSize = '700px'));
    await expect(menu).toBeHidden();
    await expect(link).toBeVisible();
    // The buttons keep their place when the links fold.
    await root.evaluate((node) => (node.style.inlineSize = '420px'));
    await expect(menu).toBeVisible();
    await expect(link).toBeHidden();
    await expect(action).toBeVisible();
    const [one, two] = [await menu.boundingBox(), await action.boundingBox()];
    assert.ok(Math.abs(one.y + one.height / 2 - two.y - two.height / 2) < 2, 'All in one row');
    // Before the script has run it is folded too, or the page below would jump.
    const heights = await root.evaluate((node) => {
      const bar = node.querySelector('[data-fui="navbar"]');
      const after = bar.offsetHeight;
      bar.removeAttribute('data-enhanced');
      const before = bar.offsetHeight;
      bar.setAttribute('data-enhanced', '');
      return [before, after];
    });
    assert.equal(heights[0], heights[1], 'As high before the script as after it');
    await menu.click();
    await expect(link).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(menu).toBeFocused();

    // In a row beside something else it gives way, instead of pushing the page wide.
    const widths = await root.evaluate((node) => {
      const row = node.querySelector('[data-fui="navbar"]').parentElement;
      row.style.cssText += '; display: flex; inline-size: 390px';
      return [row.scrollWidth, row.clientWidth];
    });
    assert.ok(widths[0] <= widths[1], 'It fits a row of a phone: ' + widths);
  },

  sidebar: async (tools) => {
    const { page, mode, expect, assert } = tools;
    let root = await variant(tools, 'solid-current-page');
    let shell = root.locator('[data-fui="sidebar"]');
    await expect(shell).toHaveAttribute('data-remember', 'issue-shell');
    await root.getByRole('button', { name: 'Toggle sidebar' }).click();
    await expect(shell).toHaveAttribute('data-collapsed', '');
    const kept = () =>
      shell.evaluate((node) =>
        JSON.parse(node.ownerDocument.defaultView.localStorage['fui-sidebar:issue-shell']),
      );
    assert.equal((await kept()).collapsed, true);
    assert.equal((await kept()).open.Review, true, 'A rail does not count as closed');

    await page.reload();
    await page.waitForLoadState();
    await selectLanguage(page, mode);
    root = await variant(tools, 'solid-current-page');
    shell = root.locator('[data-fui="sidebar"]');
    await expect(shell, 'It comes back folded').toHaveAttribute('data-collapsed', '');
    await root.getByRole('button', { name: 'Toggle sidebar' }).click();
    await expect(root.getByRole('link', { name: 'Fact check' })).toBeVisible();

    // The window scrolls instead of the content, and the panel stays.
    const place = await shell.evaluate(async (node) => {
      node.dataset.scroll = 'page';
      node.style.setProperty('--fui-sidebar-height', '300px');
      const story = node.ownerDocument.createElement('div');
      story.style.blockSize = '3000px';
      node.querySelector('[data-part="body"]').append(story);
      const win = node.ownerDocument.defaultView;
      win.scrollTo({
        top: node.getBoundingClientRect().top + win.scrollY + 800,
        behavior: 'instant',
      });
      await new Promise((done) => win.requestAnimationFrame(done));
      const top = (part) =>
        node.querySelector('[data-part="' + part + '"]').getBoundingClientRect().top;
      return [top('panel'), top('bar'), node.getBoundingClientRect().top];
    });
    assert.ok(place[2] < -500, 'The page has scrolled');
    assert.ok(Math.abs(place[0]) < 2 && Math.abs(place[1]) < 2, 'Panel and bar stay: ' + place);
  },

  tree: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'choose-several');
    const row = (name) => root.getByRole('treeitem', { name, exact: true });
    const count = root.locator('[data-part="description"]');
    await expect(root.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true');
    await expect(row('Front pages')).toHaveAttribute('aria-checked', 'mixed');
    // Beside its box a branch folds. The box chooses all that can be chosen below it.
    await row('Front pages').locator('[data-part="label"]').click();
    await expect(row('Front pages')).toHaveAttribute('aria-expanded', 'false');
    await row('Front pages').locator('[data-part="check"]').click();
    await expect(row('Front pages')).toHaveAttribute('aria-checked', 'true');
    await expect(count).toHaveText('3 chosen');
    await row('Stories').focus();
    await page.keyboard.press('Space');
    await expect(row('Stories')).toHaveAttribute('aria-checked', 'true');
    await expect(row('The long levada Draft')).toHaveAttribute('aria-checked', 'false');
    await expect(count).toHaveText('5 chosen');
    await row('Tide tables').click();
    await expect(row('Stories')).toHaveAttribute('aria-checked', 'mixed');
    await expect(count).toHaveText('4 chosen');
    await once(root, 'fui:tree-select');

    // Rows that are not here yet are asked for once, and take over the place of the spinner.
    const late = await variant(tools, 'load-on-open');
    const flores = late.getByRole('treeitem', { name: 'Flores', exact: true });
    await expect(flores).toHaveAttribute('aria-expanded', 'false');
    await flores.focus();
    await page.keyboard.press('ArrowRight');
    await expect(flores).toHaveAttribute('aria-busy', 'true');
    await expect(late.getByRole('treeitem')).toHaveCount(5);
    await expect(flores).not.toHaveAttribute('aria-busy');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => focused(late)).toBe('Harbor at first light');
    assert.equal(await late.locator('[data-loading]').count(), 0);
  },
};
