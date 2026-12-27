import { showExample } from '../catalog-browser.mjs';
import { inChromium } from '../engine.mjs';
import { expect } from '../patience.mjs';
import { mount, said } from './react.mjs';

/** The gallery of an example, once its script is there. */
async function reach({ page, example }, slug) {
  await showExample(page, slug);
  const root = example(slug).locator('[data-fui="gallery"]');
  await expect(root).toBeVisible();
  return root;
}
const orderOf = (root) =>
  root.evaluate((element) => ({
    seen: Array.from(element.querySelectorAll('[data-part="item"]'), (item) => item.dataset.value),
    sent: new FormData(element.closest('form')).getAll('order'),
  }));
const middleOf = async (target) => {
  const { x, y, width, height } = await target.boundingBox();
  return [x + width / 2, y + height / 2];
};
const steps = (from, to, count = 10) =>
  Array.from({ length: count }, (_, step) =>
    from.map((start, axis) => start + ((to[axis] - start) * (step + 1)) / count),
  );

/** The boxes, the bar that comes with the first of them, and Shift for all between two. */
async function checkSelection(tools) {
  const root = await reach(tools, 'choose-several');
  const boxes = root.locator('[data-part="select"] > input');
  const bar = root.locator('[data-part="selection"]');
  const count = bar.locator('[data-part="count"]');
  const dialog = root.locator('dialog');
  const chosen = () => root.evaluate(({ told }) => told.at(-1));
  await root.evaluate((element) => {
    element.told = [];
    element.addEventListener('fui:gallery-select', ({ detail }) =>
      element.told.push(detail.values.join(' ')),
    );
  });
  await expect(count).toHaveText('2');
  await expect(bar).toBeVisible();
  // The floating bar must leave the entire first row of targets available as the gallery enters.
  const clearance = await root.evaluate((element) => {
    const top = window.scrollY;
    window.scrollTo({ top: 0, behavior: 'instant' });
    const first = element.querySelector('[data-part="select"]').getBoundingClientRect();
    const bar = element.querySelector('[data-part="selection"]').getBoundingClientRect();
    window.scrollTo({ top, behavior: 'instant' });
    return bar.top - first.bottom;
  });
  expect(clearance).toBeGreaterThanOrEqual(0);
  // A press beside the box, in the room around it, does not open the picture.
  await root
    .locator('[data-part="select"]')
    .first()
    .click({ position: { x: 3, y: 3 } });
  await expect(boxes.first()).toBeChecked();
  await expect(count).toHaveText('3');
  expect(await chosen()).toBe('sunset dawn violet');
  await expect(root.getByRole('status').last()).toContainText('3');
  await boxes.last().click({ modifiers: ['Shift'] });
  await expect(count).toHaveText('6');
  await expect(dialog).toHaveCount(0);
  await bar.locator('[data-select="none"]').click();
  await expect(bar).toBeHidden();
  await expect(boxes.last()).toBeFocused();
  expect(await chosen()).toBe('');
  await tools.page.keyboard.press('Space');
  await expect(bar).toBeVisible();
  await expect(count).toHaveText('1');
  // The label's padding forwards Shift clicks. It must still respect a locked item.
  const locked = boxes.nth(2);
  await locked.evaluate((box) => (box.disabled = true));
  const previous = await chosen();
  const label = root.locator('[data-part="select"]').nth(2);
  // Playwright's locator click waits for the disabled control to become enabled.
  await label.hover({ position: { x: 3, y: 3 } });
  await tools.page.keyboard.down('Shift');
  await tools.page.mouse.down();
  await tools.page.mouse.up();
  await tools.page.keyboard.up('Shift');
  await expect(locked).not.toBeChecked();
  expect(await chosen()).toBe(previous);
  await boxes.first().click({ modifiers: ['Shift'] });
  await expect(locked).not.toBeChecked();
  await expect(count).toHaveText('5');
  await locked.evaluate((box) => (box.disabled = false));
}

