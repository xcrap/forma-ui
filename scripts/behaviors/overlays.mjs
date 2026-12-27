import { engine } from '../engine.mjs';
import { selectLanguage, showExample } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';

/*
  Each key is a catalog id. The function runs once in HTML and once in React, on a fresh page.
  example() is the default example, example('slug') a variant, both as a Playwright locator.
*/

/** Record what an overlay reports and why, and refuse every request while data-refuse is set on it. */
const follow = (target) =>
  target.evaluate((element) => {
    element.dataset.log = element.dataset.why = '';
    element.addEventListener('fui:before-open-change', (event) => {
      if ('refuse' in element.dataset) event.preventDefault();
    });
    element.addEventListener('fui:open-change', (event) => {
      element.dataset.log += event.detail.open ? 'open ' : 'close ';
      element.dataset.why += (event.detail.reason ?? 'script') + ' ';
    });
  });
const refuse = (target, on) =>
  target.evaluate((element, on) => element.toggleAttribute('data-refuse', on), on);

/** Open, close, refuse and reopen one overlay from its button, the keyboard and a script. */
async function checkOpenState({ page, expect }, { target, trigger, surface, open }) {
  const reported = (log) => expect(target).toHaveAttribute('data-log', log);
  await follow(target);

  await trigger.click();
  await expect(surface).toBeVisible();
  await reported('open ');
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await reported('open close ');
  await expect(trigger).toBeFocused();

  await refuse(target, true);
  await trigger.click();
  await expect(surface).toBeHidden();
  await refuse(target, false);
  await trigger.click();
  await expect(surface).toBeVisible();
  await reported('open close open ');

  await refuse(target, true);
  for (let press = 0; press < 3; press++) await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await expect(surface).toBeVisible();
  await refuse(target, false);
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();

  // A script is reported but never asked.
  await refuse(target, true);
  await surface.evaluate((element, open) => element[open](), open);
  await expect(surface).toBeVisible();
  await reported('open close open close open ');
  await refuse(target, false);
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await expect(trigger).toBeFocused();
  await reported('open close open close open close ');
  const why = 'trigger escape trigger escape script escape ';
  await expect(target).toHaveAttribute('data-why', why);
}

/** The panel opens whole on the side with room for it. When neither has enough it scrolls. */
async function checkPlacement({ page, expect }, { root, trigger, panel }) {
  const open = async (place, rows, expected) => {
    await root.evaluate(
      (element, [place, rows]) => {
        // Near the start edge, so the trigger keeps one line and the room above and below is known.
        element.style.cssText = 'position: fixed; inset-inline-start: 1rem; ' + place;
        const line = element.ownerDocument.createElement('div');
        line.textContent = 'One more line';
        for (let row = 0; row < rows; row++)
          element.querySelector('[popover]').append(line.cloneNode(true));
      },
      [place, rows],
    );
    // From the keyboard, because the page can lie over the place where the trigger is now.
    await trigger.press('Enter');
    await expect(panel).toBeVisible();
    const placed = () =>
      root.evaluate((element) => {
        const { innerHeight } = element.ownerDocument.defaultView;
        const panel = element.querySelector('[popover]');
        const box = panel.getBoundingClientRect();
        const button = element.querySelector('button').getBoundingClientRect();
        const whole = panel.scrollHeight <= panel.clientHeight;
        return {
          side: box.top >= button.bottom ? 'below' : box.bottom <= button.top ? 'above' : 'over it',
          whole,
          inWindow: box.top >= 0 && box.bottom <= innerHeight,
          sliver: !whole && box.height < innerHeight * 0.3,
        };
      });
    await expect.poll(placed).toEqual({ inWindow: true, sliver: false, ...expected });
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  };
  await open('inset-block-start: 5rem', 0, { side: 'below', whole: true });
  await open('inset-block-end: 0.5rem', 0, { side: 'above', whole: true });
  await open('inset-block-start: 40%', 60, { side: 'below', whole: false });
  await open('inset-block-end: 40%', 0, { side: 'above', whole: false });
}

