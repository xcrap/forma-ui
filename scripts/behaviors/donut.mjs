/*
  The ring of a chart on its way. Its borders and the fine line are numbers that a run of the browser
  carries, so a check stops that run at a moment and reads what is drawn there.
*/

import { inChromium } from '../engine.mjs';
import { only } from '../catalog-browser.mjs';
import { runScene } from '../behavior-fixture.mjs';
import { mount } from './react.mjs';
import { plain } from './standards.mjs';

const names = ['Rent', 'Food', 'Travel', 'Books', 'Gym', 'Phone', 'Water'];
const chart = (values = [40, 30, 20, 10], look = '', rows = []) => `
  <figure data-fui="chart" data-variant="donut" data-focusable data-total-label="spent" ${look}>
    <figcaption>May</figcaption><div data-part="plot" aria-hidden="true"></div>
    <ul role="list" data-part="legend"></ul>
    <details><summary>View data</summary><table data-fui="table">
      <thead><tr><th scope="col">What</th><th scope="col">Amount</th></tr></thead>
      <tbody>${values
        .map(
          (value, at) =>
            `<tr ${rows[at] ?? ''}><th scope="row">${names[at]}</th><td>${value}</td></tr>`,
        )
        .join('')}</tbody></table></details></figure>`;
const amounts = (page, ...values) =>
  page.evaluate((values) => {
    document.querySelectorAll('tbody td').forEach((cell, at) => (cell.textContent = values[at]));
  }, values);

/** Where the fine line begins and how long it is, and how large each part is, in hundredths. */
const drawn = (page) =>
  page.evaluate(() => {
    const line = document.querySelector('[data-mark="outline"]');
    const round = 2 * Math.PI * line.r.baseVal.value;
    const [dash] = line.getAttribute('stroke-dasharray').split(' ').map(Number);
    const start = 25 - (line.getAttribute('stroke-dashoffset') / round) * 100;
    const svg = line.ownerSVGElement;
    const middle = svg.viewBox.baseVal.width / 2;
    const plot = getComputedStyle(svg.parentElement);
    const inset = parseFloat(plot.getPropertyValue('--_ring-inset')) || 0;
    const reach = middle - inset - parseFloat(plot.getPropertyValue('--_ring-width')) / 2;
    const parts = [...svg.querySelectorAll('[data-mark="part"]')].map((part) => {
      let inside = 0;
      for (let step = 0; step < 1000; step++) {
        const angle = (step / 1000) * Math.PI * 2;
        const [x, y] = [Math.sin(angle) * reach, -Math.cos(angle) * reach];
        if (part.isPointInFill(new DOMPoint(middle + x, middle + y))) inside++;
      }
      return inside / 10;
    });
    return {
      center: (((start + (dash / round) * 50) % 100) + 100) % 100,
      long: (dash / round) * 100,
      parts,
    };
  });
/** Lets what has changed reach the script, and holds it at a moment on its way. */
const stopAt = (page, time) =>
  page.evaluate(async (at) => {
    await new Promise((next) => setTimeout(next));
    for (const one of document.getAnimations()) {
      one.pause();
      one.currentTime = Math.min(at, one.effect.getComputedTiming().endTime - 0.01);
    }
    for (let frame = 0; frame < 2; frame++)
      await new Promise((next) => requestAnimationFrame(next));
  }, time);
/** How many frames somebody asks for in a tenth of a second. */
const frames = (page) =>
  page.evaluate(async () => {
    const { requestAnimationFrame } = window;
    let asked = 0;
    window.requestAnimationFrame = (run) => (asked++, requestAnimationFrame(run));
    await new Promise((next) => setTimeout(next, 100));
    window.requestAnimationFrame = requestAnimationFrame;
    return asked;
  });
const goOn = (page) =>
  page.evaluate(() => {
    for (const one of document.getAnimations()) if (one.playState === 'paused') one.play();
  });
const atRest = (page, expect) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
/** Writes down what the library moves in the ring: a run without frames is one of its numbers. */
const record = (page) =>
  page.addInitScript(() => {
    window.runs = 0;
    window.rolls = 0;
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) if (node.dataset?.part === 'roll') window.rolls++;
    }).observe(document, { childList: true, subtree: true });
    const { animate } = Element.prototype;
    Element.prototype.animate = function (frames, options) {
      if (this.dataset?.part === 'middle') window.runs++;
      return animate.call(this, frames, options);
    };
  });
const runs = (page) => page.evaluate(() => window.runs);