/** A new order with the mouse, the keys and the menu. The form sends it, and a page can refuse it. */
async function checkOrder(tools) {
  const { page } = tools;
  const root = await reach(tools, 'arrange-a-contact-sheet');
  const items = root.locator('[data-part="item"]');
  const handles = root.locator('[data-part="handle"]');
  await expect(handles).toHaveCount(6);
  const first = ['horizon', 'dawn', 'sunset', 'dusk', 'violet', 'night'];
  const holds = (order) => expect.poll(() => orderOf(root)).toEqual({ seen: order, sent: order });
  await holds(first);

  const drag = async (from, to) => {
    await root.scrollIntoViewIfNeeded();
    const [start, end] = [await middleOf(items.nth(from)), await middleOf(items.nth(to))];
    await page.mouse.move(...start);
    await page.mouse.down();
    for (const point of steps(start, end)) await page.mouse.move(...point);
    await expect(root.locator('[data-dragging]')).toHaveCount(1);
  };
  await drag(0, 2);
  await page.mouse.up();
  await holds(['dawn', 'sunset', 'horizon', 'dusk', 'violet', 'night']);
  await expect(root.locator('[data-dragging]')).toHaveCount(0);

  // Escape while it is in the air puts it back.
  await drag(0, 2);
  await page.keyboard.press('Escape');
  await holds(['dawn', 'sunset', 'horizon', 'dusk', 'violet', 'night']);
  await page.mouse.up();

  // The arrow keys on a handle, and what a screen reader hears.
  await handles.first().focus();
  await page.keyboard.press('ArrowRight');
  await holds(['sunset', 'dawn', 'horizon', 'dusk', 'violet', 'night']);
  await expect(handles.nth(1)).toBeFocused();
  await expect(root.locator('[data-part="announcement"]')).toHaveText(/2 of 6/);
  await page.keyboard.press('End');
  await holds(['sunset', 'horizon', 'dusk', 'violet', 'night', 'dawn']);
  await expect(handles.last()).toBeFocused();

  // The menu does the same without any dragging.
  await page.keyboard.press('Enter');
  const menu = root.getByRole('menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Move later' })).toBeDisabled();
  await menu.getByRole('menuitem', { name: 'Move to the start' }).click();
  await holds(['dawn', 'sunset', 'horizon', 'dusk', 'violet', 'night']);

  // A page can say no.
  await root.evaluate((element) =>
    element.addEventListener(
      'fui:sort',
      (event) => {
        event.preventDefault();
        element.asked = event.detail;
      },
      { once: true, capture: true },
    ),
  );
  await handles.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(() => root.evaluate(({ asked }) => asked))
    .toEqual({
      order: ['sunset', 'dawn', 'horizon', 'dusk', 'violet', 'night'],
      value: 'dawn',
      from: 0,
      to: 1,
    });
  await holds(['dawn', 'sunset', 'horizon', 'dusk', 'violet', 'night']);
}

/**
 * A tile that is let go stays over its neighbors until it has landed, and one that is caught on the
 * way stays in the hand. A minute for each slide, so a busy machine is never too late for one.
 */
export async function checkLanding({ page }, tiles) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const list = tiles.first().locator('xpath=..');
  const slowly = (time) =>
    list.evaluate(({ style }, time) => {
      for (const name of ['--fui-motion-duration', '--fui-duration-fast', '--fui-duration-slow'])
        style.setProperty(name, time);
    }, time);
  await slowly('60s');
  await list.scrollIntoViewIfNeeded();
  const [start, first] = [await middleOf(tiles.last()), await middleOf(tiles.first())];
  // A little beside its new place, so there is a way left to go.
  const end = first.map((at) => at + 16);
  await page.mouse.move(...start);
  await page.mouse.down();
  for (const point of steps(start, end)) await page.mouse.move(...point);
  const held = list.locator('[data-dragging]');
  await expect(held).toHaveCount(1);
  await held.evaluate((tile) => (tile.id = 'landing'));
  const tile = list.locator('#landing');
  const look = () =>
    tile.evaluate((node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      const over = node.ownerDocument.elementFromPoint(left + width / 2, top + height / 2);
      const slides = node.getAnimations().filter(({ transitionProperty }) => !transitionProperty);
      return { left, top, over: node.contains(over), slides: slides.map((run) => run.playState) };
    });
  await page.mouse.up();
  // The first tile, which makes room for it, has hardly left and would cover it.
  expect(await look()).toMatchObject({ over: true, slides: ['running'] });
  await expect(tile).toHaveAttribute('data-settling');

  // A press holds it where it is. Without a move it then goes on.
  await page.mouse.down();
  expect((await look()).slides).toEqual(['paused']);
  await page.mouse.up();
  expect((await look()).slides).toEqual(['running']);

  await page.mouse.down();
  const before = await look();
  for (const point of steps(end, [end[0] + 30, end[1] + 20])) await page.mouse.move(...point);
  await expect(tile).toHaveAttribute('data-dragging');
  const after = await look();
  expect(after).toMatchObject({ over: true, slides: [] });
  expect(Math.abs(after.left - before.left - 30), 'it follows the pointer').toBeLessThan(1.5);
  expect(Math.abs(after.top - before.top - 20), 'it follows the pointer').toBeLessThan(1.5);
  await page.mouse.up();
  await expect(tile).toHaveAttribute('data-settling');
  await list.evaluate((element) => {
    for (const run of element.getAnimations({ subtree: true })) run.finish();
  });
  await expect(tile).not.toHaveAttribute('data-settling');
  await expect(tile).toHaveJSProperty('style.translate', '');
  await slowly('');
  await tile.evaluate((node) => node.removeAttribute('id'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

/** A finger that rests picks an item up. One that moves at once scrolls the page. */
async function checkOrderByTouch(tools) {
  if (!inChromium) return;
  const { page } = tools;
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const finger = (type, point) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: point ? [{ x: point[0], y: point[1] }] : [],
    });
  const root = await reach(tools, 'arrange-a-contact-sheet');
  const items = root.locator('[data-part="item"]');
  const before = (await orderOf(root)).seen;
  await root.scrollIntoViewIfNeeded();
  const [start, end] = [await middleOf(items.nth(0)), await middleOf(items.nth(1))];
  await finger('touchStart', start);
  await expect(root.locator('[data-dragging]')).toHaveCount(1);
  for (const point of steps(start, end)) await finger('touchMove', point);
  await finger('touchEnd');
  const after = [before[1], before[0], ...before.slice(2)];
  await expect.poll(() => orderOf(root)).toEqual({ seen: after, sent: after });
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
}