/** A dialog written inside a panel can be seen, used and left, also when the panel closes under it. */
async function checkDialogInside({ page, mode, expect }, { root, trigger, panel }) {
  // Only HTML follows a dialog that arrives like this. In React it takes the Dialog component.
  const focusReturns = async () => mode === 'HTML' && (await expect(trigger).toBeFocused());
  await panel.evaluate((element) => {
    const holder = element.ownerDocument.createElement('div');
    holder.innerHTML =
      '<button type="button">Clear the queue</button>' +
      '<dialog data-fui="dialog" aria-label="Clear the queue?"><button type="button">Clear</button></dialog>';
    const [opener, dialog] = holder.children;
    opener.addEventListener('click', () => dialog.showModal());
    element.append(holder);
  });
  const opener = panel.getByText('Clear the queue', { exact: true });
  const dialog = root.locator('dialog');
  for (const panelCloses of [false, true]) {
    await trigger.press('Enter');
    await opener.press('Enter');
    await expect(dialog).toBeVisible();
    if (panelCloses) await panel.evaluate((element) => element.hidePopover());
    await page.waitForTimeout(200);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Clear' }).click({ trial: true });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    if (panelCloses) await focusReturns();
    // The next Escape is for the panel, if it is still there. Then the page can be used again.
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await focusReturns();
  }
  await trigger.click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await opener.locator('..').evaluate((element) => element.remove());
}

/** Press one key where the focus is. Playwright has no key for a letter with an accent. */
/** A menu can load its rows when it opens. */
async function checkLateRows({ page, expect }, { trigger, menu }) {
  await menu.evaluate((element) => {
    const rows = [...element.childNodes];
    element.replaceChildren();
    element.addEventListener('beforetoggle', () => setTimeout(() => element.append(...rows), 60), {
      once: true,
    });
  });
  await trigger.click();
  await expect(menu.locator('[role^="menuitem"]').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
}

/**
 * The browser places the panel, also where it cannot size it to its content, and a script does where
 * a popover cannot be told its anchor. In all of them it is in the same place, and as tall as what a
 * search leaves in it.
 */
async function checkOlderPlacement(context) {
  const { page, mode, expect } = context;
  async function measure() {
    const root = await variant(context, 'filter-a-long-list');
    const trigger = root.locator('button[popovertarget]');
    const panel = root.locator('[data-part="panel"]');
    // Near the end of the window, where there is no room for it below.
    await trigger.evaluate((button) => {
      const { parentElement } = button;
      parentElement.style.cssText = 'position: fixed; z-index: 99; inset: auto auto 5rem 40%';
    });
    await trigger.click();
    await expect(panel).toBeVisible();
    const box = () =>
      panel.evaluate(async (element) => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const button = element.parentElement.querySelector('button').getBoundingClientRect();
        const { left, bottom, height } = element.getBoundingClientRect();
        return [left - button.left, button.top - bottom, height].map(Math.round);
      });
    const all = await box();
    await panel.locator('input').fill('zz');
    const none = await box();
    const script = await panel.evaluate((element) => element.hasAttribute('data-placed'));
    return { all, none, script };
  }
  const now = await measure();
  expect(now.none[2], 'it shrinks with its rows').toBeLessThan(now.all[2]);
  expect(now.script).toBe(false);
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...query) => !String(query).includes('calc-size') && supports(...query);
  });
  await page.reload();
  await selectLanguage(page, mode);
  expect(await measure(), 'without calc-size()').toEqual(now);
  await page.addInitScript(() => delete ToggleEvent.prototype.source);
  await page.reload();
  await selectLanguage(page, mode);
  const placed = await measure();
  expect(placed.script, 'without a source').toBe(true);
  expect(placed.all.slice(0, 2)).toEqual(now.all.slice(0, 2));
}

const pressLetter = (target, key) =>
  target.evaluate(
    ({ ownerDocument }, key) =>
      ownerDocument.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      ),
    key,
  );

// Playwright's own click can scroll the page first, and that press then lands outside the menu.
async function pointAndClick(page, target) {
  await target.waitFor();
  await target.evaluate((element) =>
    Promise.all(
      element
        .closest('[popover]')
        .getAnimations({ subtree: true })
        // One that follows the scroll position never ends.
        .filter(({ timeline }) => timeline === element.ownerDocument.timeline)
        .map((animation) => animation.finished.catch(() => {})),
    ),
  );
  const { x, y, width, height } = await target.boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2);
}

/** A variant mounts when it comes near the window, and moves while the ones above it load. */
async function variant({ page, example }, slug) {
  const section = page.locator('[data-doc-example="' + slug + '"]');
  await showExample(page, slug);
  await example(slug).locator('[data-fui]').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(300);
  await section.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  return example(slug);
}

