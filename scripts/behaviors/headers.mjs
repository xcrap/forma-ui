// What stands at the top of a page and leads on from there: the head of a page, the title over a
// table, links, and figures that choose what a list shows.

import { openComponent, previewRoot, selectLanguage, showExample } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';

/** A variant mounts when it comes near the window. */
async function variant({ page, example }, slug) {
  await showExample(page, slug);
  const root = example(slug);
  await root.locator('[data-fui]').first().waitFor();
  return root;
}
/** The same example on a phone, for a finger. */
async function onPhone({ page, mode }, id, slug, run) {
  const context = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const phone = await context.newPage();
    phone.setDefaultTimeout(patience);
    await openComponent(phone, new URL(page.url()).origin, id);
    await selectLanguage(phone, mode);
    await showExample(phone, slug, mode);
    await run(previewRoot(phone.locator(`[data-doc-example="${slug}"]`), mode));
  } finally {
    await context.close();
  }
}
/** Links in the examples lead to other pages. Here only what the component does counts. */
const stayOnPage = (locator) =>
  locator.evaluate((node) =>
    node.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link) return;
      event.preventDefault();
      node.followed = link.textContent.trim();
    }),
  );
/** Where everything in a head is, in lines as the words are drawn. */
const drawn = (root) =>
  root.locator('[data-fui="page-header"]').evaluate((head) => {
    const lines = (element) => {
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(element);
      return Array.from(range.getClientRects(), ({ x, y, right, bottom }) => ({
        x,
        y,
        right,
        bottom,
      }));
    };
    const box = (element) => element?.getBoundingClientRect().toJSON();
    const find = (part) => head.querySelector(`[data-part="${part}"]`);
    return {
      head: box(head),
      title: lines(find('title')),
      heading: box(find('heading')),
      beside: box(find('beside') ?? find('count')),
      actions: box(find('actions')),
      buttons: [...find('actions').children].map((button) => ({
        ...box(button),
        words: new Set(lines(button).map(({ y }) => Math.round(y))).size,
      })),
      over: head.scrollWidth - head.clientWidth,
    };
  });
const middle = ({ y, bottom }) => (y + bottom) / 2;
const setWidth = (root, width) =>
  root.evaluate((node, width) => (node.style.inlineSize = width + 'px'), width);

