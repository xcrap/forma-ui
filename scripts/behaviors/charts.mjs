import { build } from 'esbuild';

/**
 * The same scene in both formats: markup in the frame of the first example, or a component of its
 * own on the page. In React `change` runs a function and waits until its result is on the page.
 */
async function put({ page, mode, example }, html, react) {
  if (mode === 'HTML') {
    const root = example();
    await root.evaluate((element, html) => (element.innerHTML = html), html);
    return root;
  }
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { StrictMode, useState } from 'react';
        import { flushSync } from 'react-dom';
        import { createRoot } from 'react-dom/client';
        import { Carousel, Chart } from '@forma-ui/react';
        const change = (run) => flushSync(run);
        function Scene() { ${react} }
        const host = document.createElement('div');
        host.id = 'scene';
        document.body.replaceChildren(host);
        createRoot(host).render(<StrictMode><Scene /></StrictMode>);`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  return page.locator('#scene');
}

const six = [1, 2, 3, 4, 5, 6];
const carousel = (label, kind) => `
  <section data-fui="carousel" data-per-view="3" style="--fui-carousel-per-view: 3" aria-label="${label}">
    <div data-part="controls"><button data-step="previous">Back</button>
      <span data-part="position"></span><button data-step="next">On</button></div>
    <div data-part="track">${six.map((slide) => `<div>${slide}</div>`).join('')}</div>
    <div data-part="markers" ${kind}>${six
      .map((slide, at) => `<button type="button" data-slide-to="${at}">${slide}</button>`)
      .join('')}</div>
  </section>`;

const table = (heads, rows) => `
  <details><summary>View data</summary><table data-fui="table">
    <thead><tr>${heads.map((head) => `<th scope="col">${head}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map(
        ([name, ...values]) =>
          `<tr><th scope="row">${name}</th>${values.map((value) => `<td>${value}</td>`).join('')}</tr>`,
      )
      .join('')}</tbody></table></details>`;

/** The place on a ring that is so far around it, from the top and clockwise. */
async function around(plot, share) {
  const { x, y, width } = await plot.boundingBox();
  const angle = share * Math.PI * 2;
  const reach = width / 2 - 5;
  return [x + width / 2 + reach * Math.sin(angle), y + width / 2 - reach * Math.cos(angle)];
}

export default {
  /** A marker that no position belongs to would never be the current one. */
  carousel: async (tools) => {
    const { mode, expect } = tools;
    const scene = await put(
      tools,
      carousel('Numbers', '') + carousel('Pictures', 'data-kind="thumbnails"'),
      `const [count, setCount] = useState(3);
       window.show = (next) => change(() => setCount(next));
       const slides = [1, 2, 3, 4, 5, 6].map((id) => ({ id, content: id, thumbnail: <b>{id}</b> }));
       return ['Numbers', 'Pictures'].map((label) => (
         <Carousel key={label} label={label} perView={count} slides={slides}
           indicators={label === 'Pictures' ? 'thumbnails' : true} />
       ));`,
    );
    const root = scene.locator('[aria-label="Numbers"]');
    const markers = root.locator('[data-slide-to]:visible');
    await expect(markers, 'one for each stop').toHaveCount(4);
    for (const at of [3, 1, 0, 2]) {
      await markers.nth(at).click();
      await expect(markers.nth(at)).toHaveAttribute('aria-current', 'true');
      await expect(root.locator('[aria-current="true"]')).toHaveCount(1);
    }
    // A narrow one shows them one by one, and then every slide has a stop.
    const wide = (width) =>
      root.evaluate((element, width) => (element.style.inlineSize = width), width);
    await wide('14rem');
    await expect(markers).toHaveCount(6);
    await wide('');
    await expect(markers).toHaveCount(4);
    if (mode === 'HTML')
      await root.evaluate((element) => {
        element.style.setProperty('--fui-carousel-per-view', 2);
        element.dataset.perView = 2;
      });
    else await tools.page.evaluate(() => window.show(2));
    await expect(markers, 'and with fewer at once').toHaveCount(5);
    if (mode === 'React') await tools.page.evaluate(() => window.show(3));

    const pictures = scene.locator('[aria-label="Pictures"] [data-slide-to]');
    await expect(pictures.filter({ visible: true })).toHaveCount(6);
    await pictures.last().click();
    await expect(pictures.last(), 'its slide is in view').toHaveAttribute('aria-current', 'true');
    const current = () =>
      pictures.evaluateAll((all) => all.map((one) => one.getAttribute('aria-current')).join());
    await expect.poll(current).toBe('false,false,false,true,true,true');
  },

  chart: async (tools) => {
    const { page, mode, expect, assert } = tools;
    const warnings = [];
    page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));

    // A donut: parts of a whole, from the rows that have an amount.
    const scene = await put(
      tools,
      `<figure data-fui="chart" data-variant="donut" data-focusable>
        <figcaption>Copies</figcaption><div data-part="plot" aria-hidden="true"></div>
        <ul role="list" data-part="legend"></ul>
        ${table(
          ['Sold through', 'Copies'],
          [
            ['Subscribers', 5400],
            ['Returned', -320],
            ['<button type="button">Kiosks</button>', 3100],
            ['Fairs', 0],
            ['Schools', ''],
            ['Bookshops', 1500],
          ],
        )}</figure>`,
      `const [first, setFirst] = useState(5400);
       window.show = (next) => change(() => setFirst(next));
       return <Chart title="Copies" variant="donut" focusable data={[
         { label: 'Subscribers', value: first }, { label: 'Returned', value: -320 },
         { label: 'Kiosks', value: 3100 }, { label: 'Fairs', value: 0 },
         { label: 'Schools', value: null }, { label: 'Bookshops', value: 1500 },
       ]} onPointSelect={(point) => (window.pressed = point.label)} />;`,
    );
    const root = scene.locator('[data-fui="chart"]');
    const plot = root.locator('[data-part="plot"]');
    const middle = root.locator('[data-part="middle"]');
    const entries = root.locator('[data-part="legend"] > li');
    const parts = root.locator('[data-mark="part"]');
    const total = async (figure = '10,000') => {
      await expect(middle.locator('[data-part="figure"]')).toHaveText(figure);
      await expect(middle.locator('[data-part="figure-label"]')).toHaveText('Total');
    };
    await total();
    await expect(parts).toHaveCount(3);
    await expect(entries).toHaveText([
      'Subscribers5,40054%',
      'Kiosks3,10031%',
      'Bookshops1,50015%',
    ]);
    await expect(root.locator('[data-part="legend"]')).toHaveAccessibleName('Total, 10,000');
    await root.evaluate((element) => {
      element.said = [];
      element.addEventListener('fui:point-change', ({ detail }) => element.said.push(detail));
      element.addEventListener('click', ({ target }) => {
        if (target.matches('tbody button')) element.pressed = target.textContent;
      });
    });
    const last = () => root.evaluate((element) => element.said.at(-1));

    // It begins at the top and goes clockwise, also where people read from right to left.
    const owner = (share) =>
      parts.evaluateAll((all, share) => {
        const size = all[0].ownerSVGElement.viewBox.baseVal.width;
        const angle = share * Math.PI * 2;
        const [x, y] = [Math.sin(angle), -Math.cos(angle)];
        const place = new DOMPoint(size / 2 + x * (size / 2 - 5), size / 2 + y * (size / 2 - 5));
        return all.findIndex((part) => part.isPointInFill(place));
      }, share);
    const order = async () => [
      await owner(0.03),
      await owner(0.5),
      await owner(0.6),
      await owner(0.95),
    ];
    assert.deepEqual(await order(), [0, 0, 1, 2]);
    await root.evaluate((element) => (element.dir = 'rtl'));
    assert.deepEqual(await order(), [0, 0, 1, 2], 'the same from right to left');
    await root.evaluate((element) => element.removeAttribute('dir'));

    // A part that is read stands in the middle, and the others step back.
    await plot.scrollIntoViewIfNeeded();
    await page.mouse.move(...(await around(plot, 0.7)));
    await expect(middle).toHaveText('3,100Kiosks');
    await expect(entries.nth(1)).toHaveAttribute('data-active', '');
    await expect(parts.nth(0)).toHaveCSS('opacity', '0.4');
    await expect(parts.nth(1)).toHaveCSS('opacity', '1');
    const { index, label, values } = await last();
    assert.deepEqual([index, label, values[0].value], [2, 'Kiosks', 3100], 'its row in the table');
    await page.mouse.move(...(await around(plot, 0.95)));
    await expect(middle).toHaveText('1,500Bookshops');
    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await total();
    assert.equal((await last()).index, -1);
    await entries.nth(0).hover();
    await expect(middle).toHaveText('5,400Subscribers');
    await expect(parts.nth(2)).toHaveCSS('opacity', '0.4');
    await page.mouse.move(1, 1);
    await total();

    // The keys go from part to part.
    await expect(plot).toHaveAttribute('aria-valuemax', '3');
    await plot.focus();
    await page.keyboard.press('ArrowRight');
    await expect(middle).toHaveText('3,100Kiosks');
    await expect(plot).toHaveAttribute('aria-valuetext', 'Kiosks, 3,100, 31%');
    await page.keyboard.press('End');
    await expect(middle).toHaveText('1,500Bookshops');
    await page.keyboard.press('Escape');
    await total();

    // A name that is a button works in the legend and in the ring. A finger reads first.
    const pressed = () =>
      root.evaluate((element) => {
        const name = element.pressed;
        element.pressed = undefined;
        return name;
      });
    await entries.nth(1).click();
    assert.equal(await pressed(), 'Kiosks');
    await page.mouse.click(...(await around(plot, 0.7)));
    assert.equal(await pressed(), 'Kiosks');
    await page.mouse.move(1, 1);
    const tap = (entry) =>
      entry.evaluate((element) => {
        const touch = { bubbles: true, composed: true, pointerType: 'touch' };
        element.dispatchEvent(new PointerEvent('pointerdown', touch));
        element.dispatchEvent(new PointerEvent('pointerup', touch));
        element.click();
      });
    await tap(entries.nth(1));
    await expect(middle).toHaveText('3,100Kiosks');
    assert.equal(await pressed(), undefined);
    await tap(entries.nth(1));
    assert.equal(await pressed(), 'Kiosks');
    await tap(entries.nth(0));
    await expect(middle).toHaveText('5,400Subscribers');
    // One that leads nowhere is let go when it is pressed again. In React every row is a button here.
    if (mode === 'HTML') await tap(entries.nth(0));
    else await tap(page.locator('body'));
    await total();

    // New numbers while a part is read.
    await entries.nth(0).hover();
    if (mode === 'HTML')
      await root
        .locator('td')
        .first()
        .evaluate((cell) => (cell.textContent = '400'));
    else await page.evaluate(() => window.show(400));
    await expect(middle).toHaveText('400Subscribers');
    await expect(entries.nth(0)).toContainText('8%');
    await page.mouse.move(1, 1);
    await total('5,000');

    // The page shows the values itself, so the middle keeps the total.
    await root.evaluate((element) => (element.dataset.readout = 'none'));
    await entries.nth(0).hover();
    await expect(entries.nth(0)).toHaveAttribute('data-active', '');
    await total('5,000');
    await page.mouse.move(1, 1);
    assert.deepEqual(
      warnings.filter((text) => /below zero/.test(text)).length,
      1,
      'one warning for the row below zero',
    );

    // One part is the whole ring, and without any there are words in it.
    const keep = (names) =>
      root.evaluate((element, names) => {
        for (const row of element.querySelectorAll('tbody tr')) {
          const cell = row.cells[1];
          cell.removeAttribute('data-value');
          cell.textContent = names.includes(row.cells[0].textContent) ? '7' : '0';
        }
      }, names);
    await keep(['Fairs']);
    await expect(parts).toHaveCount(1);
    assert.deepEqual(await order(), [0, 0, 0, 0]);
    assert.equal(await owner(0), 0, 'without a gap');
    await expect(entries).toHaveText(['Fairs7100%']);
    await keep([]);
    await expect(plot.locator('[data-part="empty"]')).toHaveText('No data yet');
    await expect(root.locator('[data-part="legend"]')).toBeHidden();
    await expect(root.locator('details')).toBeHidden();

    // Words of the page that say the point which is read.
    const follow = await put(
      tools,
      `<p id="now"><i>Up</i> <span data-chart-value="">12</span>, digital
         <span data-chart-value="Digital">5</span> and <span data-chart-value="2">5</span> in
         <b data-chart-label="">  May <small>so far</small></b></p>
       <figure data-fui="chart" data-variant="line" data-readout="none" data-readout-target="now">
        <figcaption>Copies <small data-chart-label="">All spring</small></figcaption>
        <div data-part="plot" aria-hidden="true"></div>
        ${table(
          ['Month', 'Print', 'Digital'],
          [
            ['March', 8, 2],
            ['April', 9, ''],
            ['May', 12, 5],
          ],
        )}</figure>`,
      `const [print, setPrint] = useState(12);
       window.show = (next) => change(() => setPrint(next));
       return <>
         <p id="now"><i>Up</i> <span data-chart-value>{print}</span>, digital
           {' '}<span data-chart-value="Digital">5</span> and <span data-chart-value="2">5</span> in
           {' '}<b data-chart-label="">{'  '}May <small>so far</small></b></p>
         <Chart title={<>Copies <small data-chart-label="">All spring</small></>} variant="line"
           readout="none" readoutTarget="now" series={['Print', 'Digital']} data={[
             { label: 'March', values: [8, 2] }, { label: 'April', values: [9, null] },
             { label: 'May', values: [12, 5] },
           ]} />
       </>;`,
    );
    const words = follow.locator('#now');
    const caption = follow.locator('figcaption');
    const drawn = follow.locator('[data-part="plot"]');
    await expect(drawn.locator('[data-mark="line"]').first()).toBeAttached();
    const own = await words.innerHTML();
    const { x, y, width } = await drawn.boundingBox();
    const read = (share) => page.mouse.move(x + 24 + share * (width - 90), y + 40);
    await read(0);
    await expect(words).toHaveText('Up 8, digital 2 and 2 in March so far');
    await expect(caption).toHaveText('Copies March');
    await read(0.5);
    await expect(words, 'a gap has no number').toHaveText('Up 9, digital – and – in April so far');
    await page.mouse.move(1, 1);
    await expect(caption).toHaveText('Copies All spring');
    assert.equal(await words.innerHTML(), own, 'the page has its own words again');

    // What the page writes in the meantime is what comes back, and it can go on writing.
    await read(0);
    await expect(words).toContainText('Up 8');
    const write = (number) =>
      mode === 'React'
        ? page.evaluate((number) => window.show(number), number)
        : words
            .locator('span')
            .first()
            .evaluate((element, number) => (element.textContent = number), number);
    await write(14);
    await read(0.5);
    await expect(words).toContainText('Up 9');
    await page.mouse.move(1, 1);
    await expect(words).toContainText('Up 14');
    await write(11);
    await expect(words).toContainText('Up 11');
    const wide = () =>
      words
        .locator('span')
        .first()
        .evaluate((element) => element.getBoundingClientRect().width);
    await page.evaluate(() => document.fonts.ready);
    const narrow = await wide();
    await write(88);
    await expect(words).toContainText('Up 88');
    assert.equal(await wide(), narrow, 'every digit has one width, so nothing beside it jumps');
  },
};