/** The pointer on a part, by how far around the ring it is. */
async function point(page, share) {
  const { x, y, width } = await page.locator('[data-part="plot"]').boundingBox();
  const [angle, reach] = [share * Math.PI * 2, width / 2 - 5];
  await page.mouse.move(
    x + width / 2 + reach * Math.sin(angle),
    y + width / 2 - reach * Math.cos(angle),
  );
}
const near = (expect, value, goal, slack = 1.5) =>
  expect(Math.abs(value - goal), `${value} is about ${goal}`).toBeLessThan(slack);

const checks = {
  'the line goes the short way, and around everything at rest': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const middle = page.locator('[data-part="middle"]');
    const line = page.locator('[data-mark="outline"]');
    expect((await drawn(page)).long).toBeGreaterThan(99.9);
    expect(await runs(page), 'the first drawing is there at once').toBe(0);
    await expect(line).not.toHaveAttribute('data-series');

    // It opens on the far side, so both of its ends run to the part.
    await point(page, 0.2);
    await stopAt(page, 60);
    const opened = await drawn(page);
    near(expect, opened.center, 20);
    expect(opened.long).toBeLessThan(99);
    expect(opened.long).toBeGreaterThan(41);
    await goOn(page);
    await expect(middle).toHaveText('40Rent');
    await atRest(page, expect);
    expect(await frames(page), 'at rest nothing is drawn again').toBe(0);
    const first = await drawn(page);
    near(expect, first.center, 20);
    near(expect, first.long, 40);
    await expect(line).toHaveAttribute('data-series', '0');

    // From the first part to the last one it goes over the top, and gets longer on its way.
    await point(page, 0.95);
    await stopAt(page, 60);
    const across = await drawn(page);
    expect(across.center > 95 || across.center < 20, `${across.center} is over the top`).toBe(true);
    expect(across.long).toBeGreaterThan(10);
    await goOn(page);
    await expect(middle).toHaveText('10Books');
    await atRest(page, expect);
    near(expect, (await drawn(page)).center, 95);

    // Half way to another part it turns round from where it is.
    await point(page, 0.6);
    await stopAt(page, 90);
    const before = await drawn(page);
    await point(page, 0.95);
    await stopAt(page, 0);
    const after = await drawn(page);
    near(expect, after.center, before.center);
    near(expect, after.long, before.long);
    await goOn(page);
    await page.mouse.move(1, 1);
    await expect(middle).toHaveText('100spent');
    await atRest(page, expect);
    expect((await drawn(page)).long).toBeGreaterThan(99.9);
    await expect(line).not.toHaveAttribute('data-series');

    // The digits come in a file of their own, and from then on they roll.
    let at = 0;
    await expect
      .poll(async () => {
        await point(page, (at = at === 0.2 ? 0.6 : 0.2));
        return page.evaluate(() => window.rolls);
      })
      .toBeGreaterThan(1);
  },

  'borders move to new amounts, and back from where they are': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const start = (await drawn(page)).parts;
    await amounts(page, 10, 30, 20, 40);
    await stopAt(page, 90);
    const half = (await drawn(page)).parts;
    expect(half[0]).toBeLessThan(start[0] - 2);
    expect(half[0]).toBeGreaterThan(12);
    await expect(page.locator('[data-part="middle"]')).toHaveText('100spent');
    await amounts(page, 40, 30, 20, 10);
    await stopAt(page, 0);
    (await drawn(page)).parts.forEach((size, at) => near(expect, size, half[at]));
    await goOn(page);
    await atRest(page, expect);
    expect((await drawn(page)).parts).toEqual(start);

    // One without an amount closes before it goes, and one that comes back opens.
    await amounts(page, 40, 0, 20, 10);
    await stopAt(page, 60);
    const closing = (await drawn(page)).parts;
    expect(closing).toHaveLength(4);
    await expect(page.locator('[data-part="legend"] > li')).toHaveCount(3);
    await goOn(page);
    await expect(page.locator('[data-mark="part"]')).toHaveCount(3);
    await amounts(page, 40, 30, 20, 10);
    await stopAt(page, 60);
    expect((await drawn(page)).parts[1]).toBeLessThan(25);
    await goOn(page);
    await atRest(page, expect);
    expect((await drawn(page)).parts).toEqual(start);

    // A single part is the whole ring, without a gap.
    await amounts(page, 0, 30, 0, 0);
    await expect(page.locator('[data-mark="part"]')).toHaveCount(1);
    await atRest(page, expect);
    expect((await drawn(page)).parts).toEqual([100]);
    // Entirely other parts have no way to go, and neither has a chart without any.
    const before = await runs(page);
    await amounts(page, 0, 0, 0, 0);
    await expect(page.locator('[data-part="empty"]')).toBeVisible();
    await amounts(page, 40, 30, 20, 10);
    await expect(page.locator('[data-mark="part"]')).toHaveCount(4);
    expect(await runs(page)).toBe(before);
  },

  'a part that closes keeps its stripes, and the others keep theirs': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart([10, 10, 10, 10, 20, 30, 10]));
    await amounts(page, 10, 10, 10, 10, 0, 30, 10);
    await stopAt(page, 30);
    const own = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('g[data-round="1"]'),
        (group) =>
          // The first one with the name is the one that the browser takes.
          document.querySelector(group.querySelector('path').style.fill.match(/#[^"')]+/)[0])
            .parentElement === group,
      ),
    );
    expect(own).toEqual([true, true, true]);
    await goOn(page);
  },

  'parts in another order are there at once': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const before = await runs(page);
    await page.evaluate(() => {
      const body = document.querySelector('tbody');
      body.prepend(...[...body.rows].slice(2));
    });
    await expect(page.locator('[data-part="legend"] > li').first()).toContainText('Travel');
    const { parts } = await drawn(page);
    [20, 10, 40, 30].forEach((goal, at) => near(expect, parts[at], goal, 3));
    expect(await runs(page)).toBe(before);
  },

  'the row that is read stays the same one': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await plain(page, chart());
    const plot = page.locator('[data-part="plot"]');
    const words = page.locator('[data-part="figure-label"]');
    await page.keyboard.press('Tab');
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await expect(plot).toHaveAttribute('aria-valuetext', 'Travel, 20, 20%');
    await amounts(page, 0, 30, 20, 10);
    await expect(plot).toHaveAttribute('aria-valuetext', 'Travel, 20, 33%');
    await expect(words).toHaveText('Travel');
    await page.evaluate(() => {
      const row = document.querySelector('tbody tr').cloneNode(true);
      row.cells[0].textContent = 'Pets';
      row.cells[1].textContent = '15';
      document.querySelector('tbody').prepend(row);
    });
    await expect(plot).toHaveAttribute('aria-valuetext', 'Travel, 20, 27%');
    await expect(words).toHaveText('Travel');
  },

  'a chart that was out of sight has the new amounts, and is read': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const variant of ['donut', 'bar']) {
      await plain(page, chart(undefined, `data-variant="${variant}"`));
      const figure = page.locator('figure');
      const plot = page.locator('[data-part="plot"]');
      const mark = page.locator(`[data-mark="${variant === 'bar' ? 'bar' : 'part'}"]`).first();
      await figure.evaluate((node, variant) => (node.dataset.variant = variant), variant);
      await expect(mark).toBeAttached();
      const seen = () => mark.evaluate((node) => node.getBBox().height);
      const before = await seen();
      const frame = () =>
        page.evaluate(async () => {
          for (let at = 0; at < 3; at++) await new Promise((next) => requestAnimationFrame(next));
        });
      await figure.evaluate((node) => (node.hidden = true));
      await frame();
      await amounts(page, 5, 40, 20, 10);
      await frame();
      await figure.evaluate((node) => (node.hidden = false));
      await expect.poll(seen).toBeLessThan(before - 10);
      await page.evaluate(() => {
        window.said = [];
        document.addEventListener('fui:point-change', ({ detail }) => window.said.push(detail));
      });
      const { x, y, width, height } = await plot.boundingBox();
      await page.mouse.move(x + width - 3, y + height / 2);
      await expect.poll(() => page.evaluate(() => window.said.length)).toBe(1);
      await page.mouse.move(1, 1);
    }
  },

  'a key and less motion have it all there at once': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const middle = page.locator('[data-part="middle"]');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-part="plot"]')).toBeFocused();
    await expect(middle).toHaveText('40Rent');
    await page.keyboard.press('ArrowRight');
    await expect(middle).toHaveText('30Food');
    near(expect, (await drawn(page)).center, 55);
    await expect(page.locator('[data-part="legend"] > li').first()).toHaveCSS(
      'transition-property',
      'none',
    );
    await page.keyboard.press('Escape');
    await expect(middle).toHaveText('100spent');
    expect((await drawn(page)).long).toBeGreaterThan(99.9);
    expect(await runs(page), 'a key').toBe(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await point(page, 0.2);
    await expect(middle).toHaveText('40Rent');
    near(expect, (await drawn(page)).center, 20);
    await amounts(page, 10, 30, 20, 40);
    await expect(middle).toHaveText('30Food');
    near(expect, (await drawn(page)).parts[3], 39);
    expect(await runs(page), 'less motion').toBe(0);
  },

  'the part that is pressed gives way, in the ring and by its name': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const scales = () =>
      page
        .locator('[data-mark="part"]')
        .evaluateAll((all) => all.map((part) => Number(getComputedStyle(part).scale) || 1));
    const still = [1, 1, 1, 1];
    const pressed = [1, expect.closeTo(0.985, 3), 1, 1];
    await point(page, 0.55);
    await page.mouse.down();
    await expect.poll(scales).toEqual(pressed);
    await page.mouse.up();
    await expect.poll(scales).toEqual(still);
    await page.locator('[data-part="legend"] > li').nth(1).hover();
    await page.mouse.down();
    await expect.poll(scales).toEqual(pressed);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(scales, 'less motion').toEqual(still);
    await page.mouse.up();
  },

  'from the ring to a name it does not say the total in between': async ({ page, expect }) => {
    await plain(page, chart());
    await page.evaluate(() => {
      window.said = [];
      document
        .querySelector('figure')
        .addEventListener('fui:point-change', ({ detail }) => window.said.push(detail.index));
    });
    await point(page, 0.2);
    await expect.poll(() => page.evaluate(() => window.said)).toEqual([0]);
    // In one step, because a busy machine is slower than a hand.
    await page.evaluate(() => {
      const to = (type, element) =>
        element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }));
      to('pointerleave', document.querySelector('[data-part="plot"]'));
      to('pointerover', document.querySelectorAll('[data-part="legend"] > li')[2]);
    });
    expect(await page.evaluate(() => window.said)).toEqual([0, 2]);
    await page.mouse.move(1, 1);
    await expect.poll(() => page.evaluate(() => window.said)).toEqual([0, 2, -1]);
    // A finger on a name takes the focus from the ring first, and then it clicks.
    const touched = await page.evaluate(() => {
      window.said = [];
      const plot = document.querySelector('[data-part="plot"]');
      const name = document.querySelectorAll('[data-part="legend"] > li')[2];
      plot.focus();
      name.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      plot.blur();
      name.click();
      return window.said;
    });
    expect(touched.at(-1)).toBe(2);
    expect(touched).not.toContain(-1);
  },

  'a thin ring, and one in ink': async ({ page, expect }) => {
    const rows = ['', '', '', 'data-color="rgb(1, 2, 3)"'];
    await plain(page, chart(undefined, 'data-thickness="thin" data-ink', rows));
    const look = () =>
      page.evaluate(() => {
        const plot = document.querySelector('[data-part="plot"]');
        const line = plot.querySelector('[data-mark="outline"]');
        const style = getComputedStyle(line);
        const fills = Array.from(
          plot.querySelectorAll('[data-mark="part"]'),
          (part) => getComputedStyle(part).fill,
        );
        return {
          room: plot.clientWidth / 2 - line.r.baseVal.value - parseFloat(style.strokeWidth) / 2,
          stroke: style.stroke,
          fills,
          text: getComputedStyle(plot.closest('figure')).color,
          key: getComputedStyle(document.querySelector('[data-part="legend"] > li'), '::before')
            .content,
        };
      });
    const ink = await look();
    expect(ink.room, 'the line is inside the plot').toBeGreaterThanOrEqual(0);
    expect(ink.fills).toEqual([ink.text, ink.text, ink.text, 'rgb(1, 2, 3)']);
    expect(ink.key).toBe('none');
    // The first color of the four is not that of the text.
    const first = page.locator('tbody tr').first();
    await first.evaluate((row) => (row.dataset.color = '1'));
    await expect.poll(async () => (await look()).fills[0]).not.toBe(ink.text);
    await first.evaluate((row) => delete row.dataset.color);
    await expect.poll(async () => (await look()).fills[0]).toBe(ink.text);
    // The line goes around a row that the page marks.
    const mark = (on) =>
      page
        .locator('tbody tr')
        .nth(2)
        .evaluate((row, on) => row.toggleAttribute('data-highlight', on), on);
    await mark(true);
    await expect(page.locator('[data-part="middle"]')).toHaveText('20Travel');
    near(expect, (await drawn(page)).center, 80);
    expect((await look()).stroke, 'in the accent').not.toBe(ink.text);
    await mark(false);
    await expect(page.locator('[data-part="middle"]')).toHaveText('100spent');
    // Either one can change by itself.
    const figure = page.locator('figure');
    await figure.evaluate((node) => node.removeAttribute('data-ink'));
    await expect.poll(async () => new Set((await look()).fills).size).toBe(4);
    await figure.evaluate((node) => node.removeAttribute('data-thickness'));
    await expect.poll(async () => (await look()).room).toBeLessThan(0);
    // A page can leave the line out.
    await figure.evaluate((node) => node.style.setProperty('--fui-chart-ring-line', 'transparent'));
    await expect.poll(async () => (await look()).stroke).toMatch(/ 0\)$/);
    if (!inChromium) return;
    await figure.evaluate((node) => node.removeAttribute('style'));
    await page.emulateMedia({ forcedColors: 'active' });
    // The parts are seen on the black page of somebody who has chosen one.
    await figure.evaluate((node) => (node.dataset.ink = ''));
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    await expect.poll(async () => (await look()).fills[0]).toBe('rgb(255, 255, 255)');
    await page.emulateMedia({ forcedColors: 'none', colorScheme: 'light' });
  },

  'it leaves nothing behind when it goes half way': async ({ page, expect }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await plain(page, chart());
    const figure = page.locator('figure');
    await point(page, 0.2);
    await amounts(page, 10, 30, 20, 40);
    await stopAt(page, 60);
    await figure.evaluate((node) => (node.dataset.variant = 'bars'));
    await expect(page.locator('[data-mark="outline"]')).toHaveCount(0);
    await atRest(page, expect);
    await figure.evaluate((node) => (node.dataset.variant = 'donut'));
    await expect(page.locator('[data-mark="part"]')).toHaveCount(4);
    await amounts(page, 40, 0, 20, 10);
    await stopAt(page, 60);
    await expect(page.locator('[data-mark="part"]')).toHaveCount(4);
    await figure.evaluate(async (node) => {
      window.kept = node;
      node.remove();
      await new Promise((next) => setTimeout(next, 100));
    });
    expect(await frames(page)).toBe(0);
    const kept = () => window.kept.querySelectorAll('[data-mark="part"]').length;
    expect(await page.evaluate(kept), 'it is where it was going').toBe(3);
    await atRest(page, expect);
  },
};

