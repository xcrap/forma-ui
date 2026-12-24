/*
  What the four sites of the showcase do with the work of a visitor. Nothing that somebody made,
  typed or saved goes away or moves to another thing. `check-site` runs these.
*/
import assert from 'node:assert/strict';
import { expect } from '@playwright/test';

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

export async function checkShowcase(open) {
  await checkProducts(open);
  await checkOrders(open);
  await checkTasks(open);
  await checkMoney(open);
  await checkWeek(open);
}