/** One link covers an item, and what lies on the picture works by itself. */
async function checkRecords(tools) {
  const { page } = tools;
  const root = await reach(tools, 'stories-with-a-status');
  const item = root.locator('[data-part="item"]').first();
  await item.scrollIntoViewIfNeeded();
  const hit = (part) =>
    item.evaluate((element, name) => {
      const { left, top, width, height } = element
        .querySelector(`[data-part="${name}"]`)
        .getBoundingClientRect();
      const { ownerDocument: doc } = element;
      return doc.elementFromPoint(left + width / 2, top + height / 2)?.closest('a, button')?.dataset
        .part;
    }, part);
  expect(await hit('picture')).toBe('link');
  expect(await hit('body')).toBe('link');
  const actions = item.locator('[data-part="actions"]');
  await page.mouse.move(0, 0);
  await expect(actions).toHaveCSS('opacity', '0');
  await item.hover();
  await expect(actions).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 0);
  await expect(actions).toHaveCSS('opacity', '0');
  const menu = item.getByRole('button', { name: /^Actions for/ });
  await menu.focus();
  await expect(actions).toHaveCSS('opacity', '1');
  await page.keyboard.press('Enter');
  await expect(item.getByRole('menu')).toBeVisible();
  // The menu is open, so its button stays when the pointer and the focus are elsewhere.
  await expect(actions).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
}

/** What is on its way has its room, and an empty list says so. */
async function checkStates(tools) {
  const loading = await reach(tools, 'photographs-on-their-way');
  await expect(loading.getByRole('list')).toHaveAttribute('aria-busy', 'true');
  const heights = await loading
    .locator('[data-part="item"]')
    .evaluateAll((items) =>
      items.map((item) => [
        item.querySelector('[data-part="picture"]').offsetHeight,
        item.offsetHeight,
      ]),
    );
  for (const [picture, item] of heights) {
    expect(picture).toBe(heights[0][0]);
    expect(Math.abs(item - heights[0][1])).toBeLessThanOrEqual(1);
  }
  const root = await reach(tools, 'an-empty-album');
  const empty = root.locator('[data-part="empty"]');
  await expect(empty).toBeVisible();
  if (tools.mode === 'React') return;
  await root.locator('[data-part="items"]').evaluate((list) => {
    list.innerHTML = '<li data-part="item"><div data-part="picture"></div></li>';
  });
  await expect(empty).toBeHidden();
}

/** What a React app holds itself: the choice, the order and what it refuses. */
async function checkInReact(tools) {
  const { page } = tools;
  const scene = await mount(
    tools,
    `const [chosen, setChosen] = useState(['a']);
     const [items, setItems] = useState(['a', 'b', 'c'].map((value) => ({ value, title: value.toUpperCase() })));
     window.fix = () => change(() => setItems((now) => now.slice(0, 2)));
     return (
       <form>
         <Gallery label="Letters" selectable selectName="chosen" sortable orderName="order"
           selected={chosen}
           onSelectedChange={(values) => { said.push('chosen ' + values); if (!values.includes('b')) setChosen(values); }}
           items={items}
           onItemsChange={(next) => { said.push('order ' + next.map((item) => item.value)); if (next[0].value !== 'c') setItems(next); }}
         />
       </form>
     );`,
  );
  const root = scene.locator('[data-fui="gallery"]');
  const boxes = root.locator('[data-part="select"] > input');
  await expect(boxes.first()).toBeChecked();
  await boxes.nth(2).click();
  await expect(boxes.nth(2)).toBeChecked();
  await boxes.nth(1).click();
  await expect(boxes.nth(1), 'the app has refused it').not.toBeChecked();
  expect(await said(page)).toEqual(['chosen a,c', 'chosen a,b,c']);

  const holds = (...order) =>
    expect.poll(() => orderOf(root)).toEqual({ seen: order, sent: order });
  const handles = root.locator('[data-part="handle"]');
  await expect(handles).toHaveCount(3);
  await handles.first().focus();
  await page.keyboard.press('ArrowRight');
  await holds('b', 'a', 'c');
  await expect(handles.nth(1)).toBeFocused();
  await handles.last().focus();
  await page.keyboard.press('Home');
  await expect.poll(() => said(page)).toContain('order c,b,a');
  await holds('b', 'a', 'c');
  await page.evaluate(() => window.fix());
  await holds('b', 'a');
}

export default {
  async gallery(tools) {
    await checkSelection(tools);
    await checkRecords(tools);
    await checkStates(tools);
    await checkOrder(tools);
    const sheet = await reach(tools, 'arrange-a-contact-sheet');
    await checkLanding(tools, sheet.locator('[data-part="item"]'));
    await checkOrderByTouch(tools);
    if (tools.mode === 'React') await checkInReact(tools);
  },
};
