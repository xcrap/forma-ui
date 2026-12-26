import { showExample } from '../catalog-browser.mjs';

/** Another example of the component, once it is there. */
async function reach({ page, example }, slug) {
  await showExample(page, slug);
  const root = example(slug);
  await root.locator('[data-fui]').first().waitFor();
  return root;
}

/** Where the letters of an element stand, from the top of the page. */
const baseline = (element) => {
  const mark = document.createElement('span');
  mark.style.cssText = 'display: inline-block; inline-size: 0; block-size: 0';
  element.prepend(mark);
  const { bottom } = mark.getBoundingClientRect();
  mark.remove();
  return Math.round(bottom * 2) / 2;
};

/** Buttons of plain HTML whose typed character gives way to an icon: the markup and that icon. */
const typed = [
  ['x', '<div data-fui="dialog"><button data-part="dismiss"><span>×</span></button></div>', 'span'],
  ['x', '<div data-fui="toast"><button data-part="dismiss"><span>×</span></button></div>', 'span'],
  ['x', '<div data-fui="composer"><button data-clear-files>×</button></div>', 'button'],
  ...Object.entries({
    bold: 'bold',
    italic: 'italic',
    code: 'code',
    strike: 'strikethrough',
    underline: 'underline',
    highlight: 'highlighter',
    'align-start': 'text-align-start',
    'align-center': 'text-align-center',
    'align-end': 'text-align-end',
    heading: 'heading',
    paragraph: 'pilcrow',
    list: 'list',
    ordered: 'list-ordered',
    quote: 'quote',
    lift: 'outdent',
    undo: 'undo',
    redo: 'redo',
  }).map(([format, icon]) => [
    icon,
    `<div data-fui="editor"><button data-format="${format}">A</button></div>`,
    'button',
  ]),
];

