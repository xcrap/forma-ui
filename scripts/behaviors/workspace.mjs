import { runScene } from '../behavior-fixture.mjs';
import { openComponent, previewRoot, showExample } from '../catalog-browser.mjs';
import { engine } from '../engine.mjs';
import { patience } from '../patience.mjs';

/*
  Each key is a catalog id. The function runs once in HTML and once in React, on a fresh page.
  example() is the default example, example('slug') a variant, both as a Playwright locator.
*/
const record = (locator, ...types) =>
  locator.evaluate((element, names) => {
    element.log = [];
    for (const name of names)
      element.addEventListener(name, (event) => element.log.push([name, event.detail]));
  }, types);
const log = (locator) => locator.evaluate((element) => element.log.splice(0));
const refuse = (locator, name) =>
  locator.evaluate(
    (element, type) =>
      element.addEventListener(type, (event) => event.preventDefault(), { once: true }),
    name,
  );
const stayOnPage = (locator) =>
  locator.evaluate((element) =>
    element.parentElement.addEventListener(
      'click',
      (event) => event.target.closest('a[href]') && event.preventDefault(),
    ),
  );
const setDirection = (locator, direction) =>
  locator.evaluate((element, value) => {
    element.ownerDocument.documentElement.dir = value;
  }, direction);
/** The page mounts an example when it comes near. */
const reveal = async (page, example, slug) => {
  await showExample(page, slug);
  return example(slug);
};
const width = (locator) => locator.evaluate((element) => element.getBoundingClientRect().width);
/** Mounts a small React app over the page, for props that change and that no example changes. */
const mount = async (page, source) => {
  await page.evaluate(() => document.getElementById('app')?.remove());
  await runScene(
    page,
    'React',
    `
        import { StrictMode, useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import { Resizable, Sidebar, Stepper, Tree } from 'formafui/react';
        ${source}
        const host = document.createElement('div');
        host.id = 'app';
        host.style = 'position: fixed; inset: 0; z-index: 99; overflow: auto; background: Canvas';
        document.body.append(host);
        createRoot(host).render(<StrictMode><App /></StrictMode>);`,
  );
  return page.locator('#app');
};