const inReact = {
  'new amounts move the ring, and its look can change': async (tools) => {
    const { page, expect } = tools;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await mount(
      tools,
      `const [[rent, look], set] = useState([40, { thickness: 'thin', ink: true }]);
       window.set = (...next) => change(() => set(next));
       return <Chart title="May" variant="donut" totalLabel="spent" {...look} data={[
         { label: 'Rent', value: rent }, { label: 'Food', value: 30, note: 'every Friday' },
         { label: 'Travel', value: 30 }]} />;`,
    );
    const root = page.locator('[data-fui="chart"]');
    await expect(page.locator('[data-mark="part"]')).toHaveCount(3);
    await expect(root).toHaveAttribute('data-thickness', 'thin');
    await expect(root).toHaveAttribute('data-ink', '');
    const start = (await drawn(page)).parts;
    await page.evaluate(() => window.set(100, { thickness: 'thin', ink: true }));
    await stopAt(page, 90);
    const half = (await drawn(page)).parts;
    expect(half[0]).toBeGreaterThan(start[0] + 2);
    expect(half[0]).toBeLessThan(60);
    await goOn(page);
    await expect(page.locator('[data-part="middle"]')).toHaveText('160spent');
    await atRest(page, expect);
    await point(page, 0.7);
    await expect(page.locator('[data-part="figure-label"]')).toHaveText('Food, every Friday');
    await page.evaluate(() => window.set(100, { thickness: 'default', ink: false }));
    await expect(root).not.toHaveAttribute('data-thickness');
    await expect(root).not.toHaveAttribute('data-ink');
  },

  'the server writes both options': async ({ page, expect }) => {
    await runScene(
      page,
      'React',
      `import { renderToString } from 'react-dom/server.browser';
       import { Chart } from 'formafui/react';
       document.body.innerHTML = renderToString(
         <Chart title="May" variant="donut" thickness="thin" ink data={[{ label: 'Rent', value: 40 }]} />);`,
    );
    await expect(page.locator('[data-thickness="thin"][data-ink] td')).toHaveText('40');
  },
};

export const fixture = true;

const all = (mode, cases) =>
  only(mode, async (tools) => {
    await record(tools.page);
    await tools.page.reload();
    for (const [name, run] of Object.entries(cases))
      await run(tools).catch((error) => {
        throw new Error(name + ': ' + error.message);
      });
  });
export default {
  chart: Object.assign(
    (tools) => (tools.mode === 'HTML' ? all('HTML', checks) : all('React', inReact))(tools),
    { modes: ['HTML', 'React'] },
  ),
};