export default {
  table: async (tools) => {
    const { page, expect, assert } = tools;
    const root = await reach(tools, 'select-and-sort');
    const table = root.getByRole('table');
    const bar = root.locator('[data-part="selection"]');
    const count = bar.locator('[data-part="count"]');
    const boxes = table.locator('tbody').getByRole('checkbox');
    const all = table.getByRole('checkbox', { name: 'All stories' });
    const heard = () => table.evaluate((element) => element.heard);
    await table.evaluate((element) => {
      element.heard = [];
      for (const name of ['select', 'sort', 'resize'])
        element.addEventListener('fui:table-' + name, ({ detail }) =>
          element.heard.push([name, detail]),
        );
    });

    // One line for the first words of a row, whatever its cells hold.
    const lines = await table
      .locator('tbody tr')
      .first()
      .locator('th, td + td')
      .evaluateAll((cells, find) => cells.map(new Function('return ' + find)()), String(baseline));
    assert.equal(new Set(lines).size, 1, 'Baselines of a row: ' + lines);

    // Choosing: one, a range with Shift, everything, nothing.
    await expect(bar).toBeHidden();
    await boxes.nth(0).click();
    await expect(bar).toBeVisible();
    await expect(count).toHaveText('1');
    assert.deepEqual(await heard(), [['select', { values: ['Working the black sand'] }]]);
    await boxes.nth(2).click({ modifiers: ['Shift'] });
    await expect(count).toHaveText('3');
    await expect(all).toHaveJSProperty('indeterminate', true);
    await all.click();
    await expect(count).toHaveText('4');
    await expect(all).toBeChecked();
    await all.click();
    await expect(bar).toBeHidden();
    await expect(root.getByRole('status')).toHaveText('None selected');

    // Order: numbers as numbers, said once for those who do not see it.
    const words = table.getByRole('columnheader', { name: 'Words' });
    const first = table.getByRole('rowheader').first();
    await words.getByRole('button').click();
    await expect(words).toHaveAttribute('aria-sort', 'ascending');
    await expect(first).toHaveText('Tide tables');
    await words.getByRole('button').click();
    await expect(words).toHaveAttribute('aria-sort', 'descending');
    await expect(first).toHaveText('Working the black sand');
    await expect(root.getByRole('status')).toHaveText('Sorted by Words, descending');
    // A dash is no number. Its row goes last, whatever the direction.
    const at = await words.evaluate((head) => head.cellIndex);
    const read = () =>
      table.evaluate((element, at) => {
        const cells = Array.from(element.tBodies[0].rows, (row) => row.cells[at].textContent);
        return cells.map((text) => text.trim());
      }, at);
    const given = await read();
    await table.evaluate((element, at) => {
      element.tBodies[0].rows[1].cells[at].textContent = '–';
    }, at);
    const others = given.toSpliced(1, 1);
    for (const order of [others.toReversed(), others]) {
      await words.getByRole('button').click();
      assert.deepEqual(await read(), [...order, '–']);
    }

    // Widths, with the keys: a step, a large step, and as wide as the longest text.
    await table.evaluate((element) => element.setAttribute('data-resizable', ''));
    const grip = table.getByRole('separator', { name: 'Story' });
    const width = async () => Number(await grip.getAttribute('aria-valuenow'));
    const start = await width();
    await grip.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await width(), start + 16);
    await page.keyboard.press('Shift+ArrowLeft');
    assert.equal(await width(), start - 48);
    await page.keyboard.press('Enter');
    const fitted = await width();
    const room = await first.evaluate((cell) => cell.scrollWidth <= cell.clientWidth);
    assert.ok(room, 'The longest story fits in ' + fitted);
    assert.equal((await heard()).at(-1)[0], 'resize');
    // The whole width counts, and not the part of it under 100.
    const most = Number(await grip.getAttribute('aria-valuemax'));
    assert.ok(most >= fitted, 'at most ' + most);
    await expect(grip).toHaveAttribute('aria-valuetext', fitted + ' px');
    // A click that goes nowhere offers the steps as buttons, and a drag does not.
    const steps = root.locator('xpath=ancestor::body').locator('[data-part="steps"]');
    await grip.click();
    await steps.getByRole('button', { name: 'Larger' }).click();
    await steps.getByRole('button', { name: 'Larger' }).click();
    await steps.getByRole('button', { name: 'Smaller' }).click();
    assert.equal(await width(), fitted + 16);
    await page.keyboard.press('Escape');
    await expect(steps).toHaveCount(0);
    const { x, y, width: thick, height } = await grip.boundingBox();
    await page.mouse.move(x + thick / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + thick / 2 + 20, y + height / 2, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await expect(steps).toHaveCount(0);

    // A row that opens.
    const rows = await reach(tools, 'rows-that-open');
    const details = rows.getByRole('button', { name: 'Details of Spring' });
    const paper = rows.getByText('Printed in Ponta Delgada');
    await expect(paper).toBeHidden();
    await details.click();
    await expect(details).toHaveAttribute('aria-expanded', 'true');
    await expect(paper).toBeVisible();

    // Fields without a frame get it from the pointer or the focus.
    const fields = await reach(tools, 'quiet-fields');
    const price = fields.getByRole('textbox', { name: 'Price of Print' });
    const ground = () =>
      price.evaluate((field) => {
        const { backgroundColor, borderTopColor } = getComputedStyle(field);
        return [backgroundColor, borderTopColor].join();
      });
    const rest = await ground();
    await price.focus();
    await expect.poll(ground).not.toBe(rest);

    // On a phone every row is a block, and each value has the name of its column.
    const plain = await reach(tools, 'striped-rows');
    await page.setViewportSize({ width: 390, height: 844 });
    const names = await plain
      .locator('thead th')
      .evaluateAll((cells) => cells.map((cell) => cell.textContent.trim()));
    const cell = plain.locator('tbody tr').first().locator('td').last();
    await expect(cell).toHaveAttribute('data-label', names.at(-1));
    await expect(plain.getByRole('columnheader')).toHaveCount(names.length);
  },

  chart: async (tools) => {
    const { page, expect, assert } = tools;
    // Two lines are never told apart by their color alone: each says its name, or one is dashed.
    const root = await reach(tools, 'two-weeks-compared');
    const chart = root.locator('[data-fui="chart"]');
    const told = () =>
      chart.evaluate((element) => {
        const ends = Array.from(element.querySelectorAll('[data-mark="end"]'), (end) => {
          const { left, right, top, bottom } = end.getBoundingClientRect();
          return { text: end.textContent, left, right, top, bottom };
        });
        const plot = element.querySelector('[data-part="plot"]').getBoundingClientRect();
        return {
          named: ends.length === 2 && ends.every(({ text }) => /week/.test(text)),
          dashed: 'dashed' in element.dataset,
          apart: ends.every(
            (end, index) => !index || Math.abs(end.top - ends[index - 1].top) >= 14,
          ),
          // Firefox counts the line around a letter, which is 4px wide, to its box.
          inside: ends.every(({ left, right }) => left >= plot.left - 3 && right <= plot.right + 3),
        };
      });
    for (const width of [1366, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(async () => {
          const { named, dashed, apart, inside } = await told();
          return named !== dashed && apart && inside;
        }, 'Names or dashes at ' + width)
        .toBe(true);
    }
    await page.setViewportSize({ width: 1366, height: 900 });

    // A legend that filters: one off, the rest stays, and the last one cannot leave.
    await chart.evaluate((element) => (element.dataset.legend = 'filter'));
    const names = chart.locator('[data-part="legend"]').getByRole('button');
    await expect(names).toHaveCount(2);
    const drawn = chart.locator('g[data-series]');
    await names.first().click();
    await expect(names.first()).toHaveAttribute('aria-pressed', 'false');
    await expect(drawn).toHaveCount(1);
    await names.first().click();
    await expect(drawn).toHaveCount(2);

    // A figure outside the chart follows the pointer and the arrow keys, and comes back.
    const story = await reach(tools, 'figure-that-follows');
    const figure = story.locator('[data-fui="stat"]');
    const plot = story.locator('[data-part="plot"]');
    const summary = story.locator('summary');
    const hidden = () => summary.evaluate((node) => getComputedStyle(node.parentElement).clipPath);
    await expect(plot).toHaveAttribute('aria-valuetext', 'Today, €2,406');
    await plot.hover({ position: { x: 2, y: 20 } });
    await expect(figure).toContainText('€1,980');
    await expect(figure).toContainText('Monday');
    await expect(plot.locator('[data-part="readout"]')).toBeHidden();
    await page.mouse.move(0, 0);
    await expect(figure).toContainText('€2,406');
    await plot.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(figure).toContainText('Thursday');
    await expect(plot).toHaveAttribute('aria-valuetext', 'Thursday, €2,064');
    await page.keyboard.press('Home');
    await expect(figure).toContainText('Monday');
    await page.keyboard.press('Escape');
    await expect(figure).toContainText('Today');
    assert.notEqual(await hidden(), 'none', 'the way to the table waits');
    await page.keyboard.press('Tab');
    await expect(summary).toBeFocused();
    assert.equal(await hidden(), 'none', 'and shows with focus');
    await page.keyboard.press('Enter');
    await expect(story.getByRole('table')).toBeVisible();

    // Bars start at zero, share their ground and stay thin.
    const bars = await reach(tools, 'lying-bars');
    const marks = bars.locator('[data-mark="bar"]');
    await expect(marks.first()).toBeVisible();
    const boxes = await marks.evaluateAll((all) =>
      all.map((bar) => {
        const { left, height } = bar.getBoundingClientRect();
        return [Math.round(left), height];
      }),
    );
    assert.equal(new Set(boxes.map(([left]) => left)).size, 1, 'One start: ' + boxes);
    assert.ok(
      boxes.every(([, height]) => height <= 20.5),
      'At most 20 px: ' + boxes,
    );
    // The line of the goal ends before a number that it would cross. The thick line around the
    // letters that does this is a text of its own, because Firefox paints it over the letters.
    const crossed = await bars.locator('[data-crossed]').evaluateAll((all) =>
      all.map((outline) => {
        const number = outline.nextElementSibling;
        return [outline.textContent === number.textContent, getComputedStyle(number).stroke];
      }),
    );
    assert.deepEqual(crossed, [[true, 'none']], 'the number stands on its outline');
  },

  kanban: async (tools) => {
    const { expect } = tools;
    const board = (await reach(tools, 'limits-and-actions')).locator('[data-fui="kanban"]');
    const lane = (id) => board.locator('[data-lane="' + id + '"]');
    const count = (id) => lane(id).locator('header [data-part="count"]');
    // Over its limit, and then as many as it holds.
    await expect(count('review')).toHaveText('3 / 2');
    await expect(lane('review')).toHaveAttribute('data-over', '');
    await lane('review').getByRole('button', { name: 'Move Tide tables to next stage' }).click();
    await expect(count('review')).toHaveText('2 / 2');
    await expect(lane('review')).not.toHaveAttribute('data-over');
    await expect(count('ready')).toHaveText('1');
    await lane('ready').getByRole('button', { name: 'Add a card' }).click();
    await expect(count('ready')).toHaveText('2');
    await expect(lane('ready').locator('[data-card]').last()).toContainText('Untitled story');
  },

  badge: async (tools) => {
    const { page, expect } = tools;
    const root = await reach(tools, 'removable-filters');
    const filters = root.getByRole('group', { name: 'Filters' });
    // The keyboard goes on to the next one, so that several can be removed in a row.
    await filters.getByRole('button', { name: 'Remove Travel' }).focus();
    await page.keyboard.press('Enter');
    await expect(filters.locator('[data-fui="badge"]')).toHaveCount(2);
    await expect(filters.getByRole('button', { name: 'Remove In review' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(filters.getByRole('button', { name: 'Remove Rui Melo' })).toBeFocused();
  },

  heatmap: async (tools) => {
    const { page, example, assert } = tools;
    const figure = example().locator('[data-fui="heatmap"]');
    await figure.evaluate((element) => {
      element.dataset.selectable = '';
      element.heard = [];
      element.addEventListener('fui:day-select', ({ detail }) => element.heard.push(detail));
    });
    await figure.locator('td[tabindex="0"]').focus();
    await page.keyboard.press('Enter');
    const [day] = await figure.evaluate((element) => element.heard);
    assert.match(JSON.stringify(day), /2025-12-31/);
  },

  icon: async ({ example, assert }) => {
    const found = await example().evaluate((root, typed) => {
      const host = document.createElement('div');
      root.append(host);
      const drawn = (element, pseudo) => {
        const { maskImage, maskPosition, maskSize } = getComputedStyle(element, pseudo);
        return { sheet: maskImage.includes('icons'), maskPosition, maskSize };
      };
      const results = typed.map(([icon, markup, selector]) => {
        host.innerHTML = markup + `<span data-fui="icon" data-icon="${icon}"></span>`;
        const button = host.querySelector(selector);
        return {
          name: markup,
          own: drawn(button, selector === 'span' ? null : '::before'),
          icon: drawn(host.querySelector('[data-icon]')),
        };
      });
      host.remove();
      return results;
    }, typed);
    for (const { name, own, icon } of found) {
      assert.ok(own.sheet, name + ' draws no icon');
      assert.match(own.maskPosition, /^[\d.]+% [\d.]+%$/, name + ' has no place on the sheet');
      assert.deepEqual(own, icon, name + ' draws another icon than its name');
    }
  },
};
