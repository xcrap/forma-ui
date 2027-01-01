import { showExample } from '../catalog-browser.mjs';

/*
  Each key is a catalog id. The function runs once in HTML and once in React, on a fresh page.
  example() is the default example, example('slug') a variant, both as a Playwright locator.
*/
const box = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());
const near = (left, right) => Math.abs(left - right) < 1;
/** Examples further down a page mount when they come near the view. */
async function reach(page, example, slug) {
  await showExample(page, slug);
  const root = example(slug);
  await root.locator('[data-fui]').first().waitFor();
  return root;
}

export default {
  stat: async ({ page, example, expect, assert }) => {
    const group = example().getByRole('group', { name: 'The desk this week' });
    const stats = group.locator('[data-fui="stat"]');
    await expect(stats).toHaveCount(4);
    // The arrow carries its direction as a word, and the trend a sentence.
    await expect(stats.nth(2).getByRole('img', { name: 'Down', exact: true })).toBeVisible();
    await expect(stats.first().getByRole('img', { name: /^Readers per week/ })).toBeVisible();

    const columns = () =>
      stats.evaluateAll((all) => {
        const tops = all.map((stat) => Math.round(stat.getBoundingClientRect().top));
        return tops.filter((top) => top === tops[0]).length;
      });
    await expect.poll(columns).toBe(4);
    // Parts share their rows, even when one label needs two lines.
    await stats
      .nth(1)
      .locator('dt')
      .evaluate((label) => (label.textContent = 'Average time spent on a story'));
    const values = await stats
      .locator('[data-part="value"]')
      .evaluateAll((all) => all.map((value) => value.getBoundingClientRect().bottom));
    assert.ok(
      values.every((bottom) => near(bottom, values[0])),
      'Figures share a line: ' + values,
    );
    // Four, two or one, by the room there is. Never three and one. A number is never broken in
    // two, and the figures of a row have one size.
    const figures = stats.locator('[data-part="value"] > bdi');
    const amounts = ['€88,888', '98', '€8,888,888', '€00,000'];
    await figures.evaluateAll(
      (all, texts) => all.forEach((figure, index) => (figure.textContent = texts[index])),
      amounts,
    );
    const seen = new Set();
    for (const width of [900, 760, 640, 520, 430, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const room = (await box(group)).width / 16;
      const count = await columns();
      assert.equal(count, room > 42 ? 4 : room > 18 ? 2 : 1, 'Columns in ' + room + 'rem');
      seen.add(count);
      const drawn = await figures.evaluateAll((all) =>
        all.map((figure) => {
          const text = document.createRange();
          text.selectNodeContents(figure);
          const lines = Array.from(text.getClientRects());
          const room = figure.parentElement.getBoundingClientRect();
          const over = Math.max(...lines.map((line) => line.width)) - room.width;
          return { lines: lines.length, over, size: getComputedStyle(figure).fontSize };
        }),
      );
      for (const [index, { lines, over, size }] of drawn.entries()) {
        const what = amounts[index] + ' in ' + room + 'rem';
        assert.equal(lines, 1, what + ' is in one piece');
        assert.ok(over < 1, what + ' fits its column: ' + over);
        assert.equal(size, drawn[0].size, what + ' is as large as the first');
      }
    }
    assert.ok(seen.has(1) && seen.has(2), 'Columns below the full width: ' + [...seen]);

    // The last point sits at the end of the line, and at its start where text runs the other way.
    await page.setViewportSize({ width: 1366, height: 900 });
    const trend = stats.first().locator('svg');
    const last = trend.locator('[data-mark="last"]');
    const side = async () => {
      const [point, picture] = [await box(last), await box(trend)];
      // Firefox counts its round line to the box.
      const x = point.x + point.width / 2;
      return near(x, picture.x) ? 'left' : near(x, picture.right) ? 'right' : x;
    };
    assert.equal(await side(), 'right');
    await group.evaluate((element) => (element.dir = 'rtl'));
    assert.equal(await side(), 'left');
  },

  meter: async ({ page, mode, example, expect, assert }) => {
    const bar = example().getByRole('meter', { name: 'Photo archive' });
    await expect(bar).toHaveAttribute('aria-valuetext', '41.6 of 50 GB');
    await expect(bar).toHaveAccessibleDescription(/^Nearly full/);
    const segmented = await reach(page, example, 'storage-by-type');
    const parts = await segmented
      .locator('[data-part="bar"] > span')
      .evaluateAll((all) => all.map((part) => part.getBoundingClientRect().width));
    const { width } = await box(segmented.locator('meter'));
    assert.ok(Math.abs(parts[0] / width - 0.382) < 0.02, 'Share of the first part: ' + parts[0]);
    assert.ok(
      parts.every((part, index) => index === 0 || part < parts[index - 1]),
      'Parts follow their amounts: ' + parts,
    );

    const gauges = (await reach(page, example, 'upright')).locator('[data-fui="meter"]');
    const gauge = await box(gauges.first());
    assert.ok(gauge.height > gauge.width * 3, 'It stands up: ' + JSON.stringify(gauge));
    await expect(gauges.nth(1).getByRole('meter')).toHaveAccessibleName('Urgency');
    await expect(gauges.nth(1).getByRole('meter')).toHaveAttribute('aria-valuetext', 'Medium');

    const rings = await reach(page, example, 'rings');
    const ring = rings.locator('[data-fui="meter"]').nth(1);
    await expect(ring).toHaveAttribute('data-level', 'warning');
    const fill = () => ring.evaluate((el) => el.style.getPropertyValue('--fui-meter-fill').trim());
    assert.equal(await fill(), '92');
    if (mode === 'React') return;
    // In plain HTML a script changes the native meter alone, and the ring follows.
    const meter = ring.locator('meter');
    await meter.evaluate((el) => (el.value = 4950));
    await expect(ring).toHaveAttribute('data-level', 'danger');
    await expect.poll(fill).toBe('99');
    await meter.evaluate((el) => (el.value = 1000));
    await expect(ring).not.toHaveAttribute('data-level');
    await expect.poll(fill).toBe('20');
    // A plan without a quota has nothing to divide by.
    await meter.evaluate((el) => (el.max = 0));
    await expect.poll(fill).toBe('0');
  },

  dial: async ({ page, example, expect }) => {
    const speeds = example().getByRole('meter');
    const numbers = example().locator('[data-part="value"] > b');
    await expect(speeds.first()).toHaveAccessibleName('Upload');
    await expect(speeds.first()).toHaveAccessibleDescription('About as usual');
    await example().getByRole('button', { name: 'Measure again' }).click();
    await expect(example().getByRole('status')).toHaveText('Connecting');
    await expect(numbers).toHaveText(['0', '0', '0']);
    await expect(example().getByRole('status')).toHaveText('Faster than usual');
    await expect(numbers).toHaveText(['92', '438', '9']);
    await expect(speeds.nth(1)).toHaveAttribute('aria-valuetext', '438 Mbps');

    const servers = await reach(page, example, 'load-of-four-servers');
    const search = servers.locator('[data-fui="dial"]').nth(1);
    await expect(search).toHaveAttribute('data-level', 'warning');
    await servers.getByRole('radio', { name: 'Last hour' }).click();
    await expect(search).toHaveAttribute('data-level', 'danger');
    await servers.getByRole('radio', { name: 'Last week' }).click();
    await expect(search).not.toHaveAttribute('data-level');
    await expect(servers.locator('b')).toHaveText(['35', '58', '47', '27']);

    const wind = await reach(page, example, 'wind-by-the-hour');
    const hour = wind.getByRole('slider');
    await hour.press('ArrowRight');
    await expect(wind.locator('b')).toHaveText('22');
    await hour.press('End');
    await expect(wind.getByRole('meter')).toHaveAttribute('aria-valuetext', '11 knots');

    const guests = await reach(page, example, 'warns-when-full');
    const enter = guests.getByRole('button', { name: 'Group of 12 in' });
    await enter.click();
    await expect(guests.getByRole('status')).toHaveText('Nearly full');
    await enter.click();
    await enter.click();
    await expect(guests.locator('[data-fui="dial"]')).toHaveAttribute('data-level', 'danger');
    await expect(guests.getByRole('status')).toHaveText(/^Full/);
    await expect(guests.getByRole('meter')).toHaveAttribute('aria-valuetext', '120 of 120');
    await expect(enter).toHaveAttribute('aria-disabled', 'true');
  },

  'rolling-number': async ({ page, example, expect }) => {
    const balance = example().locator('[data-fui="rolling-number"]');
    const press = (name) => example().getByRole('button', { name });
    await press('Take a payment').click();
    await expect(balance).toHaveText('€1,023.70');
    await expect(balance).toHaveJSProperty('value', '1023.7');
    await expect(example().getByRole('status')).toHaveText('€37.20 received');
    await press('Undo').click();
    await expect(balance).toHaveText('€986.50');

    const stats = await reach(page, example, 'in-a-stat');
    await stats.getByRole('radio', { name: 'Month' }).click();
    await expect(stats.locator('[data-part="value"]')).toHaveText(['€24,210', '371', '91%']);

    const prints = await reach(page, example, 'price-and-quantity');
    await prints.getByRole('button', { name: 'One more print' }).click();
    await expect(prints.getByRole('button', { name: 'Add to basket €144.00' })).toBeVisible();

    const follow = await reach(page, example, 'beside-a-button');
    await follow.getByRole('button').click();
    await expect(follow.getByRole('button', { name: 'Following', pressed: true })).toBeVisible();
    await expect(follow.locator('data')).toHaveText('1,205');

    const issue = await reach(page, example, 'status-line');
    await issue.getByRole('button').click();
    await expect(issue.getByRole('status')).toHaveText('Checking 12 links');
    await expect(issue.getByRole('status')).toHaveText('Published at 14:05');

    const ferry = await reach(page, example, 'time-of-departure');
    await ferry.getByRole('radio', { name: 'Velas' }).click();
    await expect(ferry.locator('time')).toHaveText('17:45');
    await expect(ferry.locator('time')).toHaveAttribute('datetime', '17:45');
  },

  timer: async ({ page, example, expect }) => {
    const press = (root, name) => root.getByRole('button', { name, exact: true }).click();
    const time = (root) => root.getByRole('timer').locator('time');
    const focus = example();
    await press(focus, '+1 min');
    await expect(time(focus)).toHaveText('7:40');
    await expect(focus.getByRole('timer', { name: 'Focus' })).toContainText('of 11:00');
    await press(focus, 'Start');
    await expect(time(focus)).toHaveText('7:38');
    await press(focus, 'Pause');
    await expect(focus.getByText('Paused')).toBeVisible();
    await expect(focus.getByRole('button', { name: 'Start' })).toBeVisible();

    const rest = await reach(page, example, 'rest-between-sets');
    await press(rest, '+15 sec');
    await expect(time(rest)).toHaveText('0:45');
    await rest.getByRole('radio', { name: 'Time rested' }).click();
    await expect(time(rest)).toHaveText('0:15');
    await press(rest, 'Start');
    await expect(time(rest)).toHaveText('0:16');

    const message = await reach(page, example, 'message-with-undo');
    await press(message, 'Send');
    await expect(time(message)).toHaveText('0:08');
    await press(message, 'Undo');
    await expect(time(message)).toHaveText('0:10');
    await press(message, 'Send');
    await expect(message.getByText('Sent. The first replies come here.')).toBeVisible();
    await press(message, 'New');
    await expect(message.getByText('Leaves in')).toBeVisible();

    const recipe = await reach(page, example, 'steps-of-a-recipe');
    await press(recipe, 'Start');
    await expect(time(recipe)).toHaveText(['0:38', '1:15', '0:50']);
    // The first step ends as if its time were over.
    const steps = recipe.locator('[data-fui="timer"]');
    await steps.first().evaluate((step) => (step.dataset.left = '1'));
    await expect(steps.first()).toHaveAttribute('data-state', 'done');
    await expect(steps.nth(1)).toHaveAttribute('data-state', 'running');
    await press(recipe, 'Pause');
    await expect(steps.nth(1)).toHaveAttribute('data-state', /ready|paused/);
    await press(recipe, 'Start');
    for (const place of [1, 2]) {
      await steps.nth(place).evaluate((step) => (step.dataset.left = '1'));
      await expect(steps.nth(place)).toHaveAttribute('data-state', 'done');
    }
    await press(recipe, 'Again');
    await expect(time(recipe)).toHaveText(['0:40', '1:15', '0:50']);
  },

  'live-activity': async ({ page, example, expect }) => {
    const press = (root, name) => root.getByRole('button', { name, exact: true }).click();
    // The circle that leaves keeps its words until it is gone.
    const pill = (root, name) => root.locator('[data-role="main"] > button').getByText(name);
    const note = (root, text) => root.locator('[data-open] [data-part="note"]').getByText(text);
    const draft = example();
    await pill(draft, 'Adding 18 photos').click();
    await press(draft, 'Pause');
    await expect(note(draft, '7 are waiting')).toBeVisible();
    await expect(draft.getByRole('progressbar', { name: 'Photos added' })).toBeVisible();
    await press(draft, 'Cancel');
    await pill(draft, 'Saved').click();
    await press(draft, 'Add 18 photos');
    await expect(pill(draft, 'Adding 18 photos')).toBeVisible();

    const two = await reach(page, example, 'a-call-and-a-break');
    await pill(two, 'Inês Moura').click();
    await press(two, 'Mute');
    await expect(two.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
    await press(two, 'End call');
    await pill(two, 'Break').click();
    const left = two.locator('[data-open] [data-size="sm"] > time');
    await expect(left).toHaveText(/^3:/);
    await press(two, '+1 min');
    await expect(left).toHaveText(/^4:/);
    await press(two, 'End');
    await press(two, 'Call Inês');
    await expect(pill(two, 'Inês Moura')).toBeVisible();

    const ferry = await reach(page, example, 'above-a-bottom-bar');
    await pill(ferry, 'Ferry to Velas').click();
    await expect(note(ferry, 'Boarding at gate 2')).toBeVisible();

    // One ends and the next begins, and the panel stays open.
    const photos = await reach(page, example, 'from-start-to-end');
    await press(photos, 'Add 18 photos');
    await pill(photos, 'Adding 18 photos').click();
    await expect(note(photos, 'They are at the end of the story')).toBeVisible();
    await press(photos, 'Done');
    await expect(photos.locator('[data-role]')).toHaveCount(0);

    const header = await reach(page, example, 'saving-in-a-header');
    await press(header, 'Save');
    await pill(header, 'Not saved').click();
    await press(header, 'Try again');
    await expect(header.locator('[data-role="main"] > span')).toHaveText('Saved');
  },

  heatmap: async ({ page, example, expect, assert }) => {
    const root = example();
    // Asked for its name each time, the Firefox of Playwright crashes further down.
    const grid = root.getByRole('grid');
    await expect(grid).toHaveAccessibleName('Stories filed this quarter');
    const readout = root.locator('[data-part="readout"]');
    const stops = grid.locator('td[tabindex="0"]');
    await expect(stops).toHaveCount(1);
    await expect(stops).toHaveAccessibleName('Wednesday, December 31, 2025, Stories filed, 0');
    await expect(readout).toBeHidden();

    // Pointer: the value appears, stays inside the figure and goes away again.
    const busiest = grid.locator('td[data-level="4"]');
    await busiest.hover();
    await expect(readout).toContainText('Thursday, October 9, 2025');
    await expect(readout.locator('b')).toHaveText('15');
    const [note, figure] = [await box(readout), await box(root.locator('figure'))];
    assert.ok(note.x >= figure.x - 1 && note.right <= figure.right + 1, 'Readout stays inside');
    await root.locator('figcaption').hover();
    await expect(readout).toBeHidden();

    // Keyboard: one stop, days down and weeks across, blank days skipped or refused.
    const day = () => grid.locator('td:focus').getAttribute('aria-label');
    await stops.focus();
    await expect(readout).toBeVisible();
    await page.keyboard.press('ArrowDown');
    assert.match(await day(), /December 31/, 'There is no day after the last one');
    await page.keyboard.press('ArrowUp');
    assert.match(await day(), /^Tuesday, December 30/);
    await page.keyboard.press('ArrowLeft');
    assert.match(await day(), /^Tuesday, December 23/);
    await page.keyboard.press('Home');
    assert.match(await day(), /^Tuesday, October 7/, 'The quarter opens on a Wednesday');
    await page.keyboard.press('Control+Home');
    assert.match(await day(), /^Wednesday, October 1/);
    await page.keyboard.press('Control+End');
    assert.match(await day(), /^Wednesday, December 31/);
    await expect(stops).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(readout).toBeHidden();
    await grid.evaluate((element) => (element.closest('figure').dir = 'rtl'));
    await page.keyboard.press('ArrowRight');
    assert.match(await day(), /^Wednesday, December 24/, 'Arrows follow the page');

    // Narrow: it scrolls inside itself from the latest week, and focus brings a day into view.
    await page.setViewportSize({ width: 390, height: 844 });
    const year = await reach(page, example, 'full-year');
    const scroller = year.locator('[data-part="scroll"]');
    const visible = (cell) =>
      cell.evaluate((element) => {
        const [cell, view] = [element, element.closest('[data-part="scroll"]')].map((node) =>
          node.getBoundingClientRect(),
        );
        const labels = element.parentElement.cells[0].getBoundingClientRect();
        return cell.right <= view.right + 1 && cell.left >= labels.right - 1;
      });
    await scroller.scrollIntoViewIfNeeded();
    assert.ok(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth), 'It scrolls');
    const latest = year.locator('td[tabindex="0"]');
    assert.ok(await visible(latest), 'It opens at the latest week');
    // The weekdays never cover part of a week, at the start and after any swipe.
    const covered = () =>
      scroller.evaluate((view) => {
        const [label, ...days] = view.querySelector('tbody tr').cells;
        const edge = label.getBoundingClientRect().right;
        return days
          .map((day) => day.getBoundingClientRect())
          .filter((day) => day.left < edge - 1 && day.right > edge + 1).length;
      });
    assert.equal(await covered(), 0, 'It opens with whole weeks');
    await scroller.evaluate((view) => view.scrollBy({ left: -105, behavior: 'instant' }));
    await expect.poll(covered).toBe(0);
    await latest.focus();
    await page.keyboard.press('Control+Home');
    assert.match(
      await year.locator('td:focus').getAttribute('aria-label'),
      /^Wednesday, January 1, 2025/,
    );
    await expect.poll(() => visible(year.locator('td:focus'))).toBe(true);

    // New data renames the day at once, under a resting pointer as well.
    await page.setViewportSize({ width: 1366, height: 900 });
    await grid.scrollIntoViewIfNeeded();
    await busiest.hover();
    await busiest.evaluate((cell) => (cell.textContent = '21'));
    await expect(readout.locator('b')).toHaveText('21');
    // Escape closes it wherever the focus is.
    await root.locator('figcaption').evaluate((title) => {
      title.tabIndex = -1;
      title.focus();
    });
    await page.keyboard.press('Escape');
    await expect(readout).toBeHidden();
    // It stays closed when the browser enters the same day again, and the next day opens it.
    await busiest.dispatchEvent('pointerover', { bubbles: true, pointerType: 'mouse' });
    await expect(readout).toBeHidden();
    await root.locator('figcaption').hover();
    await busiest.hover();
    await expect(readout).toBeVisible();
    await root.locator('figcaption').hover();
    await expect(readout).toBeHidden();

    // A script that empties the current day leaves no name behind and keeps a single stop.
    const table = root.locator('table');
    const empty = (cells) =>
      cells.evaluateAll((all) => {
        for (const cell of all) {
          cell.removeAttribute('data-level');
          cell.textContent = '';
        }
      });
    await empty(stops);
    await expect(stops).toHaveCount(1);
    await expect(table.locator('tbody td[aria-label]')).toHaveCount(1);
    // A weekday, or a whole heatmap, without data keeps its rows.
    const heights = () =>
      table
        .locator('tbody tr')
        .evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));
    const before = await heights();
    await empty(table.locator('tbody tr').last().locator('td'));
    assert.deepEqual(await heights(), before, 'Rows without data keep their height');
    await empty(table.locator('td[data-level]'));
    assert.deepEqual(await heights(), before, 'An empty heatmap keeps its rows');
    await expect(table.locator('[tabindex], [aria-label]')).toHaveCount(0);
    await expect(table).not.toHaveAttribute('role');

    // Server templates often write lang="pt_BR", which Intl refuses.
    await year.locator('figure').evaluate((figure) => {
      figure.ownerDocument.documentElement.lang = 'pt_BR';
      figure.removeAttribute('data-locale');
    });
    await expect(year.locator('td[tabindex="0"]')).toHaveAccessibleName(/ de 2025, /);
  },

  'description-list': async ({ page, example, assert }) => {
    const list = example().locator('dl');
    const beside = () =>
      list.evaluate((element) => {
        const [term, detail] = element.querySelectorAll('dt, dd');
        const [left, right] = [term, detail].map((node) => node.getBoundingClientRect());
        return right.left >= left.right - 1 && right.top < left.bottom;
      });
    assert.ok(await beside(), 'Terms stand beside their details');
    // The same viewport with a narrow container: the list answers to its own width.
    await list.evaluate((element) => (element.style.inlineSize = '16rem'));
    assert.ok(!(await beside()), 'Terms stack in a narrow container');
    // Parents that shrink to fit ask a child for its least width. The list gives all of it back.
    const widths = await list.evaluate((element) => {
      const [frame, item] = [0, 0].map(() => element.ownerDocument.createElement('div'));
      element.style.inlineSize = '';
      element.replaceWith(frame);
      frame.append(item);
      item.append(element);
      frame.style.inlineSize = '12rem';
      return ['grid', 'flex', 'table'].map((display) => {
        frame.style.display = display;
        item.style.display = display === 'table' ? 'table-cell' : '';
        return [display, element.getBoundingClientRect().width];
      });
    });
    for (const [display, width] of widths) assert.ok(width <= 192, display + ' item: ' + width);

    await page.setViewportSize({ width: 320, height: 900 });
    const card = (await reach(page, example, 'stacked-in-a-card')).locator('dl');
    const fits = await card.evaluate((element) => element.scrollWidth <= element.clientWidth);
    assert.ok(fits, 'Unbreakable values wrap');
    // Actions keep to the end of their row, stacked or not.
    const edges = await (
      await reach(page, example, 'row-actions')
    )
      .locator('dl > div')
      .evaluateAll((rows) =>
        rows.map((row) => {
          const button = row.querySelector('button').getBoundingClientRect();
          return Math.round(button.right - row.getBoundingClientRect().right);
        }),
      );
    assert.equal(new Set(edges).size, 1, 'Actions share an edge: ' + edges);
  },
};