export default {
  sidebar: async ({ page, mode, origin, example, expect, assert }) => {
    const root = example().locator('[data-fui="sidebar"]');
    const panel = root.locator(':scope > [data-part="panel"]');
    const content = root.locator(':scope > [data-part="content"]');
    const toggle = root.getByRole('button', { name: 'Toggle sidebar' });
    const calendar = root.getByRole('link', { name: 'Calendar', exact: true });
    const tip = root.locator('[data-part="rail-tip"]');
    await record(root, 'fui:sidebar-change', 'fui:sidebar-sheet');
    await stayOnPage(root);

    await expect(root.getByRole('navigation', { name: 'Editorial desk' })).toBeVisible();
    await expect(root.locator('a[aria-current="page"]')).toHaveAccessibleName(/^Stories/);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const wide = await width(panel);
    const published = root.getByRole('link', { name: 'Published' });
    const top = async () => (await published.boundingBox()).y - (await root.boundingBox()).y;
    const start = await top();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await toggle.evaluate((button) => {
      const shell = button.closest('[data-fui="sidebar"]');
      const link = [...shell.querySelectorAll('a')].find((item) =>
        /Published/.test(item.textContent),
      );
      const y = () => link.getBoundingClientRect().top - shell.getBoundingClientRect().top;
      const before = y();
      // Slow, because a busy machine shows the first frame late.
      shell.style.setProperty('--fui-motion-duration', '60s');
      button.jump = new Promise((resolve) => {
        const frame = () =>
          requestAnimationFrame(() => {
            resolve(before - y());
            shell.style.removeProperty('--fui-motion-duration');
            for (const move of shell.getAnimations({ subtree: true })) move.finish();
          });
        button.addEventListener('click', frame, { once: true });
      });
    });
    await toggle.click();
    const jump = await toggle.evaluate((button) => button.jump);
    // Without a movement to no height, as in Firefox, the links of a section leave at once.
    const glides = await page.evaluate(() => CSS.supports('interpolate-size', 'allow-keywords'));
    if (glides) assert.ok(Math.abs(jump) < 2, 'folding starts where the panel stands');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(top).toBeLessThan(start - 60);
    await expect.poll(() => width(panel)).toBeLessThan(wide / 3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.ok((await width(panel)) < wide / 3, 'the panel folds to a rail');
    assert.deepEqual(await log(root), [['fui:sidebar-change', { collapsed: true }]]);

    await calendar.hover();
    await expect(tip, 'the rail names what it hides').toHaveText('Calendar');
    await expect(tip).toBeVisible();
    // The words can be reached over the gap, and stay under the pointer.
    const at = async (locator) => {
      const { x, y, width, height } = await locator.boundingBox();
      return { left: x, right: x + width, middle: y + height / 2 };
    };
    const [rail, row, hint] = [await at(panel), await at(calendar), await at(tip)];
    // It stands on a whole pixel, and the rail on a half one where the scrollbar takes up room.
    assert.ok(Math.abs(hint.left - rail.right - 6) <= 0.5, 'beside the rail');
    assert.ok(Math.abs(hint.middle - row.middle) <= 1, 'level with its row');
    await page.mouse.move((hint.left + hint.right) / 2, hint.middle, { steps: 8 });
    await page.waitForTimeout(300);
    await expect(tip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await setDirection(root, 'rtl');
    await calendar.hover();
    await expect(tip).toBeVisible();
    assert.equal(Math.round((await at(panel)).left - (await at(tip)).right), 6, 'also in RTL');
    await setDirection(root, 'ltr');
    await page.keyboard.press('Escape');
    await toggle.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(tip, 'keyboard focus gets the same words').toBeVisible();
    const section = root.locator('details').first();
    await section.evaluate((element) => {
      element.open = false;
    });
    await section.locator('summary').click();
    await expect(section, 'a section opens the panel it needs').toHaveJSProperty('open', true);
    await expect(root).not.toHaveAttribute('data-collapsed');
    await log(root);

    await refuse(root, 'fui:sidebar-change');
    await toggle.click();
    await expect(root, 'the app can refuse').not.toHaveAttribute('data-collapsed');

    await section.getByRole('link').first().focus();
    await toggle.evaluate((element) => element.click());
    await expect(section.locator('summary'), 'focus is not lost in a fold').toBeFocused();
    await expect(section, 'its links are not announced on the rail').toHaveJSProperty(
      'open',
      false,
    );

    const account = panel.locator('[data-part="footer"] [data-fui="dropdown"]');
    await account.locator('[popover]').evaluate((menu) => {
      menu.insertAdjacentHTML('beforeend', '<a href="#"><span data-part="label">Team</span></a>');
    });
    await account.locator('button').first().click();
    await expect(account.getByText('Team'), 'the rail hides no words in a menu').toHaveCSS(
      'opacity',
      '1',
    );
    await expect(calendar.locator('[data-part="label"]')).toHaveCSS('opacity', '0');
    await page.keyboard.press('Escape');

    // The app folds it: with an attribute, or in React with a prop that sets the same one.
    const fold = (collapsed) =>
      root.evaluate(
        (element, value) => element.toggleAttribute('data-collapsed', value),
        collapsed,
      );
    await fold(false);
    await expect(section, 'they come back with the panel').toHaveJSProperty('open', true);
    await section.getByRole('link').first().focus();
    await fold(true);
    await expect(section.locator('summary'), 'focus survives the app').toBeFocused();
    await fold(false);
    await root.evaluate((element) => {
      element.dataset.collapseMode = 'hide';
    });
    await calendar.focus();
    await fold(true);
    await expect(toggle, 'also when the whole panel goes').toBeFocused();
    await root.evaluate((element) => delete element.dataset.collapseMode);
    await log(root);

    await content.locator('[data-part="body"]').evaluate((body) => {
      const sticky = document.createElement('p');
      sticky.id = 'sticky';
      sticky.textContent = 'Sticky header';
      sticky.style = 'position: sticky; top: 0; z-index: 10; margin: 0';
      body.prepend(sticky);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const slides = () =>
      panel.evaluate((sheet) => {
        const { transitionDuration } = getComputedStyle(sheet);
        return transitionDuration.split(',').some((time) => parseFloat(time) > 0);
      });
    assert.equal(await slides(), false, 'a sheet that was never open has no way to cross the page');
    await toggle.click();
    await expect(panel).toBeVisible();
    assert.ok(await slides(), 'an open one moves');
    await expect(panel).toHaveRole('dialog');
    await expect(panel).toHaveAccessibleName('Editorial desk');
    await expect(content).toHaveJSProperty('inert', true);
    await expect(root.locator('a[aria-current="page"]')).toBeFocused();
    const first = panel.locator('button').first();
    const last = panel.locator('[data-part="footer"] button').first();
    await last.focus();
    await page.keyboard.press('Tab');
    await expect(first, 'Tab stays in the sheet').toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(last).toBeFocused();
    await page.keyboard.press('Enter');
    const menu = panel.locator('[data-part="footer"] [popover]');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu, 'the first Escape closes the menu').toBeHidden();
    await expect(panel).toBeVisible();

    const covered = await root.locator('#sticky').evaluate((sticky) => {
      sticky.scrollIntoView({ block: 'center' });
      const { left, top, height } = sticky.getBoundingClientRect();
      const front = sticky.ownerDocument.elementFromPoint(left + 40, top + height / 2);
      return Boolean(front.closest('[role="dialog"]'));
    });
    assert.ok(covered, 'the page stays under the sheet, whatever its z-index');

    // Anything can open on top of the sheet, and it has the keyboard to itself.
    await panel.locator('[data-part="footer"]').evaluate((footer) => {
      footer.insertAdjacentHTML(
        'beforeend',
        `<dialog id="on-top"><input aria-label="Title"><input aria-label="Date"></dialog>
        <div id="tip" popover>Tip</div>`,
      );
      footer.querySelector('dialog').showModal();
    });
    const dialog = panel.locator('#on-top');
    await expect(dialog.getByLabel('Title')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByLabel('Date')).toBeFocused();
    const kept = await dialog.getByLabel('Date').evaluate((field) => {
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      return field.dispatchEvent(tab);
    });
    assert.ok(kept, 'the sheet leaves Tab to the dialog');
    await page.keyboard.press('Escape');
    await expect(dialog, 'Escape closes the dialog').toBeHidden();
    await expect(panel, 'and only the dialog').toBeVisible();
    await last.focus();
    await panel.locator('#tip').evaluate((tip) => tip.showPopover());
    await page.keyboard.press('Escape');
    await expect(panel.locator('#tip')).toBeHidden();
    await expect(panel, 'a tip goes before the sheet').toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(toggle, 'focus comes back').toBeFocused();
    await expect(content).toHaveJSProperty('inert', false);
    assert.deepEqual(await log(root), [
      ['fui:sidebar-sheet', { open: true }],
      ['fui:sidebar-sheet', { open: false }],
    ]);

    await toggle.click();
    const edge = await root.boundingBox();
    await page.mouse.click(edge.x + edge.width - 12, edge.y + edge.height / 2);
    await expect(panel, 'the backdrop closes it').toBeHidden();
    await toggle.click();
    await panel.getByRole('button', { name: 'Close sidebar' }).click();
    await expect(panel).toBeHidden();
    await toggle.click();
    await calendar.click();
    await expect(panel, 'so does following a link').toBeHidden();
    await setDirection(root, 'rtl');
    await toggle.click();
    await expect(panel).toBeVisible();
    const sheet = await panel.boundingBox();
    assert.ok(sheet.x > edge.x + 12, 'the sheet comes from the other side in RTL');
    await setDirection(root, 'ltr');
    await page.setViewportSize({ width: 1366, height: 900 });
    await expect(root, 'a wide shell has no sheet').not.toHaveAttribute('data-open');
    await expect(panel).not.toHaveAttribute('role');
    await expect(content).toHaveJSProperty('inert', false);

    const guide = (await reveal(page, example, 'text-navigation')).locator('[data-fui="sidebar"]');
    await guide.getByRole('button', { name: 'Toggle sidebar' }).click();
    await expect(guide.getByRole('navigation', { name: 'Style guide' })).toBeHidden();

    const slug = 'library-filters';
    const library = (await reveal(page, example, slug)).locator('[data-fui="sidebar"]');
    const side = library.locator(':scope > [data-part="panel"]');
    const chips = side.locator('[data-part="chips"] a');
    const edit = side.getByRole('button', { name: 'Edit Photography' });
    const photo = side.locator('a[aria-current]');
    const foldLibrary = library.getByRole('button', { name: 'Toggle sidebar' });
    await expect(library.locator(':scope > :first-child')).toHaveAttribute('data-part', 'content');
    assert.equal((await at(side)).right, (await at(library)).right);
    await expect(chips).toHaveCount(6);
    assert.ok((await at(chips.last())).middle > (await at(chips.first())).middle, 'labels wrap');
    await photo.focus();
    await page.keyboard.press('Tab');
    await expect(edit).toBeFocused();
    await expect(photo.locator('[data-part="count"]')).toHaveCSS('opacity', '0');
    await page.keyboard.press('Enter');
    await side.getByLabel('Category name').fill('Landscapes');
    await side.getByRole('button', { name: 'Save' }).click();
    await expect(photo).toHaveText(/Landscapes/);
    await expect(side.getByRole('button', { name: 'Edit Landscapes' })).toBeVisible();
    await chips.first().focus();
    await library.evaluate((element) => element.setAttribute('data-collapsed', ''));
    await expect(foldLibrary).toBeFocused();
    await expect(chips.first()).toBeHidden();
    await expect(side.locator('[data-part="action"]').first()).toBeHidden();
    await photo.hover();
    const endTip = library.locator('[data-part="rail-tip"]');
    await expect(endTip).toBeVisible();
    assert.ok(Math.abs((await at(side)).left - (await at(endTip)).right - 6) <= 0.5);
    await page.keyboard.press('Escape');
    await setDirection(library, 'rtl');
    assert.equal((await at(side)).left, (await at(library)).left);
    await foldLibrary.click();
    await expect(chips.first()).toBeVisible();
    await setDirection(library, 'ltr');

    const phone = await page
      .context()
      .browser()
      .newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
      });
    try {
      phone.setDefaultTimeout(patience);
      await phone.addInitScript(
        (name) => localStorage.setItem('forma-docs-language', name),
        mode.toLowerCase(),
      );
      await openComponent(phone, origin, 'sidebar');
      await showExample(phone, slug, mode);
      const shell = previewRoot(phone.locator('[data-doc-example="' + slug + '"]'), mode).locator(
        '[data-fui="sidebar"]',
      );
      const open = shell.getByRole('button', { name: 'Toggle sidebar' });
      const sheet = shell.locator(':scope > [data-part="panel"]');
      await open.tap();
      await expect(sheet).toBeVisible();
      assert.equal((await at(sheet)).right, (await at(shell)).right);
      await expect(sheet.locator('a[aria-current] [data-part="count"]')).toHaveCSS('opacity', '1');
      const action = sheet.getByRole('button', { name: 'Edit Photography' });
      await expect(action.locator('..').locator('..')).toHaveCSS('opacity', '1');
      await action.tap();
      await sheet.getByRole('button', { name: 'Cancel' }).tap();
      await expect(sheet).toBeVisible();
      await setDirection(shell, 'rtl');
      assert.equal((await at(sheet)).left, (await at(shell)).left);
      await stayOnPage(shell);
      await sheet.getByRole('link', { name: 'Coast' }).tap();
      await expect(sheet).toBeHidden();
      await expect(open).toBeFocused();
    } finally {
      await phone.close();
    }

    if (mode === 'HTML') return;
    const app = await mount(
      page,
      `const links = (count, start) => Array.from({ length: count }, (_, at) => ({
        label: 'Story ' + (start + at), href: '#story-' + (start + at),
      }));
      function App() {
        const [current, setCurrent] = useState('#story-35');
        return (
          <>
            <button onClick={() => setCurrent('#story-1')}>Go home</button>
            <Sidebar label="Stories" current={current} style={{ '--fui-sidebar-height': '20rem' }}
              groups={[{ items: [...links(40, 0), { label: 'Archive', items: links(2, 50) }] }]}>
              <button onClick={() => setCurrent('#story-50')}>Open the archive</button>
            </Sidebar>
          </>
        );
      }`,
    );
    const stories = app.getByRole('navigation');
    await expect(stories.getByRole('link', { name: 'Story 35' })).toBeInViewport();
    const archive = app.locator('details');
    await expect(archive).toHaveJSProperty('open', false);
    await app.getByRole('button', { name: 'Open the archive' }).click();
    await expect(archive, 'the current page opens its section').toHaveJSProperty('open', true);
    await app.getByRole('button', { name: 'Go home' }).click();
    await expect(app.locator('[aria-current]')).toHaveText('Story 1');
    await expect(archive, 'which stays open').toHaveJSProperty('open', true);
  },

  tree: async ({ page, mode, example, expect, assert }) => {
    const root = example().getByRole('tree', { name: 'Issue files' });
    const item = (name) => root.getByRole('treeitem', { name });
    await record(root, 'fui:tree-expand', 'fui:tree-select');
    await expect(item(/^Tide tables/)).toHaveAttribute('aria-selected', 'true');
    await expect(item(/^Tide tables/)).toHaveAttribute('aria-level', '3');
    await expect(item(/^Photographs/)).toHaveAttribute('aria-expanded', 'false');
    assert.equal(await root.locator('[data-part="item"][tabindex="0"]').count(), 1);

    await item(/^Tide tables/).focus();
    await page.keyboard.press('ArrowDown');
    await expect(item(/^Photographs/)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(item(/^Photographs/)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(item(/^Harbor/)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(item(/^Photographs/), 'Left goes to the parent').toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(item(/^Photographs/)).toHaveAttribute('aria-expanded', 'false');
    assert.deepEqual(await log(root), [
      [
        'fui:tree-expand',
        {
          value: 'photographs',
          expanded: true,
          values: ['issue-12', 'stories', 'photographs'],
        },
      ],
      [
        'fui:tree-expand',
        { value: 'photographs', expanded: false, values: ['issue-12', 'stories'] },
      ],
    ]);
    await page.keyboard.press('Home');
    await expect(item(/^Issue 12/)).toBeFocused();
    await page.keyboard.press('End');
    await expect(item(/^Contracts/)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(item(/^Contracts/)).toHaveAttribute('aria-selected', 'false');
    await page.keyboard.type('co');
    await expect(item(/^Cover/), 'typing finds an item').toBeFocused();
    await page.keyboard.press('Space');
    await expect(item(/^Cover/)).toHaveAttribute('aria-selected', 'true');
    assert.deepEqual(await log(root), [['fui:tree-select', { value: 'cover' }]]);
    assert.equal(await root.locator('[aria-selected="true"]').count(), 1);

    await refuse(root, 'fui:tree-select');
    await item(/^Working/).click();
    await expect(item(/^Cover/), 'the app can refuse').toHaveAttribute('aria-selected', 'true');
    await log(root);
    await item(/^Issue 11/)
      .locator('[data-part="chevron"]')
      .click();
    await expect(item(/^Issue 11/)).toHaveAttribute('aria-expanded', 'true');
    await expect(item(/^Issue 11/), 'the chevron only folds').toHaveAttribute(
      'aria-selected',
      'false',
    );
    await item(/^Working/).focus();
    await item(/^Issue 12/)
      .locator('[data-part="chevron"]')
      .click();
    await expect(item(/^Issue 12/), 'focus climbs out of a closed branch').toBeFocused();

    await setDirection(root, 'rtl');
    await page.keyboard.press('ArrowLeft');
    await expect(item(/^Issue 12/)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(item(/^Issue 12/)).toHaveAttribute('aria-expanded', 'false');
    await setDirection(root, 'ltr');

    const sections = (await reveal(page, example, 'page-sections')).getByRole('tree');
    await stayOnPage(sections);
    const pictures = sections.getByRole('treeitem', { name: 'Pictures' });
    await expect(pictures).toHaveAttribute('href', /guide=pictures/);
    await pictures.focus();
    await page.keyboard.press('Enter');
    await expect(pictures).toHaveAttribute('aria-selected', 'true');
    await expect(pictures).toHaveAttribute('aria-expanded', 'true');
    await pictures.click();
    await expect(pictures, 'a second visit does not fold it').toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await sections.getByRole('treeitem', { name: 'Writing' }).click({ modifiers: ['Shift'] });
    await expect(pictures, 'a new window changes nothing here').toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Two marks at once, a field in a row, an empty branch, and a very long list.
    const probe = await root.evaluate((tree) => {
      const row = (value, rest = '') =>
        `<li data-value="${value}"><div data-part="item"><span data-part="label">${value}</span></div>${rest}</li>`;
      const added = document.createElement('template');
      added.innerHTML =
        row('empty', '<ul></ul>') +
        Array.from({ length: 5000 }, (_, index) => row('file-' + index)).join('');
      const nodes = [...added.content.children];
      nodes[0].setAttribute('data-expanded', '');
      nodes[1].setAttribute('data-selected', '');
      nodes[2].querySelector('[data-part="label"]').innerHTML = '<input value="Harbor">';
      tree.append(...nodes);
      const start = performance.now();
      tree.dispatchEvent(new Event('fui:refresh'));
      const time = performance.now() - start;
      const input = tree.querySelector('input');
      const key = (target, name) => {
        const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        return target.dispatchEvent(event);
      };
      const typed = key(input, ' ') && key(input, '*');
      const empty = nodes[0].querySelector('[data-part="item"]');
      empty.focus();
      key(empty, 'ArrowRight');
      const stayed = tree.ownerDocument.activeElement === empty;
      const observer = new MutationObserver(() => {});
      observer.observe(tree, { attributes: true, subtree: true });
      nodes[5].querySelector('[data-part="item"]').click();
      const writes = observer.takeRecords().length;
      tree.dispatchEvent(new Event('fui:refresh'));
      const refresh = observer.takeRecords().length;
      observer.disconnect();
      const chosen = [...tree.querySelectorAll('[aria-selected="true"]')].map(
        (item) => item.textContent,
      );
      for (const node of nodes) node.remove();
      return { time, typed, stayed, chosen, writes, refresh };
    });
    assert.ok(probe.time < 500, 'a long list takes ' + Math.round(probe.time) + ' ms');
    assert.ok(probe.typed, 'a field in a row keeps its keys');
    assert.ok(probe.stayed, 'an empty branch has nowhere to go');
    assert.deepEqual(probe.chosen, ['file-4'], 'one item is selected');
    assert.ok(probe.writes <= 6, 'only selection and the tab stops change');
    assert.equal(probe.refresh, 0, 'refresh leaves unchanged rows alone');

    if (mode === 'HTML') {
      // Move the tab stop before either tree has focus, then move one with focus.
      await root.evaluate((tree) => {
        for (const name of ['AB', 'CD']) {
          const list = document.createElement('ul');
          list.dataset.fui = 'tree';
          list.setAttribute('aria-label', name);
          list.innerHTML = [...name]
            .map((value) => `<li data-value="${value}"><div data-part="item">${value}</div></li>`)
            .join('');
          tree.after(list);
        }
      });
      const ab = example().getByRole('tree', { name: 'AB', exact: true });
      const cd = example().getByRole('tree', { name: 'CD', exact: true });
      const stop = (tree) => tree.locator('[tabindex="0"]');
      await expect(stop(ab)).toHaveText('A');
      await expect(stop(cd)).toHaveText('C');
      await ab.evaluate((tree) => tree.previousElementSibling.append(tree.firstElementChild));
      await expect(stop(ab)).toHaveText('B');
      await expect(stop(cd)).toHaveText('C');
      await stop(cd).focus();
      await cd.evaluate((tree) => tree.nextElementSibling.append(tree.firstElementChild));
      await expect(stop(cd)).toHaveText('D');
      await expect(stop(cd)).toBeFocused();
      await expect(stop(ab)).toHaveText('B');

      // A tree that goes takes along what the script wrote on a row, and not what the page did.
      const left = await root.evaluate(async (tree) => {
        const row = tree.querySelector('[data-part="item"]');
        row.setAttribute('aria-label', 'Start here');
        tree.remove();
        await new Promise((resolve) => setTimeout(resolve, 50));
        return ['aria-label', 'role'].map((name) => row.getAttribute(name));
      });
      assert.deepEqual(left, ['Start here', null]);
      return;
    }
    const app = await mount(
      page,
      `const files = ['Drafts', 'Photographs', 'Contracts'].map((label) => ({
        value: label, label, items: [{ value: label + '/1', label: label + ' 1' }],
      }));
      function App() {
        const [without, setWithout] = useState();
        const [open, setOpen] = useState(['Drafts', 'Photographs']);
        const [multiple, setMultiple] = useState(false);
        const [picked, setPicked] = useState('Drafts');
        const items = files.filter(({ value }) => value !== without);
        return (
          <>
            <button onClick={() => setWithout('Photographs')}>Filter</button>
            <button onClick={() => setWithout()}>Show all</button>
            <Tree label="Own state" items={items} defaultSelected="Photographs" />
            <Tree label="App state" items={items} expanded={open} onExpandedChange={setOpen} />
            <button onClick={() => setMultiple(!multiple)}>Change selection mode</button>
            <Tree label="Selection" items={files} selection={multiple ? 'multiple' : 'single'}
              selected={multiple ? ['Contracts/1'] : picked} onSelectedChange={setPicked} />
          </>
        );
      }`,
    );
    const own = app.getByRole('tree', { name: 'Own state' });
    const mine = app.getByRole('tree', { name: 'App state' });
    const branch = (tree, name) => tree.getByRole('treeitem', { name, exact: true });
    const filter = app.getByRole('button', { name: 'Filter' });
    const showAll = app.getByRole('button', { name: 'Show all' });
    await branch(own, 'Photographs').click();
    await branch(own, 'Contracts').click();
    await branch(mine, 'Drafts').click();
    await filter.click();
    await expect(branch(own, 'Photographs')).toHaveCount(0);
    await branch(mine, 'Contracts').click();
    await showAll.click();
    await expect(own.locator('[aria-selected="true"]'), 'old marks stay away').toHaveText(
      'Contracts',
    );
    await expect(branch(own, 'Photographs'), 'it comes back open').toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await branch(own, 'Drafts').click();
    await expect(own.locator('[aria-selected="true"]')).toHaveText('Drafts');
    const states = mine.locator('[aria-level="1"]');
    await expect
      .poll(() => states.evaluateAll((items) => items.map((item) => item.ariaExpanded)))
      .toEqual(['false', 'true', 'true']);

    const selection = app.getByRole('tree', { name: 'Selection' });
    const change = app.getByRole('button', { name: 'Change selection mode' });
    await expect(selection.locator('[aria-selected="true"]')).toHaveText('Drafts');
    await selection.evaluate((tree) => {
      tree.writes = 0;
      tree.observer = new MutationObserver((records) => (tree.writes += records.length));
      tree.observer.observe(tree, { attributes: true, subtree: true });
    });
    await branch(selection, 'Photographs').focus();
    await page.keyboard.press('Space');
    await expect(selection.locator('[aria-selected="true"]')).toHaveText('Photographs');
    assert.ok(
      await selection.evaluate((tree) => {
        tree.observer.disconnect();
        return tree.writes <= 6;
      }),
      'controlled selection changes only selection and tab stops',
    );
    await change.click();
    await expect(selection).toHaveAttribute('aria-multiselectable', 'true');
    await expect(selection.locator('[aria-selected]')).toHaveCount(0);
    await expect(selection.locator('[aria-checked="true"]')).toHaveText([
      'Contracts',
      'Contracts 1',
    ]);
    await expect(branch(selection, 'Photographs')).toHaveAttribute('aria-checked', 'false');
    await change.click();
    await expect(selection).not.toHaveAttribute('aria-multiselectable');
    await expect(selection.locator('[aria-checked]')).toHaveCount(0);
    await expect(selection.locator('[aria-selected="true"]')).toHaveText('Photographs');
    await expect(branch(selection, 'Contracts')).toHaveAttribute('aria-selected', 'false');
  },

  resizable: async ({ page, mode, example, expect, assert }) => {
    const root = example().locator('[data-fui="resizable"]');
    const handle = root.getByRole('separator', { name: 'Stories' });
    const value = async (locator = handle) => Number(await locator.getAttribute('aria-valuenow'));
    await record(root, 'fui:resize');
    await expect(handle).toHaveAttribute('aria-valuenow', '28');
    await expect(handle, 'it can close').toHaveAttribute('aria-valuemin', '0');
    await expect(handle).toHaveAttribute('aria-valuemax', '42');

    await handle.focus();
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await log(root), [['fui:resize', { sizes: [30, 42, 28] }]]);
    await page.keyboard.press('Shift+ArrowRight');
    assert.equal(await value(), 40);
    await page.keyboard.press('Home');
    assert.equal(await value(), 22);
    await log(root);
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await log(root), [], 'nothing happens past the limit');
    await page.keyboard.press('End');
    assert.equal(await value(), 42);
    await handle.dblclick();
    assert.equal(await value(), 28, 'a double click restores it');

    const drag = async (locator, distance, vertical = false) => {
      const { x, y, width, height } = await locator.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      const [dx, dy] = vertical ? [0, distance] : [distance, 0];
      await page.mouse.move(x + dx, y + dy, { steps: 6 });
    };
    const total = await width(root);
    const ring = () =>
      handle.evaluate((element) => getComputedStyle(element, '::after').insetInline);
    await drag(handle, total * 0.1);
    await expect(root).toHaveAttribute('data-dragging', '');
    await page.mouse.up();
    await expect(root).not.toHaveAttribute('data-dragging');
    assert.ok(Math.abs((await value()) - 38) <= 1, 'the separator follows the pointer');
    await expect(handle).toBeFocused();
    assert.equal(
      await root.evaluate((element) => String(element.ownerDocument.getSelection())),
      '',
      'a drag selects no text',
    );
    assert.equal(await ring(), '0px', 'a drag leaves no focus ring');
    await page.keyboard.press('ArrowLeft');
    // Firefox still knows that the focus came with the mouse.
    if (engine !== 'firefox') assert.equal(await ring(), '-1px', 'the first key brings it');
    const before = await value();
    await drag(handle, -total * 0.1);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await value(), before, 'Escape cancels a drag');

    await setDirection(root, 'rtl');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await value(), before + 2, 'arrows flip in RTL');
    await drag(handle, total * 0.1);
    await page.mouse.up();
    assert.ok((await value()) < before, 'so does the pointer');
    await setDirection(root, 'ltr');

    // A click that goes nowhere offers the steps as buttons.
    const steps = root.locator('xpath=ancestor::body').locator('[data-part="steps"]');
    const still = await value();
    await page.waitForTimeout(400);
    await expect(steps, 'a drag is no click').toHaveCount(0);
    await handle.click();
    await steps.getByRole('button', { name: 'Smaller' }).click();
    assert.equal(await value(), still - 5);
    await steps.getByRole('button', { name: 'Larger' }).click();
    assert.equal(await value(), still);
    await page.keyboard.press('Escape');
    await expect(steps).toHaveCount(0);

    const panel = root.locator(':scope > [data-part="panel"]');
    await handle.focus();
    const open = await value();
    await page.keyboard.press('Enter');
    assert.equal(await value(), 0);
    await expect(panel.first()).toHaveJSProperty('inert', true);
    await expect(panel.first()).toBeHidden();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await value(), 0, 'a closed panel cannot get smaller');
    await page.keyboard.press('Enter');
    assert.equal(await value(), open, 'it opens at its last size');
    await drag(handle, -total * 0.25);
    await page.mouse.up();
    assert.equal(await value(), 0, 'dragging it shut closes it');
    await page.keyboard.press('ArrowRight');
    await expect(panel.first()).toBeVisible();

    const side = (await reveal(page, example, 'always-side-by-side')).getByRole('separator');
    await expect(side).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(root.getByRole('separator'), 'no room for separators').toHaveCount(0);
    const tops = await panel.evaluateAll((panels) =>
      panels.map((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return [Math.round(top), Math.round(bottom), element.scrollHeight - element.clientHeight];
      }),
    );
    assert.ok(tops[0][1] <= tops[1][0] && tops[1][1] <= tops[2][0], 'the panels stack');
    assert.deepEqual(new Set(tops.map((sizes) => sizes[2])), new Set([0]), 'at natural height');
    await expect(side, 'unless the app keeps them side by side').toBeVisible();
    await page.setViewportSize({ width: 1366, height: 900 });
    await expect(root.getByRole('separator')).toHaveCount(2);

    const stacked = (await reveal(page, example, 'stacked-panels')).getByRole('separator');
    await expect(stacked).toHaveAttribute('aria-orientation', 'horizontal');
    await expect(stacked).toHaveAttribute('aria-valuenow');
    const rows = await value(stacked);
    await stacked.focus();
    await page.keyboard.press('ArrowUp');
    assert.equal(await value(stacked), rows - 2);
    await drag(stacked, 30, true);
    await page.mouse.up();
    assert.ok((await value(stacked)) > rows, 'rows resize along the other axis');

    const notes = await reveal(page, example, 'panel-button');
    const button = notes.getByRole('button', { name: 'Notes' });
    const drawer = notes.locator('#story-notes-panel-notes');
    const story = notes.getByRole('separator', { name: 'Story' });
    await expect(story).toHaveAttribute('aria-valuenow');
    const wide = await value(story);
    await button.click();
    await expect(drawer, 'the app closes a panel').toHaveJSProperty('inert', true);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    assert.equal(await value(story), 100);
    await button.click();
    await expect(drawer).toHaveJSProperty('inert', false);
    assert.equal(await value(story), wide, 'and opens it at its size');
    await story.press('Enter');
    await expect(button, 'the separator tells the app').toHaveAttribute('aria-expanded', 'false');
    await story.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    if (mode === 'HTML') {
      const group = notes.locator('[data-fui="resizable"]');
      await refuse(group, 'fui:panel-change');
      await story.press('Enter');
      assert.equal(await value(story), wide, 'the app can refuse');
      // The script starts again, and then again with a saved size of 0.
      const restart = (sizes) =>
        group.evaluate(async (element, list) => {
          const copy = list ? element.cloneNode(true) : element;
          const parts = copy.querySelectorAll(':scope > [data-part="panel"]');
          list?.forEach((size, index) => {
            parts[index].style.setProperty('--fui-panel-size', size);
          });
          const next = element.nextSibling;
          element.remove();
          await new Promise((resolve) => setTimeout(resolve));
          next.before(copy);
        }, sizes);
      await story.press('Enter');
      await restart();
      await expect(story).toHaveAttribute('aria-valuenow', '100');
      await story.press('Enter');
      await expect(story, 'it still knows the size').toHaveAttribute('aria-valuenow', String(wide));
      await restart([100, 0]);
      await expect(story).toHaveAttribute('aria-valuenow', '100');
      await expect(drawer, 'a saved 0 is a closed panel').toHaveAttribute('data-collapsed', '');
      return;
    }
    const app = await mount(
      page,
      `function App() {
        const [list, setList] = useState(true);
        const [closed, setClosed] = useState(true);
        const [locked, setLocked] = useState(false);
        const panel = (label, rest) => ({ value: label, label, content: label, ...rest });
        return (
          <>
            <button onClick={() => setList(!list)}>List</button>
            <button onClick={() => setClosed(!closed)}>Side</button>
            <button onClick={() => setLocked(true)}>Lock</button>
            <Resizable id="kept" style={{ blockSize: 120 }} panels={[
              ...(list ? [panel('List', { defaultSize: 30 })] : []),
              panel('Editor', { content: <textarea aria-label="Draft" /> }),
              panel('Side', { defaultSize: 20, collapsible: true, collapsed: closed,
                onCollapsedChange: (next) => locked || setClosed(next) }),
            ]} />
            <Resizable id="strict" style={{ blockSize: 120 }} panels={[
              panel('Pages', { defaultSize: 20, collapsible: true, defaultCollapsed: true }),
              panel('Spread'),
            ]} />
            <Resizable id="saved" style={{ blockSize: 120 }} panels={[0, 60, 40].map((size, at) =>
              panel('Saved ' + at, { defaultSize: size, collapsible: true }))} />
          </>
        );
      }`,
    );
    const sizes = (id) =>
      app
        .locator(`#${id} > [data-part="panel"]`)
        .evaluateAll((panels) =>
          panels.map((element) =>
            Math.round(Number(element.style.getPropertyValue('--fui-panel-size'))),
          ),
        );
    const has = (id, list) => expect.poll(() => sizes(id)).toEqual(list);
    await has('saved', [0, 60, 40]);
    await has('strict', [0, 100]);
    await app.getByRole('separator', { name: 'Pages' }).press('Enter');
    await has('strict', [20, 80]);

    await has('kept', [30, 70, 0]);
    await app.getByRole('button', { name: 'Side' }).click();
    await has('kept', [30, 50, 20]);
    const editor = app.getByRole('separator', { name: 'Editor' });
    await editor.press('Enter');
    await has('kept', [30, 70, 0]);
    await editor.press('Enter');
    await has('kept', [30, 50, 20]);
    await app.getByRole('button', { name: 'Lock' }).click();
    await editor.press('Enter');
    // Not past the window, where the Firefox of Playwright loses the end of a press.
    await drag(editor, 250);
    await page.mouse.up();
    await expect(app.locator('#kept-panel-Side'), 'a refusal holds').not.toHaveAttribute(
      'data-collapsed',
    );
    await app.getByLabel('Draft').fill('Low water at six');
    await app.getByRole('button', { name: 'List' }).click();
    await expect(app.locator('#kept-panel-List')).toHaveCount(0);
    await expect(app.getByLabel('Draft'), 'the others keep their content').toHaveValue(
      'Low water at six',
    );
  },

  stepper: async ({ page, mode, example, expect, assert }) => {
    const root = example().getByRole('list', { name: 'Publish a story' });
    const steps = root.getByRole('listitem');
    await expect(steps).toHaveCount(4);
    await expect(steps.nth(0)).toContainText('Completed');
    await expect(root.locator('[aria-current="step"]')).toContainText('In progress');
    await expect(root.locator('[aria-current="step"]')).toContainText('Review');
    await expect(steps.nth(3)).toContainText('Not started');
    for (const direction of ['ltr', 'rtl']) {
      await setDirection(root, direction);
      const gap = await root.evaluate((list) => {
        const edges = (element) => element.getBoundingClientRect();
        const rtl = getComputedStyle(list).direction === 'rtl';
        const words = [...list.lastElementChild.querySelectorAll('[data-part="label"], small')];
        return rtl
          ? Math.min(...words.map((word) => edges(word).left)) - edges(list).left
          : edges(list).right - Math.max(...words.map((word) => edges(word).right));
      });
      assert.ok(Math.abs(gap) < 1, 'the last step ends on the edge in ' + direction);
    }
    await setDirection(root, 'ltr');
    const links = (await reveal(page, example, 'linked-steps')).getByRole('link');
    await expect(links).toHaveCount(2);
    const rows = (await reveal(page, example, 'vertical-steps')).locator('li');
    assert.equal(await width(rows.last()), await width(rows.first()), 'a row keeps its width');
    const failed = await reveal(page, example, 'failed-step');
    await expect(failed.locator('[aria-current="step"]')).toContainText('Needs attention');

    const flow = await reveal(page, example, 'revisit-steps');
    const next = flow.getByRole('button', { name: 'Continue' });
    const current = flow.locator('[aria-current="step"]');
    await expect(flow.getByRole('button', { name: /Date/ })).toHaveCount(0);
    await flow.getByLabel('Pico').check();
    await next.click();
    await expect(current).toContainText('Date');
    await expect(flow.getByLabel('Publication date')).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    const title = flow.getByRole('button', { name: /Title/ });
    await title.focus();
    await expect(title.locator('[data-part="marker"]'), 'the ring is on the marker').toHaveCSS(
      'outline-style',
      'solid',
    );
    await expect(title).toHaveCSS('outline-style', 'none');
    await title.click();
    await expect(current).toContainText('Title');
    await expect(flow.getByRole('button', { name: 'Back' })).toBeDisabled();
    await expect(flow.getByRole('button', { name: /Date/ }), 'reached once').toBeVisible();
    await expect(flow.getByRole('button', { name: /Date/ }), 'but not done').toContainText(
      'Not started',
    );
    await expect(flow.getByRole('button', { name: /Confirm/ })).toHaveCount(0);
    await next.click();
    await expect(flow.getByLabel('Pico'), 'the form keeps its answers').toBeChecked();
    await next.click();
    await next.click();
    await flow.getByRole('button', { name: 'Create edition' }).click();
    await expect(flow.locator('li').filter({ hasText: 'Completed' })).toHaveCount(4);
    await flow.getByRole('button', { name: 'Start again' }).click();
    await expect(current).toContainText('Title');
    await next.click();
    await flow.getByRole('button', { name: 'Back' }).press('Enter');
    await expect(next, 'the focus does not go with the button that is switched off').toBeFocused();

    await page.setViewportSize({ width: 320, height: 800 });
    const words = (index) => steps.nth(index).locator('[data-part="text"]');
    await expect.poll(() => width(words(0))).toBeLessThan(2);
    assert.ok((await width(words(2))) > 40, 'the step on screen keeps its name');
    for (const direction of ['ltr', 'rtl']) {
      await setDirection(root, direction);
      const under = await steps.nth(2).evaluate((step) => {
        const box = (part) => step.querySelector(`[data-part="${part}"]`).getBoundingClientRect();
        const [marker, name] = [box('marker'), box('label')];
        return name.left <= marker.left && name.right >= marker.right;
      });
      assert.ok(under, 'the name sits under its own marker in ' + direction);
    }
    await setDirection(root, 'ltr');
    const row = await steps.evaluateAll((items) =>
      items.map((step) => step.querySelector('[data-part="marker"]').getBoundingClientRect().top),
    );
    assert.equal(new Set(row.map(Math.round)).size, 1, 'the markers share a line');
    assert.ok(
      await root.evaluate((element) => element.scrollWidth <= element.clientWidth),
      'nothing spills out',
    );

    const named = () =>
      steps.evaluateAll(
        (items) =>
          items.filter(
            (step) => step.querySelector('[data-part="text"]').getBoundingClientRect().width > 2,
          ).length,
      );
    await page.setViewportSize({ width: 1366, height: 900 });
    await expect.poll(named).toBe(4);
    await root.evaluate((element) => {
      while (element.children.length < 12) element.append(element.lastElementChild.cloneNode(true));
    });
    await expect.poll(named, 'more steps need more room').toBe(1);
    await page.setViewportSize({ width: 320, height: 800 });
    const spill = await root.evaluate((element) => {
      const { right } = element.getBoundingClientRect();
      const last = element.lastElementChild.querySelector('[data-part="marker"]');
      return last.getBoundingClientRect().right - right;
    });
    assert.ok(spill < 1, 'twelve steps fit a phone');
    await root.evaluate((element) => {
      while (element.children.length > 4) element.lastElementChild.remove();
    });

    if (mode === 'HTML') return;
    const app = await mount(
      page,
      `const steps = ['Write', 'Review'].map((label) => ({ value: label, label }));
      const App = () => (
        <>
          <Stepper label="Loading" steps={steps} current="typo" />
          <Stepper label="Finished" steps={steps} complete />
        </>
      );`,
    );
    const stateOf = (name) => app.getByRole('list', { name }).locator('[data-part="state"]');
    await expect(stateOf('Loading')).toHaveText(['Not started', 'Not started']);
    await expect(stateOf('Finished')).toHaveText(['Completed', 'Completed']);
  },
};