/** How many rows look highlighted. */
const highlighted = (rows) =>
  rows.evaluateAll(
    (all) =>
      all.filter((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
  );

/** Arrow keys and the pointer take turns, and one row stays highlighted throughout. */
async function checkOneHighlight({ page, assert }, rows) {
  const last = (await rows.count()) - 1;
  for (const step of [
    () => page.keyboard.press('ArrowDown'),
    () => rows.nth(last).hover(),
    () => page.keyboard.press('ArrowUp'),
    () => rows.nth(0).hover(),
    () => page.keyboard.press('ArrowDown'),
  ]) {
    await step();
    assert.equal(await highlighted(rows), 1, 'One row is highlighted after ' + step);
  }
}

/** An “Undo” draws the list anew, so the button that had the focus is another one by then. */
async function checkWayBack({ page, expect }, root, region) {
  await region.evaluate(async (element) => {
    const { notify } = await import('/forma/src/index.js');
    const list = element.ownerDocument.createElement('ul');
    element.before(list);
    const draw = (first) => {
      list.innerHTML = ['Corvo', 'Faial', 'Pico']
        .map((name) => `<li><a href="#${name}">${name}</a> ${first(name)}</li>`)
        .join('');
    };
    list.show = (before, after) => {
      const button = (text) => (name) =>
        `<button type="button" ${text.replaceAll('*', name)}</button>`;
      draw(button(before));
      list.querySelectorAll('button')[1].focus();
      notify(element, 'Changed', { action: { label: 'Undo', onClick: () => draw(button(after)) } });
    };
    list.id = 'way-back';
  });
  const list = root.locator('#way-back');
  const show = (...both) => list.evaluate((element, both) => element.show(...both), both);
  for (const [what, before, after = before] of [
    ['with the same name', 'aria-label="Actions for *">⋯'],
    ['with the same id', 'id="pause-*">Pause', 'id="pause-*">Resume'],
    ['with the same value', 'data-value="*">Pause', 'data-value="*">Resume'],
  ]) {
    await show(before, after);
    await page.keyboard.press('F6');
    await expect(region.getByRole('button', { name: 'Undo' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(list.getByRole('button').nth(1), what).toBeFocused();
  }
  // Nothing says which button it was, so the row in its place is the nearest.
  await show('>Pause', '>Resume');
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('link').nth(1), 'in the same row').toBeFocused();
}

export default {
  dialog: async (context) => {
    const { page, mode, example, expect } = context;
    const overview = example();
    const trigger = overview.getByRole('button', { name: 'View checklist' });
    const checklist = overview.locator('dialog').first();
    await checkOpenState(context, {
      target: checklist,
      trigger,
      surface: checklist,
      open: 'showModal',
    });

    // Unsaved changes: the refused close asks in a second dialog, which has the next Escape.
    await checklist.evaluate((element) => {
      const question = element.ownerDocument.createElement('dialog');
      question.dataset.fui = 'dialog';
      question.setAttribute('aria-label', 'Discard changes?');
      question.innerHTML = '<button type="button">Keep editing</button>';
      element.after(question);
      element.addEventListener('fui:before-open-change', (event) => {
        if (event.detail.open || !question.isConnected) return;
        event.preventDefault();
        question.showModal();
      });
    });
    const question = overview.getByRole('dialog', { name: 'Discard changes?' });
    await trigger.click();
    for (let round = 0; round < 3; round++) {
      await page.keyboard.press('Escape');
      await expect(question).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(question).toBeHidden();
      await expect(checklist).toBeVisible();
    }
    await overview
      .locator('dialog')
      .nth(1)
      .evaluate((element) => element.remove());
    await page.keyboard.press('Escape');
    await expect(checklist).toBeHidden();

    // From a menu item. The item is gone by the time it closes, so focus goes to the menu button.
    const menu = await variant(context, 'opened-from-a-menu');
    const actions = menu.getByRole('button', { name: 'Story actions' });
    const rename = menu.getByRole('dialog', { name: 'Rename story' });
    for (const title of ['Harbor at night', 'Night boats']) {
      await actions.press('Enter');
      await page.keyboard.press('Enter');
      await expect(rename).toBeVisible();
      await rename.getByLabel('Title').fill(title);
      await page.keyboard.press('Enter');
      await expect(rename).toBeHidden();
      await expect(menu.getByText(title, { exact: true })).toBeVisible();
      await expect(actions).toBeFocused();
    }

    // The same with a dialog opened straight from the item's click, before the menu has closed.
    await menu
      .getByRole('menuitem', { name: 'Rename story…', includeHidden: true })
      .evaluate((item) =>
        item.addEventListener('click', () =>
          item.ownerDocument.getElementById('rename-story').showModal(),
        ),
      );
    for (const reducedMotion of ['reduce', 'no-preference']) {
      await page.emulateMedia({ reducedMotion });
      for (const leave of [
        () => page.keyboard.press('Escape'),
        () => rename.getByRole('button', { name: 'Cancel' }).click(),
      ]) {
        await actions.click();
        await pointAndClick(page, menu.getByRole('menuitem', { name: 'Rename story…' }));
        await expect(rename).toBeVisible();
        await leave();
        await expect(rename).toBeHidden();
        await expect(actions).toBeFocused();
      }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // What the dialog was about can be gone when it closes, together with the button that opened it.
    await actions.evaluate((element) => {
      const opener = element.closest('[data-fui="dropdown"]');
      const next = element.ownerDocument.createElement('p');
      next.innerHTML = '<button type="button">Next story</button>';
      opener.after(next);
      element.ownerDocument
        .getElementById('rename-story')
        .addEventListener('fui:open-change', (event) => event.detail.open || opener.remove());
    });
    await actions.click();
    await menu.getByRole('menuitem', { name: 'Rename story…' }).click();
    await rename.getByRole('button', { name: 'Cancel' }).click();
    await expect(actions).toHaveCount(0);
    await expect(menu.getByRole('button', { name: 'Next story' })).toBeFocused();

    // Open while it saves, whatever is pressed, then closed by the answer. The example waits 900 ms
    // in place of a request, which is held here until the checks are done.
    const saving = await variant(context, 'closes-after-saving');
    await saving.evaluate(({ ownerDocument: { defaultView: win } }) => {
      const later = win.setTimeout;
      win.setTimeout = (run, delay, ...rest) =>
        delay === 900 ? (win.answer = run) : later.call(win, run, delay, ...rest);
    });
    const credit = saving.getByRole('dialog', { name: 'Edit photo credit' });
    const editCredit = saving.getByRole('button', { name: 'Edit credit' });
    const photographer = credit.getByLabel('Photographer');
    const submitCredit = credit.getByRole('button', { name: 'Save credit' });
    const cancelCredit = credit.getByRole('button', { name: 'Cancel' });
    await editCredit.click();
    await photographer.fill('Discard this');
    await cancelCredit.click();
    await expect(credit).toBeHidden();
    await editCredit.click();
    await expect(photographer).toHaveValue('Rui Melo');
    await photographer.fill('Rui Bettencourt');
    await submitCredit.click();
    await expect(photographer).not.toBeEditable();
    // Reject the simulated request, then retry with the same draft.
    await saving.evaluate(({ ownerDocument }) => {
      const win = ownerDocument.defaultView;
      win.answer(Promise.reject(new Error('Offline')));
    });
    await expect(credit.getByRole('alert')).toBeVisible();
    await expect(photographer).toBeEditable();
    await expect(photographer).toHaveValue('Rui Bettencourt');
    await expect(saving.getByRole('status')).toHaveText('Photograph by Rui Melo');
    await submitCredit.click();
    await expect(credit.getByRole('alert')).toBeHidden();
    await expect(photographer).not.toBeEditable();
    await expect(credit.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    for (let press = 0; press < 3; press++) await page.keyboard.press('Escape');
    await credit.getByRole('button', { name: 'Close dialog' }).click();
    await page.waitForTimeout(200);
    await expect(credit).toBeVisible();
    await saving.evaluate(({ ownerDocument }) => ownerDocument.defaultView.answer());
    await expect(credit).toBeHidden();
    await expect(saving.getByRole('status')).toHaveText('Photograph by Rui Bettencourt');
    await expect(editCredit).toBeFocused();
    await editCredit.click();
    await expect(photographer).toHaveValue('Rui Bettencourt');
    await cancelCredit.click();
    await expect(credit).toBeHidden();

    // A browser without `closedby` gets it from the script, which reads it at the click. These
    // clicks are made by the page, so that a browser with it does not act on them.
    await page.addInitScript(() => delete HTMLDialogElement.prototype.closedBy);
    await page.reload();
    await selectLanguage(page, mode);
    await showExample(page, 'overview', mode);
    await trigger.click();
    const pressOutside = (closedby) =>
      checklist.evaluate((element, closedby) => {
        element.setAttribute('closedby', closedby);
        for (const type of ['pointerdown', 'click'])
          element.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 1, clientY: 1 }));
      }, closedby);
    await expect(checklist).toBeVisible();
    await pressOutside('closerequest');
    await page.waitForTimeout(200);
    await expect(checklist).toBeVisible();
    await pressOutside('any');
    await expect(checklist).toBeHidden();
  },

  dropdown: async (context) => {
    const { page, example, expect } = context;
    const overview = example();
    const root = overview.locator('[data-fui="dropdown"]');
    const trigger = overview.getByRole('button', { name: 'Browse articles' });
    const panel = root.locator('[data-part="panel"]');
    await checkOpenState(context, { target: root, trigger, surface: panel, open: 'showPopover' });
    await trigger.click();
    await overview.getByRole('heading', { name: 'Editorial desk' }).click();
    await expect(panel).toBeHidden();
    await expect(root).toHaveAttribute('data-log', 'open close '.repeat(4));
    // The browser closes it for a press outside, and does not say so.
    await expect(root).toHaveAttribute('data-why', /trigger outside $/);
    await checkDialogInside(context, { root, trigger, panel });

    const table = await variant(context, 'row-actions');
    // Asked for the name of a role each time, the Firefox of Playwright crashes further down.
    const row = table.locator('tr', { hasText: 'Tide tables' });
    const button = row.getByRole('button', { name: 'Actions for Tide tables' });
    const menu = row.getByRole('menu');
    await checkLateRows(context, { trigger: button, menu: row.locator('[role="menu"]') });
    await button.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Open the editor' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(menu.getByRole('menuitem', { name: 'Remove from queue' })).toBeFocused();
    await page.keyboard.press('Home');
    await page.keyboard.type('pub');
    await expect(menu.getByRole('menuitemradio', { name: 'Published' })).toBeFocused();
    await checkOneHighlight(context, menu.locator('[role^="menuitem"]'));
    await page.keyboard.type('pub');
    await page.keyboard.press('Enter');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await expect(row.getByRole('cell').first()).toHaveText('Published');
    await button.press('Enter');
    await expect(menu.getByRole('menuitemradio', { checked: true })).toHaveText('Published');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(row).toHaveCount(0);
    const next = table.getByRole('button', { name: 'Actions for A walking map' });
    await expect(next, 'the row beside the one that has gone').toBeFocused();

    await overview.locator('[data-fui="dropdown"]').scrollIntoViewIfNeeded();
    await checkPlacement(context, { root, trigger, panel });
    await checkOlderPlacement(context);
  },

  popover: async (context) => {
    const { page, mode, example, expect } = context;
    const root = example().locator('[data-fui="popover"]').first();
    const trigger = root.getByRole('button', { name: 'Reading settings' });
    const panel = root.locator('[data-part="surface"]');
    await checkOpenState(context, { target: root, trigger, surface: panel, open: 'showPopover' });
    await checkDialogInside(context, { root, trigger, panel });

    // Several can be open when the page decides. Escape closes the one that opened last. An HTML
    // example is a page of its own, so the second one is a copy there.
    let other = example().locator('[data-fui="popover"]').nth(1);
    if (mode === 'React')
      other = (await variant(context, 'filter-panel')).locator('[data-fui="popover"]');
    else
      await root.evaluate((element) => {
        const copy = element.cloneNode(true);
        copy.querySelector('[popover]').id = 'second-popover';
        copy.querySelector('button').setAttribute('popovertarget', 'second-popover');
        element.after(copy);
      });
    const panels = [panel, other.locator('[data-part="surface"]')];
    for (const [lower, upper] of [panels, panels.toReversed()]) {
      for (const each of [lower, upper])
        await each.evaluate((element) => {
          element.popover = 'manual';
          element.showPopover();
        });
      await expect(upper).toBeVisible();
      await page.waitForTimeout(100);
      await page.keyboard.press('Escape');
      await expect(upper).toBeHidden();
      await expect(lower).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(lower).toBeHidden();
    }
    await panel.evaluate((element) => (element.popover = 'auto'));
    if (mode === 'HTML') await other.evaluate((element) => element.remove());

    await checkPlacement(context, { root, trigger, panel });
  },

  context: async (context) => {
    const { page, mode, example, expect } = context;
    const root = example().locator('[data-fui="context"]');
    const trigger = root.getByRole('button', { name: 'Article tools' });
    const menu = root.locator('[role="menu"]');
    await checkOpenState(context, { target: root, trigger, surface: menu, open: 'showPopover' });
    await root.getByText('Autumn field notes').click({ button: 'right' });
    await expect(menu).toBeVisible();
    await checkOneHighlight(context, menu.getByRole('menuitem'));
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await checkLateRows(context, { trigger, menu });

    // A letter finds its accented form, and the other way round.
    const accented = menu.getByRole('menuitem', { includeHidden: true }).last();
    await accented.evaluate((element) => (element.textContent = 'Évora edition'));
    for (const letter of ['e', 'é']) {
      await trigger.press('Enter');
      await expect(menu.getByRole('menuitem').first()).toBeFocused();
      await pressLetter(menu, letter);
      await expect(accented).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await page.waitForTimeout(600);
    }

    // An area inside another one answers alone, as a file does in its folder.
    if (mode === 'HTML') {
      const outer = example().locator('[data-fui="context"]').first();
      await outer.evaluate((element) =>
        element.insertAdjacentHTML(
          'beforeend',
          `<div data-fui="context"><p>Inner area</p><div role="menu" data-part="surface"
            popover="manual" aria-label="Inner"><button type="button" role="menuitem">Rename</button>
            </div></div>`,
        ),
      );
      await outer.getByText('Inner area').click({ button: 'right' });
      await expect(outer.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
      await expect(outer.getByRole('menu')).toHaveCount(1);
      // The menu itself has the focus after a click, so that no row looks chosen.
      await expect(outer.getByRole('menu')).toBeFocused();
      await page.keyboard.press('Escape');
      await outer.locator('[data-fui="context"]').evaluate((element) => element.remove());
    }

    const sorting = await variant(context, 'sort-records');
    await sorting.getByRole('button', { name: 'Sort editions' }).click();
    await sorting.getByRole('menuitemradio', { name: 'Newest first' }).click();
    await expect(sorting.getByRole('listitem').first()).toContainText('2025');
    await root.scrollIntoViewIfNeeded();
    await checkPlacement(context, { root, trigger, panel: menu });
  },

  command: async (context) => {
    const { page, example, expect } = context;
    const root = example().locator('[data-fui="command"]');
    const trigger = root.getByRole('button', { name: 'Find a component' });
    const dialog = root.locator('dialog');
    await checkOpenState(context, { target: dialog, trigger, surface: dialog, open: 'showModal' });

    await trigger.click();
    await page.keyboard.type('board');
    await expect(dialog.getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await dialog.evaluate((element) => element.showModal());
    await expect(dialog.getByRole('combobox')).toBeFocused();
    await expect(dialog.getByRole('option')).toHaveCount(3);
    await checkOneHighlight(context, dialog.getByRole('option'));

    const option = dialog.getByRole('option').last();
    await option.evaluate((element) => (element.textContent = 'Évora edition'));
    for (const text of ['evora', 'Évora']) {
      await dialog.getByRole('combobox').fill(text);
      await expect(dialog.getByRole('option')).toHaveCount(1);
      await expect(dialog.getByRole('option')).toHaveText('Évora edition');
    }
  },

  tabs: async (context) => {
    const { page, mode, example, expect } = context;
    const root = example();
    const [first, second] = [root.getByRole('tab').first(), root.getByRole('tab').nth(1)];
    const list = root.getByRole('tablist');
    /** How far the mark is off the current tab, in whole pixels: left, top, width, height. */
    const off = () =>
      list.evaluate((element) => {
        const mark = getComputedStyle(element, '::before');
        const tab = element.querySelector('[aria-selected="true"]');
        const { left, top, width, height } = tab.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const is = [left - box.left, top - box.top, width, height];
        return [mark.left, mark.top, mark.width, mark.height].map((value, index) =>
          Math.round(Math.abs(parseFloat(value) - is[index])),
        );
      });
    await expect.poll(off, 'the mark is on the first tab').toEqual([0, 0, 0, 0]);
    // A row that fits has nothing to scroll to, or its last word would fade.
    const beyond = await list.evaluate((element) => {
      const look = element.parentElement.getAttribute('data-appearance');
      const extra = ['', 'underline', 'pills'].map((name) => {
        element.parentElement.setAttribute('data-appearance', name);
        return element.scrollWidth - element.clientWidth;
      });
      if (look === null) element.parentElement.removeAttribute('data-appearance');
      else element.parentElement.setAttribute('data-appearance', look);
      return extra;
    });
    expect(beyond).toEqual([0, 0, 0]);
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect.poll(off, 'and goes with the choice').toEqual([0, 0, 0, 0]);
    await second.evaluate((tab) => (tab.style.paddingInline = '3rem'));
    await expect.poll(off, 'and with the size of its tab').toEqual([0, 0, 0, 0]);
    await expect(root.getByRole('tabpanel')).toHaveCount(1);
    await page.keyboard.press('Home');
    await expect(first).toHaveAttribute('aria-selected', 'true');

    // What an older browser makes of the same styles: a mark in every tab, and a scrollbar where
    // the edge of a long row cannot fade.
    await page.route(/\.css$/, async (route) => {
      const response = await route.fetch();
      const css = await response.text();
      const body = css.replace(/\((anchor-name|animation-timeline): ?/g, '(unknown-$1:');
      await route.fulfill({ response, body });
    });
    try {
      await page.reload();
      await selectLanguage(page, mode);
      await expect(async () => {
        await second.click();
        await expect(second).toHaveAttribute('aria-selected', 'true', { timeout: 300 });
      }).toPass({ timeout: patience });
      const look = () =>
        list.evaluate((element) => {
          const paint = (tab) => getComputedStyle(tab).backgroundColor;
          const marked = [...element.children].map((tab) => paint(tab) !== 'rgba(0, 0, 0, 0)');
          return { marked, scrollbar: getComputedStyle(element).scrollbarWidth };
        });
      // Playwright hides every scrollbar of Firefox with a style of its own.
      const scrollbar = engine === 'firefox' ? 'none' : 'thin';
      await expect.poll(look).toEqual({ marked: [false, true, false], scrollbar });
    } finally {
      // Lazy previews may still be fetching CSS when the tab assertions finish.
      await page.unrouteAll({ behavior: 'wait' });
    }
  },

  accordion: async ({ example, expect }) => {
    const sections = example().locator('[data-fui="accordion"] > details');
    await expect(sections.first()).toHaveAttribute('open');
    await sections.nth(1).locator('summary').click();
    await expect(sections.nth(1)).toHaveAttribute('open');
    await expect(sections.first()).not.toHaveAttribute('open');
  },

  tooltip: async (context) => {
    const { page, mode, example, expect } = context;
    const root = example();
    const hint = root.getByRole('tooltip', { includeHidden: true }).first();
    const anchor = root.locator('[data-fui="tooltip"] [interestfor]').first();
    // With a key. After a press, such as one that closes a dialog, a hint does not show by itself.
    await anchor.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(anchor).toBeFocused();
    await expect(hint).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(hint).toBeHidden();
    await expect(anchor).toBeFocused();

    // In a dialog, Escape puts away the hint and not the dialog.
    if (mode === 'HTML') {
      await root.evaluate((element) => {
        const dialog = element.ownerDocument.createElement('dialog');
        dialog.innerHTML = `<input aria-label="Name" />
          <span data-fui="tooltip"><button type="button" aria-describedby="in-dialog"
            interestfor="in-dialog">Help</button><span role="tooltip" id="in-dialog"
            popover="hint">Words</span></span>
          <span data-tips><button type="button" aria-label="Bold">B</button></span>`;
        element.append(dialog);
        dialog.showModal();
      });
      const dialog = root.locator('dialog');
      const shown = root
        .locator('xpath=ancestor::body')
        .locator('[role="tooltip"]:popover-open, [data-part="tip"]:popover-open');
      await dialog.getByRole('textbox').focus();
      for (const name of ['Help', 'Bold']) {
        await page.keyboard.press('Tab');
        await expect(dialog.getByRole('button', { name })).toBeFocused();
        await expect(shown).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(shown).toHaveCount(0);
        await expect(dialog, 'the dialog of ' + name).toBeVisible();
      }
      // There the pointer can rest on the name of an icon button too, to read it enlarged.
      await dialog.getByRole('button', { name: 'Bold' }).hover();
      await expect(shown).toHaveCount(1);
      await shown.hover();
      await page.waitForTimeout(500);
      await expect(shown).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(shown).toHaveCount(0);
      await expect(dialog, 'the first Escape is for the name').toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }

    // Without interest events a finger holds the button to read its hint, which is not a press, and
    // a touch somewhere else puts the hint away.
    await page.addInitScript(() => delete HTMLButtonElement.prototype.interestForElement);
    await page.reload();
    await selectLanguage(page, mode);
    const help = await variant(context, 'definition-button');
    const button = help.locator('[data-fui="tooltip"] button');
    const words = help.locator('[role="tooltip"]');
    // Several in one call come right after each other, however busy the machine is.
    const touch = (target, ...types) =>
      target.evaluate((element, types) => {
        const { PointerEvent, Event } = element.ownerDocument.defaultView;
        const options = { bubbles: true, cancelable: true, pointerType: 'touch' };
        return types
          .map((type) =>
            type === 'touchend' ? new Event(type, options) : new PointerEvent(type, options),
          )
          .map((event) => !element.dispatchEvent(event))
          .at(-1);
      }, types);
    await touch(button, 'pointerdown', 'pointerup');
    await page.waitForTimeout(600);
    await expect(words, 'a short touch').toBeHidden();
    await touch(button, 'pointerdown');
    await expect(words, 'a long one').toBeVisible();
    await touch(button, 'pointerup');
    expect(await touch(button, 'touchend'), 'lifting the finger is no click').toBe(true);
    await touch(button, 'pointerleave');
    await page.waitForTimeout(300);
    await expect(words, 'it stays to be read').toBeVisible();
    await touch(help.locator('input'), 'pointerdown');
    await expect(words).toBeHidden();
  },

  toast: async (context) => {
    const { expect } = context;
    const root = await variant(context, 'progress-and-result');
    const toast = root.locator('[data-fui="toast"]');
    for (const [name, outcome] of [
      ['Schedule edition', 'The edition goes out at 07:30.'],
      ['Schedule without a cover', 'The edition was not scheduled.'],
    ]) {
      await root.getByRole('button', { name }).click();
      await expect(toast).toContainText('Scheduling the edition…');
      await expect(toast).toContainText(outcome);
      await expect(toast).toHaveCount(1);
      await toast.getByRole('button', { name: 'Dismiss notification' }).click();
      await expect(toast).toHaveCount(0);
    }
    if (context.mode !== 'HTML') return;

    // The button leaves with the row that it deletes. Its message stays, and so does the way back.
    const region = root.locator('[data-fui="toast-region"]');
    await region.evaluate((element) => {
      element.id ||= 'messages';
      element.insertAdjacentHTML(
        'beforebegin',
        `<button type="button" data-toast-target="${element.id}" data-message="Row deleted"
          data-action="Undo">Delete row</button>`,
      );
      element.addEventListener('fui:toast-action', ({ detail }) => {
        element.dataset.undone = detail.trigger.textContent;
      });
    });
    const remove = root.getByRole('button', { name: 'Delete row' });
    await remove.click();
    await remove.evaluate((element) => element.remove());
    await context.page.waitForTimeout(400);
    await expect(toast).toContainText('Row deleted');
    // A key goes to it from anywhere.
    await context.page.keyboard.press('F6');
    await expect(toast.getByRole('button', { name: 'Undo' })).toBeFocused();
    await context.page.keyboard.press('Enter');
    await expect(region).toHaveAttribute('data-undone', 'Delete row');
    await expect(toast).toHaveCount(0);

    // An action that leads somewhere is a link, for the keyboard as well.
    await region.evaluate((element) => {
      element.insertAdjacentHTML(
        'beforebegin',
        `<button type="button" data-toast-target="${element.id}" data-message="Edition created"
          data-action="View" data-action-href="#edition">Create</button>`,
      );
      element.previousElementSibling.addEventListener(
        'fui:toast-action',
        (event) => event.preventDefault(),
        { once: true },
      );
      // The router of the page goes there by itself.
      element.ownerDocument.addEventListener('click', (event) => {
        if (!event.target.matches('a[data-part="action"]')) return;
        element.dataset.followed = event.defaultPrevented ? 'no' : event.target.hash;
        event.preventDefault();
      });
    });
    await root.getByRole('button', { name: 'Create' }).click();
    const view = toast.getByRole('link', { name: 'View' });
    await context.page.keyboard.press('F6');
    await expect(view).toBeFocused();
    await context.page.keyboard.press('Enter');
    await expect(region).toHaveAttribute('data-followed', 'no');
    await expect(view, 'refused').toBeVisible();
    await context.page.keyboard.press('Enter');
    await expect(region).toHaveAttribute('data-followed', '#edition');
    await expect(toast).toHaveCount(0);

    // What is to stay is not pushed out by what goes by itself.
    await region.evaluate(async (element) => {
      const { notify } = await import('/forma/src/index.js');
      notify(element, 'Upload failed', { duration: 0 });
      for (const text of ['Saved', 'Copied', 'Sent']) notify(element, text);
    });
    await expect(toast).toHaveCount(3);
    await expect(toast.first()).toContainText('Upload failed');
    await region.evaluate((element) => {
      for (const button of element.querySelectorAll('button')) button.click();
    });
    await expect(toast).toHaveCount(0);
    await checkWayBack(context, root, region);
  },
};