export default {
  'page-header': async (tools) => {
    const { expect, assert } = tools;
    const long = await variant(tools, 'a-long-title-and-its-state');
    await expect(long.getByRole('heading', { level: 1 })).toHaveText(/^Working the black sand/);
    for (const width of [860, 700, 560, 460, 390, 343, 288, 240]) {
      await setWidth(long, width);
      const { head, title, beside, actions, buttons, heading, over } = await drawn(long);
      const what = ' at ' + width;
      assert.ok(over <= 0, 'Nothing sticks out' + what);
      // The badge stands after the last word, or starts a line of its own.
      const last = title.at(-1);
      const same = Math.abs(middle(beside) - middle(last)) < 6;
      assert.ok(same ? beside.x > last.right : beside.y >= last.bottom - 4, 'The badge' + what);
      assert.ok(
        buttons.every(({ words }) => words === 1),
        'The words of a button stay on one line' + what,
      );
      if (actions.x > heading.x + 1)
        assert.ok(
          Math.abs(middle(buttons[0]) - middle(title[0])) <= 1.5 &&
            Math.abs(actions.right - head.right) < 1,
          'The buttons are on the first line and at the end' + what,
        );
      else assert.ok(actions.y > heading.bottom, 'The buttons are under the text' + what);
      if (width >= 700) assert.ok(actions.x > heading.x + 1, 'There is room beside it' + what);
      if (width <= 343) assert.ok(actions.y > heading.bottom, 'There is no room beside it' + what);
    }

    const short = await variant(tools, 'back-to-the-list');
    await setWidth(short, 343);
    const near = await drawn(short);
    assert.ok(near.actions.x > near.heading.x + 1, 'One short button stays beside the title');
    const line = (root) =>
      root
        .locator('[data-fui="page-header"]')
        .evaluate((node) => getComputedStyle(node).borderBlockEndWidth);
    assert.deepEqual([await line(short), await line(long)], ['1px', '0px'], 'A line where asked');
    // A long word sends the buttons down first, and is broken only when the row is too short.
    const title = short.getByRole('heading');
    await title.evaluate((node) => (node.textContent = 'Donaudampfschifffahrtskapitän'));
    const whole = await drawn(short);
    assert.equal(whole.title.length, 1, 'The word stays whole');
    assert.ok(whole.actions.y > whole.heading.bottom, 'and the button makes room for it');
    await title.evaluate((node) => (node.textContent = node.textContent.repeat(3)));
    const broken = await drawn(short);
    assert.ok(broken.title.length > 1 && broken.over <= 0, 'A longer one is broken');
    // The buttons are higher for a finger, and the first line is still beside them.
    await onPhone(tools, 'page-header', 'back-to-the-list', async (phone) => {
      const edit = phone.getByRole('button', { name: 'Edit' });
      await edit.evaluate((node) => node.removeAttribute('data-size'));
      const { title, buttons } = await drawn(phone);
      assert.ok(buttons[0].bottom - buttons[0].y >= 44, 'A button for a finger');
      assert.ok(Math.abs(middle(buttons[0]) - middle(title[0])) <= 1.5, 'In line on a phone');
    });
  },

  link: async (tools) => {
    const { page, expect, assert } = tools;
    const root = tools.example();
    const link = root.getByRole('link', { name: 'All stories', exact: true });
    await expect(link).toBeVisible();
    // By itself and in a text: the same color, the same line.
    const [own, inText] = await root.evaluate((node) => {
      const text = node.ownerDocument.createElement('p');
      text.dataset.fui = 'text';
      text.innerHTML = '<a href="#a">One</a>';
      node.append(text);
      const looks = [node.querySelector('[data-fui="link"]'), text.firstChild].map((element) => {
        const style = getComputedStyle(element);
        const offset = parseFloat(style.textUnderlineOffset) / parseFloat(style.fontSize);
        return [
          style.color,
          style.textDecorationLine,
          style.textDecorationColor,
          offset.toFixed(2),
        ];
      });
      text.remove();
      return looks;
    });
    assert.deepEqual(own, inText, 'It looks like a link in a text');
    // The target is higher than the line. It still answers a little above the words.
    const reach = (root, size) =>
      root.evaluate((node, size) => {
        const link = node.querySelector('[data-fui="link"]');
        link.scrollIntoView({ block: 'center', behavior: 'instant' });
        const { x, y, width, height } = link.getBoundingClientRect();
        return [-1, 1].every((side) => {
          const at = y + height / 2 + side * (size / 2 - 1);
          return link.contains(node.ownerDocument.elementFromPoint(x + width / 2, at));
        });
      }, size);
    assert.ok(await reach(root, 24), 'A target of 24 px for a pointer');

    const away = await variant(tools, 'leaves-the-site');
    const outside = away.getByRole('link', { name: 'Harbor office (opens in a new tab)' });
    await expect(outside).toHaveAttribute('target', '_blank');

    const quiet = await variant(tools, 'quiet-until-the-pointer');
    const help = quiet.getByRole('link', { name: 'Shipping' });
    const line = () =>
      help.evaluate((node) => {
        const pen = new OffscreenCanvas(1, 1).getContext('2d');
        pen.fillStyle = getComputedStyle(node).textDecorationColor;
        pen.fillRect(0, 0, 1, 1);
        return pen.getImageData(0, 0, 1, 1).data[3];
      });
    assert.equal(await line(), 0, 'No line at first');
    await help.hover();
    await expect.poll(line, 'A line under the pointer').toBeGreaterThan(200);
    await page.mouse.move(0, 0);
    await stayOnPage(quiet);
    await help.focus();
    await page.keyboard.press('Enter');
    assert.equal(await quiet.evaluate((node) => node.followed), 'Shipping');

    // The arrow never stands alone in a line.
    const alone = await away.evaluate((node) => {
      const text = node.ownerDocument.createElement('p');
      text.innerHTML =
        '<a data-fui="link" data-external href="#a">the tide tables of the harbor office</a> and on';
      node.append(text);
      const widths = [];
      const link = text.firstChild;
      const { fontSize } = getComputedStyle(link);
      for (let width = 60; width < 320; width += 3) {
        text.style.inlineSize = width + 'px';
        const last = [...link.getClientRects()].at(-1);
        if (last.width < parseFloat(fontSize) * 1.5) widths.push(width);
      }
      text.remove();
      return widths;
    });
    assert.deepEqual(alone, [], 'Widths where the arrow is alone');

    await onPhone(tools, 'link', 'overview', async (phone) =>
      assert.ok(await reach(phone, 44), 'A target of 44 px for a finger'),
    );
  },

  stat: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await variant(tools, 'filter-a-list');
    const group = root.getByRole('group', { name: 'Orders by state' });
    const figure = (name) => group.getByRole('button', { name, exact: true });
    const rows = root.locator('tbody tr:visible');
    const places = () =>
      group.evaluate((node) =>
        [...node.querySelectorAll('button, dd, bdi')].map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return [x, y, width, height].map(Math.round);
        }),
      );
    await expect(figure('All orders')).toHaveAttribute('aria-pressed', 'true');
    await expect(figure('To pack')).toHaveAccessibleDescription('2');
    await expect(rows).toHaveCount(5);
    const before = await places();
    // The number is as good a place to press as the name.
    const number = await group.locator('dl').nth(1).locator('bdi').boundingBox();
    await page.mouse.click(number.x + number.width / 2, number.y + number.height / 2);
    await expect(figure('To pack')).toHaveAttribute('aria-pressed', 'true');
    await expect(figure('All orders')).toHaveAttribute('aria-pressed', 'false');
    await expect(rows).toHaveCount(2);
    assert.deepEqual(await places(), before, 'Nothing moves');
    await page.keyboard.press('Tab');
    await expect(figure('On the way')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(figure('On the way')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Rui Melo');
    // What says that it is chosen is a tick, and not a color alone.
    const ticks = () =>
      group.evaluate((node) =>
        [...node.querySelectorAll('dt')]
          .map((name) => getComputedStyle(name, '::after').clipPath)
          .map((shape, _, all) => shape !== all[0]),
      );
    await expect.poll(ticks).toEqual([false, false, true, false]);

    const links = await variant(tools, 'links-to-the-lists');
    await stayOnPage(links);
    await expect(links.getByRole('link', { name: 'New orders' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(links.locator('[aria-current]')).toHaveCount(1);
    // From corner to corner, with the change under the figure.
    const missed = await links.evaluate((node) =>
      [...node.querySelectorAll('dl')].flatMap((stat) => {
        const link = stat.querySelector('a');
        // What is above can still grow, and outside the window there is nothing to find.
        stat.scrollIntoView({ block: 'center', behavior: 'instant' });
        const { x, y, right, bottom } = stat.getBoundingClientRect();
        return [
          [x + 12, y + 12],
          [right - 12, y + 12],
          [x + 12, bottom - 12],
          [right - 12, bottom - 12],
          [(x + right) / 2, (y + bottom) / 2],
        ].filter((at) => node.ownerDocument.elementFromPoint(...at) !== link);
      }),
    );
    assert.deepEqual(missed, [], 'Places in a figure that are not its link');
    await links.locator('dl').nth(1).locator('[data-part="change"]').click({ force: true });
    assert.equal(await links.evaluate((node) => node.followed), 'Waiting for payment');

    await onPhone(tools, 'stat', 'filter-a-list', async (phone) => {
      const pack = phone.getByRole('button', { name: 'To pack', exact: true });
      await phone.locator('dl').nth(1).locator('bdi').tap({ force: true });
      await expect(pack).toHaveAttribute('aria-pressed', 'true');
      await expect(phone.locator('tbody tr:visible')).toHaveCount(2);
    });
  },

  table: async (tools) => {
    const { mode, expect, assert } = tools;
    const root = await variant(tools, 'with-a-title');
    const table = root.getByRole('table', { name: 'Stories in the June issue', exact: true });
    await expect(table).toBeVisible();
    await expect(root.getByRole('heading', { level: 2 })).toHaveText('Stories in the June issue');
    for (const width of [640, 420, 343, 288]) {
      await setWidth(root, width);
      const at = await root.evaluate((node) => {
        const words = (selector) => {
          const range = node.ownerDocument.createRange();
          range.selectNodeContents(node.querySelector(selector));
          return range.getBoundingClientRect().toJSON();
        };
        const frame = node.querySelector('[data-fui="table-frame"]');
        return {
          title: words('[data-part="title"]'),
          first: words('thead th:first-child'),
          last: words('thead th:last-child'),
          button: node.querySelector('[data-part="actions"] > *').getBoundingClientRect().toJSON(),
          over: frame.scrollWidth - frame.clientWidth,
        };
      });
      assert.ok(at.over <= 0, 'Nothing sticks out at ' + width);
      assert.ok(Math.abs(at.title.x - at.first.x) < 1, 'In line with the first column at ' + width);
      const beside = at.button.x > at.title.right;
      if (beside && width > 420)
        assert.ok(Math.abs(at.button.right - at.last.right) < 1, 'And with the last one');
      assert.ok(at.title.bottom < at.first.y, 'Above the table at ' + width);
    }
    if (mode === 'React') return;
    // Tools have a row under the title, and the bar for chosen rows lies over that row alone.
    const over = await root.evaluate((node) => {
      const frame = node.querySelector('[data-fui="table-frame"]');
      const bars = ['toolbar', 'selection'].map((name) => {
        const bar = node.ownerDocument.createElement('div');
        bar.dataset.part = name;
        bar.innerHTML = '<span><span data-part="count">0</span> selected</span>';
        return bar;
      });
      frame.querySelector('[data-part="header"]').after(...bars);
      const [head, tools, chosen] = [frame.children[0], ...bars].map((bar) =>
        bar.getBoundingClientRect(),
      );
      return [tools.top >= head.bottom - 1, Math.abs(tools.top - chosen.top) < 1];
    });
    assert.deepEqual(over, [true, true], 'The tools are under the title');
  },
};
