/*
  What the four sites of the showcase do with the work of a visitor. Nothing that somebody made,
  typed or saved goes away or moves to another thing. `check-site` runs these.
*/
import assert from 'node:assert/strict';
import { expect } from '../patience.mjs';
import { read } from './files.mjs';

const now = '2026-12-24T13:37:00';
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const long = 'https://files.example/2026/' + 'a'.repeat(90);
const pixel =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const noWiderThanWindow = async (page, what) =>
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    what + ' does not widen the page',
  );
const undo = (page) => page.getByRole('button', { name: 'Undo' }).last().click();

/** The same visitor on another day. */
async function onDay(page, day) {
  await page.context().clock.setFixedTime(day);
  await page.reload();
}

async function checkProducts(open) {
  const page = await open('examples/html/admin/product/', { now });
  // A quiet field starts with its words where the column starts, and not outside of it.
  const starts = await page.locator('#variants table').evaluate((table) =>
    [table.tHead.rows[0].cells[0], table.querySelector('[data-part="value"]')].map((element) => {
      const words = document.createRange();
      words.selectNodeContents(element);
      return words.getBoundingClientRect().left;
    }),
  );
  assert.ok(Math.abs(starts[0] - starts[1]) <= 1, `the glaze stands in its column: ${starts}`);
  const add = async (name) => {
    await page.goto(new URL('.', page.url().replace('/products/', '/product/')).href);
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    await page.getByRole('spinbutton', { name: 'Price', exact: true }).fill('20');
    await page.locator('#variants [name="stock"]').fill('12');
    if (name.startsWith('S&P'))
      await page.locator('#photo-files').setInputFiles({
        name: 'glaze.png',
        mimeType: 'image/png',
        buffer: Buffer.from(pixel, 'base64'),
      });
    await page.getByRole('button', { name: 'Add product' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    return new URL(page.url()).searchParams.get('id');
  };
  const toList = () => page.goto(page.url().replace(/product\/.*/, 'products/'));
  const first = await add('S&P shakers');
  await expect(page.locator('#photos li'), 'a photo is kept').toHaveCount(1);
  await toList();
  // The variants have no SKU, and saving their stock without a change leaves it alone.
  await page.getByRole('button', { name: /^Stock of S&P/ }).click();
  await page.getByRole('button', { name: 'Save stock' }).click();
  await expect(page.locator('#messages')).toContainText('12 to 12 in stock');
  await page.evaluate((id) => {
    const kept = JSON.parse(localStorage['tidewheel-admin']);
    kept.products[id] = null;
    localStorage['tidewheel-admin'] = JSON.stringify(kept);
  }, first);
  assert.notEqual(await add('S&P jars'), first, 'the id of a product is not used again');
  await page.context().close();
}

async function checkOrders(open) {
  const page = await open('examples/html/admin/order/?id=4600', { now });
  const go = (id) => page.goto(new URL('?id=' + id, page.url()).href);
  const customer = page.locator('#customer');
  const words = await customer.innerText();
  await page.locator('#note-text').fill('Ring at the back');
  await page.getByRole('button', { name: 'Save note' }).click();
  await onDay(page, '2027-01-05T09:00:00');
  await expect(page.locator('#note-text')).toHaveValue('Ring at the back');
  assert.equal(await customer.innerText(), words, 'a note stays with its order on another day');
  await onDay(page, now);

  // The number that is typed belongs to the button above it, and the note stays where it is.
  await go(4654);
  await page.locator('#tracking').fill('TW12345678');
  await page.locator('#note-text').fill('Fragile');
  await page.getByRole('button', { name: 'Mark as shipped' }).click();
  const history = page.locator('#history li');
  await expect(history.first()).toContainText('Tracking TW12345678');
  await expect(page.locator('#note-text')).toHaveValue('Fragile');
  await expect(history.filter({ hasText: 'hipped' }), 'one line for one thing').toHaveCount(1);
  await go(999999);
  await expect(page.getByRole('heading', { name: 'There is no order 999999' })).toBeVisible();

  await page.goto(page.url().replace(/order\/.*/, 'orders/'));
  const unpaid = page.locator('#orders tr', { hasText: 'Unpaid' }).first();
  await expect(unpaid).toBeVisible();
  await expect(unpaid.locator('[data-choice="sent"]'), 'nothing unpaid is shipped').toHaveCount(0);
  await page.context().close();
}

async function checkTasks(open) {
  const page = await open('examples/html/norte/', { now });
  const dialog = page.getByRole('dialog', { name: 'New task' });
  const title = dialog.locator('[name="title"]');
  const highest = () =>
    page.evaluate(() => Math.max(...Object.keys(JSON.parse(localStorage.norte).tasks)));
  await page.keyboard.press('c');
  await title.fill('Order gloves');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.keyboard.press('c');
  await expect(title, 'a task that is not made yet is kept').toHaveValue('Order gloves');
  await title.press('ControlOrMeta+Enter');
  await expect(dialog).toBeHidden();
  const first = await highest();
  await page.evaluate((id) => {
    const kept = JSON.parse(localStorage.norte);
    kept.tasks[id].gone = true;
    localStorage.norte = JSON.stringify(kept);
  }, first);
  await page.reload();
  await page.keyboard.press('c');
  await title.fill('Count the gloves');
  await title.press('ControlOrMeta+Enter');
  await expect.poll(highest, 'the number of a task is not used again').toBe(first + 1);

  // Back through the list, no group covers what has the focus.
  await page.locator('#tasks tbody a').last().focus();
  for (let turn = 0; turn < 60; turn++) {
    await page.keyboard.press('Shift+Tab');
    const covered = await page.evaluate(() => {
      const item = document.activeElement;
      if (!item.closest('tbody')) return false;
      const { left, top, width, height } = item.getBoundingClientRect();
      const seen = document.elementFromPoint(left + width / 2, top + height / 2);
      return seen?.closest('tbody') !== item.closest('tbody') && item.outerHTML;
    });
    assert.ok(!covered, 'the focus is covered: ' + covered);
  }

  await page.keyboard.press('?');
  await page.getByRole('switch', { name: /^Single-letter shortcuts/ }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.keyboard.press('c');
  await expect(dialog, 'the letters are off').toBeHidden();
  await page.getByRole('searchbox', { name: 'Search the tasks' }).fill('zzzz');
  await expect(page.getByRole('status').filter({ hasText: /^No tasks$/ })).toHaveCount(1);
  await page.context().close();

  const task = await open('examples/html/norte/work/?id=312', { now, ...phone });
  const comment = task.locator('[name="comment"]');
  await comment.fill(long);
  await task.reload();
  await expect(comment, 'a comment that is not sent yet is kept').toHaveValue(long);
  await comment.press('ControlOrMeta+Enter');
  await expect(task.locator('[data-comment]').last()).toContainText(long);
  await noWiderThanWindow(task, 'a long link');
  await task.context().close();
}

async function checkMoney(open) {
  // As in the week below, a menu that still grows makes Playwright press beside it.
  const page = await open('examples/html/saldo/payments/', { now, reducedMotion: 'reduce' });
  const home = page.url().replace('payments/', '');
  const go = (path) => page.goto(home + path);
  await page.locator('#ledger a[data-id]').first().click();
  const [name, address] = [await page.locator('#payment-title').innerText(), page.url()];
  await page.locator('#payment-memo').fill('For the party');
  await page.locator('#payment-memo').blur();
  await page.context().clock.setFixedTime('2026-12-28T09:00:00');
  await page.goto('about:blank');
  await page.goto(address);
  await expect(page.locator('#payment-memo')).toHaveValue('For the party');
  await expect(page.locator('#payment-title'), 'the same on another day').toHaveText(name);
  await page.context().clock.setFixedTime(now);

  await go('send/?to=marta');
  await page.getByRole('textbox', { name: 'How much?' }).fill('45');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Tomorrow' }).check({ force: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Plan €45.00' }).click();
  await page.getByRole('link', { name: 'Done' }).click();
  const planned = page.locator('#coming').getByRole('button', { name: /^To Marta Vidal/ });
  await planned.click();
  await page.getByRole('button', { name: 'Stop it' }).click();
  await expect(planned, 'a planned payment can be stopped').toHaveCount(0);
  await undo(page);
  await expect(planned).toHaveCount(1);

  // The payments behind a sum add up to it, and Back returns to the account.
  await page.locator('#account > button').click();
  await page.getByRole('menuitemradio', { name: /^Everyday/ }).click();
  const row = page.locator('#month .bars > div').first();
  const sum = await row.locator('[data-part="value"]').innerText();
  await row.getByRole('link').click();
  await expect(page.locator('#summary')).toContainText(sum + ' out');
  await page.goBack();
  await expect(page.locator('#account > button')).toHaveText('Everyday');

  // What the goals hold cannot leave the savings.
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  await page.locator('#move [name="from"][value="savings"]').check({ force: true });
  await page.locator('#move-amount').fill('19550');
  await page.locator('#move-amount').press('Enter');
  await expect(page.locator('#move')).toContainText('Your goals keep the rest');

  await go('goals/');
  await page.getByRole('button', { name: 'New goal' }).click();
  await page.locator('#goal-for').fill('A house by the sea');
  await page.locator('#goal-target').fill('60000');
  await page.locator('#goal-target').press('Enter');
  await expect(page.locator('#goal-name')).toHaveText('A house by the sea');
  await expect(page.locator('#each-month'), 'the slider reaches it').toHaveValue('5000');
  await page.getByRole('button', { name: 'Change this goal' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.locator('#goals')).not.toContainText('A house by the sea');
  await page.context().close();
}

async function checkWeek(open) {
  // A menu that still grows makes Playwright scroll the page, and then it presses beside the menu.
  const page = await open('examples/html/turno/', { now, reducedMotion: 'reduce' });
  const hours = page.locator('#hours');
  await page.locator('[data-person="ana"] [data-day="0"] .slot').click();
  await page.getByRole('menuitemradio', { name: 'Day off' }).click();
  await expect(hours).toHaveText('184');
  await page.reload();
  await expect(hours, 'the week is kept').toHaveText('184');
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(hours).toHaveText('192');
  await page.context().close();

  const start = await open('examples/html/turno/start/', {
    ...phone,
    viewport: { width: 320, height: 700 },
  });
  await start.locator('#cafe').fill('Café Aurora');
  await start.locator('#email').fill('a'.repeat(60) + '@northwind.example.com');
  await start.locator('#email').press('Enter');
  await expect(start.locator('#start-title')).toHaveText('Look in your email');
  await noWiderThanWindow(start, 'a long address');
  await start.context().close();
}

/** What a class or an attribute shows and hides in Norte, where :has() would cost too much. */
async function checkMarks(open) {
  const page = await open('examples/html/norte/', { now });
  const boxes = page.locator('#tasks .check input');
  await page.locator('h1').first().hover();
  await expect(boxes.nth(4)).toHaveCSS('opacity', '0');
  await boxes.first().check({ force: true });
  await expect(boxes.nth(4), 'every row shows its box').toHaveCSS('opacity', '1');
  await boxes.first().uncheck({ force: true });
  await page.locator('h1').first().hover();
  await page.evaluate(() => document.activeElement.blur());
  await expect(boxes.nth(4)).toHaveCSS('opacity', '0');
  await page.context().close();

  const small = await open('examples/html/norte/inbox/', { now, ...phone });
  const heading = small.locator('.head h1');
  const height = () => heading.evaluate((element) => element.getBoundingClientRect().height);
  expect(await height()).toBeGreaterThan(10);
  await small.locator('#messages-list a').first().click();
  await expect(small.locator('#message')).toBeVisible();
  await expect(small.locator('.head > .do')).toBeHidden();
  expect(await height(), 'the heading is only read out').toBeLessThan(2);
  await small.goto(small.url().replace(/inbox\/.*/, 'roadmap/'));
  await expect(small.locator('#roadmap')).toBeVisible();
  await expect(small.locator('.head > .do')).toBeHidden();
  await small.context().close();
}

/** The names of the days keep apart on every width, and are read out in full. */
async function checkDays(open) {
  for (const width of [768, 992, 1024, 1100, 1151, 1152, 1280, 1440]) {
    const page = await open('examples/html/turno/', { now, viewport: { width, height: 900 } });
    await expect(page.getByRole('columnheader', { name: /Wednesday/ })).toBeAttached();
    const gaps = await page.locator('.week thead').evaluate((head) => {
      const words = [...head.querySelectorAll('[data-long], [data-short]')]
        .map((word) => {
          const range = document.createRange();
          range.selectNodeContents(word);
          return { word, box: range.getBoundingClientRect() };
        })
        .filter(({ word }) => word.checkVisibility() && word.getBoundingClientRect().width > 2)
        .map(({ box }) => box);
      return words.slice(1).map((box, index) => box.left - words[index].right);
    });
    assert.equal(gaps.length, 6, width + ' px: seven days');
    assert.ok(Math.min(...gaps) >= 6, `${width} px: ${Math.min(...gaps)} px between two days`);
    await page.context().close();
  }
}

/** On a tablet every table of the shop fits into its card, in rows of at most two lines. */
async function checkTables(open) {
  for (const width of [768, 1024])
    for (const name of ['', 'orders/', 'products/', 'customers/', 'promotions/']) {
      const page = await open('examples/html/admin/' + name, {
        now,
        viewport: { width, height: 1024 },
      });
      const table = page.locator('main [data-fui="table"]:visible');
      await expect(table).toHaveCount(1);
      await expect(table.locator('> tbody > tr').first()).toBeVisible();
      const [over, tallest] = await table.evaluate(({ parentElement: frame, tBodies: [body] }) => [
        frame.scrollWidth - frame.clientWidth,
        Math.max(...[...body.rows].map((row) => row.offsetHeight)),
      ]);
      const where = `Shop, ${name || 'dashboard'} at ${width} px`;
      assert.ok(over <= 1, `${where}: ${over} px are cut off`);
      assert.ok(tallest <= 70, `${where}: a row is ${tallest} px high`);
      await page.context().close();
    }
}

/** The board says that nothing was found as the list does, and a menu keeps off the window. */
async function checkBoard(open) {
  for (const address of ['', '?show=board']) {
    const page = await open('examples/html/norte/' + address, { now });
    await page.getByRole('searchbox', { name: 'Search the tasks' }).fill('zzzz');
    await expect(page.getByRole('heading', { name: 'Nothing for “zzzz”' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /^No tasks$/ })).toHaveCount(1);
    await page.getByRole('button', { name: 'Show all work' }).press('Enter');
    await expect(page.getByRole('heading', { name: /^Nothing for/ })).toBeHidden();
    await expect(page.getByRole('searchbox', { name: 'Search the tasks' })).toBeFocused();
    await page.context().close();
  }
  const list = await open('examples/html/norte/', { now });
  await list.locator('tr[data-id] [data-field="person"] > button').first().click();
  const { right } = await list
    .locator('[role="menu"]:popover-open')
    .evaluate((menu) => menu.getBoundingClientRect().toJSON());
  assert.ok(right <= 1440 - 16, `Norte: the menu ends ${1440 - right} px before the window`);
  await list.context().close();
}

/** On a phone what a button of the shop opens is a sheet, with all of it in the window. */
async function checkSheets(open) {
  const phone = { now, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  for (const [name, button] of [
    ['orders', 'More'],
    ['orders', '3 pieces'],
    ['orders', 'Address of Nuno Vilaverde'],
    ['products', /^Stock of Breakfast bowl/],
  ]) {
    const page = await open(`examples/html/admin/${name}/`, phone);
    await page.getByRole('button', { name: button }).first().tap();
    const sheet = page.locator('[data-part="surface"]:popover-open');
    const box = () =>
      sheet.evaluate((node) => {
        const { left, right, bottom } = node.getBoundingClientRect();
        return [left, right, bottom, node.scrollHeight - node.clientHeight].map(Math.round);
      });
    await expect.poll(box, `Shop, ${button}: a sheet`).toEqual([0, 390, 844, 0]);
    await expect(sheet).toHaveCSS('text-align', 'start');
    await page.context().close();
  }
}

/** The fields of a variant and its bin are on one line, also where a finger needs more room. */
async function checkVariants(open) {
  for (const hasTouch of [false, true]) {
    const viewport = { width: 768, height: 1024 };
    const page = await open('examples/html/admin/product/?id=BO105', { now, hasTouch, viewport });
    const row = page.locator('#variants tbody tr').first();
    await expect(row.locator('select')).toHaveValue('Oat');
    const middles = await row
      .locator('input:visible, button[aria-label^="Remove"]')
      .evaluateAll((all) =>
        all.map((node) => {
          const { top, height } = node.getBoundingClientRect();
          return top + height / 2;
        }),
      );
    const apart = Math.max(...middles) - Math.min(...middles);
    assert.ok(apart <= 2, `Shop, variants${hasTouch ? ' with touch' : ''}: ${apart} px apart`);
    await page.context().close();
  }
}

/** What is pressed and then drawn again, or gone, hands the focus on. */
async function checkFocus(open) {
  for (const [name, view] of [
    ['orders', 'Unpaid'],
    ['products', 'Low stock'],
  ]) {
    const shop = await open(`examples/html/admin/${name}/`, { now });
    const tab = shop.locator('#views').getByRole('link', { name: view });
    await tab.press('Enter');
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(tab).toBeFocused();
    await shop.context().close();
  }
  const order = await open('examples/html/admin/order/?id=4656', { now });
  await order.getByRole('button', { name: 'Mark as paid' }).press('Enter');
  const ship = order.getByRole('button', { name: 'Mark as shipped' });
  await expect(ship).toBeFocused();
  await ship.press('Enter');
  const state = order.locator('#states button').first();
  await expect(state).toBeFocused();
  await state.press('Enter');
  await order.getByRole('menuitemradio', { name: 'Refunded' }).press('Enter');
  await expect(state).toContainText('Refunded');
  await expect(state).toBeFocused();
  await order.context().close();
  const cycle = await open('examples/html/norte/cycle/', { now });
  const later = cycle.getByRole('button', { name: /^Later: leave/ });
  for (let left = await later.count(); left > 0; left--) {
    await later.first().press('Enter');
    await expect(later).toHaveCount(left - 1);
    await expect(left > 1 ? later.first() : cycle.locator('#risk-note')).toBeFocused();
  }
  await cycle.context().close();
  const task = await open('examples/html/norte/work/?id=298', { now });
  await task.getByRole('button', { name: 'Delete', exact: true }).press('Enter');
  await expect(task.getByRole('link', { name: 'Show all work' })).toBeFocused();
  await task.context().close();
  const phone = { now, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const inbox = await open('examples/html/norte/inbox/', phone);
  const message = inbox.getByRole('link', { name: /Faial sends its cancellations/ });
  await message.tap();
  await expect(inbox.getByRole('heading', { name: /Faial sends its/ })).toBeFocused();
  await inbox.getByRole('link', { name: 'Inbox', exact: true }).tap();
  await expect(message).toBeFocused();
  await inbox.context().close();
  // For a finger the marks in a row are part of the row.
  const list = await open('examples/html/norte/', phone);
  const mark = await list.locator('tr[data-id] [data-field="state"]').first().boundingBox();
  await list.touchscreen.tap(mark.x + mark.width / 2, mark.y + mark.height / 2);
  await expect(list).toHaveURL(/norte\/work\/\?id=/);
  await list.context().close();
  const goals = await open('examples/html/saldo/goals/', { now });
  const lines = goals.locator('#history li');
  const before = await lines.count();
  await goals.getByRole('button', { name: /^Show all \d/ }).press('Enter');
  await expect(lines.nth(before)).toBeFocused();
  await goals.context().close();
}

/**
 * An address without a task shows the first one. It led to the list before, while its files were on
 * their way, and the list then had to wait for letters that had been asked for already.
 */
async function checkNoTask(open) {
  const page = await open('examples/html/norte/', { now, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  const row = page.locator('tr[data-id]').first();
  await expect(row).toBeVisible();
  const id = await row.getAttribute('data-id');
  const documents = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(new URL(request.url()).pathname);
  });
  await page.goto(new URL('work/', page.url()).href);
  await expect(page.locator('#number')).toHaveText(id);
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  assert.deepEqual(documents, [new URL(page.url()).pathname], 'one page, and no way around');
  await expect(page).toHaveURL(/\/norte\/work\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/norte\/$/);
  assert.deepEqual(errors, [], 'an address without a task');
  await page.context().close();
}

/** The link over the menu leads to the content, and the step that is open stays the one it was. */
async function checkSteps(open) {
  const page = await open('examples/html/saldo/send/', { now, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.locator('[data-person]').first().click();
  await page.locator('#much').fill('25');
  await page.locator('a.skip').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(/#amount$/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('When, and what for?');
  assert.deepEqual(errors, [], 'the way to the content is not a step');
  await page.context().close();
}

/** An action for several orders that asks first leaves the focus in the list. */
async function checkAsked(open) {
  const page = await open('examples/html/admin/orders/', { now, reducedMotion: 'reduce' });
  for (const n of [1, 2]) await page.locator('tbody tr').nth(n).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Cancel orders' }).press('Enter');
  await page.locator('#cancel-do').press('Enter');
  await expect(page.locator('#messages')).toContainText('2 orders canceled');
  await expect(page.locator('#orders thead').getByRole('checkbox')).toBeFocused();
  await page.context().close();
}

/** Turno holds its place without a script and never waits for one. */
async function checkWithoutScript(open) {
  const plain = await open('examples/html/turno/', { javaScriptEnabled: false });
  assert.equal(await plain.locator('html.js').count(), 0);
  await plain.context().close();
  assert.ok(
    !/\.js\b(?!['"])/.test(await read('examples/html/turno/turno.css')),
    'no class for scripts',
  );
}

/** The board of Norte in windows of every width. */
async function checkLanes(open) {
  // Where a board does not fit, the lane that is cut off still shows where it begins.
  // With a finger every card has two arrows, so two lanes and a large piece of the third are enough.
  const boards = [
    [390, 844],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1180, 820],
  ].flatMap(([width, height]) => [false, true].map((touch) => [width, height, touch]));
  for (const [width, height, touch] of boards) {
    const page = await open('examples/html/norte/?show=board', {
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    await expect(page.locator('#board [data-card]').first()).toBeVisible();
    const board = await page.locator('#board').evaluate((element) => {
      const lanes = Array.from(element.querySelectorAll('[data-lane]'), (lane) =>
        lane.getBoundingClientRect(),
      );
      const { right } = element.querySelector('[data-part="lanes"]').getBoundingClientRect();
      const cut = lanes.find((lane) => lane.right > right + 1);
      return {
        lanes: lanes.length,
        whole: lanes.filter((lane) => lane.right <= right + 1).length,
        shows: cut ? right - cut.left : Infinity,
        wide: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.ok(board.lanes >= 4, 'the board has its lanes');
    assert.ok(board.shows >= 40, width + ' px: the next lane shows ' + board.shows + ' px');
    const least = width < 640 ? 0 : touch ? 2 : 3;
    assert.ok(board.whole >= least, width + ' px: ' + board.whole + ' lanes are whole');
    assert.ok(board.wide <= 0, width + ' px: the page is wider than the window');
    await page.context().close();
  }
}

/** The bar at the end of the window in Saldo, over the list of payments. */
async function checkBar(open) {
  // The first screen of a phone ends between two payments, and the bar cuts none of them in half. The
  // next one waits behind the bar and does not hang out of it, where it would be too low to tap.
  // The payments are made for the day and the hour, so one, two or none can be of today.
  for (const [touch, now] of [
    [true, '2026-12-24T07:30:00'],
    [true, '2026-12-24T21:30:00'],
    [false, '2026-12-27T13:00:00'],
  ]) {
    // Without motion, because a click on a row of a menu that still grows can miss it.
    const page = await open('examples/html/saldo/', {
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
      now,
    });
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [360, 740],
      [360, 780],
      [375, 667],
      [390, 844],
      [393, 659],
      [402, 874],
      [412, 823],
      [412, 915],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('#payments li').first()).toBeAttached();
      const cut = () =>
        page.evaluate(() => {
          const bar = document.querySelector('.dock').getBoundingClientRect();
          const parts = '#range, #payments-title, #payments li > * > *';
          const cut = Array.from(document.querySelectorAll(parts)).filter((part) => {
            const { top, bottom } = part.getBoundingClientRect();
            return top < bar.top && bottom > bar.top;
          });
          const low = Array.from(document.querySelectorAll('main a')).filter((link) => {
            const { top, bottom, height } = link.getBoundingClientRect();
            if (!height || top >= bar.bottom || bottom <= bar.top) return false;
            if (top >= bar.top && bottom <= bar.bottom) return false;
            return Math.max(bar.top - top, bottom - bar.bottom) < 24;
          });
          return [...cut, ...low].map((part) => part.textContent.trim().replace(/\s+/g, ' '));
        });
      const hand = (touch ? ' with a finger' : ' with a mouse') + ' at ' + now;
      await expect.poll(cut, width + ' × ' + height + hand + ': the bar cuts these').toEqual([]);
    }
    await page.context().close();
  }
}

export const showcase = Object.fromEntries(
  Object.entries({
    'showcase-products': checkProducts,
    'showcase-orders': checkOrders,
    'showcase-tasks': checkTasks,
    'showcase-money': checkMoney,
    'showcase-week': checkWeek,
    'showcase-marks': checkMarks,
    'showcase-days': checkDays,
    'showcase-tables': checkTables,
    'showcase-sheets': checkSheets,
    'showcase-variants': checkVariants,
    'showcase-board': checkBoard,
    'showcase-focus': checkFocus,
    'showcase-no-task': checkNoTask,
    'showcase-steps': checkSteps,
    'showcase-asked': checkAsked,
    'showcase-without-script': checkWithoutScript,
    'showcase-lanes': checkLanes,
    'showcase-bar': checkBar,
  }).map(([name, check]) => [name, ({ open }) => check(open)]),
);
