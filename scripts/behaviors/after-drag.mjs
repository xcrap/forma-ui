/**
 * The end of a drag is not a click on what is under the hand, so that click is kept away. It comes at
 * once or not at all, and a timer says when that is over. On a busy page a key can be faster than the
 * timer, and the click of a key is one that somebody means.
 */
const after =
  (selector, [x, y], { inside } = {}) =>
  async ({ page, expect, example }) => {
    const held = (await example()).locator(selector).first();
    await held.scrollIntoViewIfNeeded();
    const next = await held.evaluateHandle((node, inside) => {
      const button = document.createElement('button');
      button.addEventListener('click', () => (button.value = 'clicked'));
      // Some listen on all of the page, and some only on themselves.
      (inside ? node.closest(inside) : document.body).append(button);
      const { setTimeout } = window;
      window.setTimeout = (run, wait, ...rest) => setTimeout(run, wait || 20_000, ...rest);
      return button;
    }, inside);
    const box = await held.boundingBox();
    const from = [box.x + Math.min(40, box.width / 2), box.y + Math.min(12, box.height / 2)];
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(from[0] + x, from[1] + y, { steps: 6 });
    await page.mouse.up();
    await next.focus();
    await page.keyboard.press('Enter');
    expect(await next.evaluate((button) => button.value), 'the key after a drag').toBe('clicked');
  };

export default {
  'week-planner': after('li[data-start]:not([data-locked]) > button', [0, 40]),
  kanban: after('[data-card]', [30, 30]),
  carousel: after('[data-part="track"]', [-90, 0], {
    inside: '[data-part="track"] > *, [data-part="track"]',
  }),
  'card-stack': after('summary', [0, 60], { inside: 'li' }),
};
