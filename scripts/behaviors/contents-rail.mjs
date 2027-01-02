import { openDocument, runScene } from '../behavior-fixture.mjs';
import { inChromium } from '../engine.mjs';
import { restless } from '../restless.mjs';
import { silent } from './standards.mjs';

/*
  The contents of a long text, as lines beside it. The page scrolls as always, so most of this asks
  where the page is, what the browser knows about it, and which line that is.
*/

const sea = [
  ['tides', 1, 'How to read a tide table'],
  ['sea', 2, 'Why the sea moves'],
  ['springs', 3, 'Springs and neaps'],
  ['numbers', 2, 'The four numbers'],
  ['zero', 3, 'Where zero is'],
  ['between', 2, 'Between high and low'],
  ['walk', 2, 'Planning a walk'],
  ['unsure', 2, 'When you are unsure'],
];
const many = Array.from({ length: 60 }, (_, i) => ['part-' + i, i % 4 ? 3 : 2, 'Part ' + (i + 1)]);

const nest = (heads) => {
  const items = [];
  for (const [id, level, label] of heads)
    (level > 2 ? items.at(-1).items : items).push({ href: '#' + id, label, items: [] });
  return items;
};
const links = (items) =>
  `<ol>${items
    .map(
      ({ href, label, items }) =>
        `<li><a href="${href}">${label}</a>${items.length ? links(items) : ''}</li>`,
    )
    .join('')}</ol>`;
const text = (heads) =>
  heads
    .map(([id, level, words]) => {
      const name = id ? ` id="${id}"` : '';
      return `<h${level}${name}>${words}</h${level}><p>Text. <a href="/?${id}">More</a></p>`;
    })
    .join('');

const style = `body { margin: 0 } article { margin-inline: auto; max-inline-size: 400px }
  h1, h2, h3 { margin: 0; scroll-margin-top: 20px; font-size: 20px; line-height: 30px }
  p { margin: 0; block-size: 370px } #box { block-size: 500px; overflow: auto; position: relative }
  #before { block-size: 300px } footer { block-size: 300px }`;

/** `attributes` are those of the nav, as in HTML. `made` leaves the list to the script. */
async function open(tools, options = {}) {
  const { page, mode, origin, expect } = tools;
  const {
    heads = sea,
    made,
    box,
    attributes = {},
    root = '',
    css = '',
    motion = 'reduce',
  } = options;
  await page.emulateMedia({ reducedMotion: motion, ...options.media });
  const own = {
    'aria-label': 'In this article',
    ...(made && { 'data-article': 'text' }),
    ...attributes,
  };
  const html = `<nav data-fui="contents-rail" ${Object.entries(own)
    .map(([name, value]) => `${name}="${value}"`)
    .join(' ')}>${made ? '' : links(nest(heads))}</nav><article id="text">${text(heads)}</article>`;
  const inBox = (content) =>
    box ? `<div id="before"></div><div id="box" tabindex="0">${content}</div>` : content;
  await openDocument(
    page,
    `<!doctype html><html lang="en" data-fui="page" ${root}><title>Scene</title><meta name="viewport" content="width=device-width">
      <link rel="icon" href="data:,"><link rel="stylesheet" href="/forma/styles/index.css"><style>${style}${css}</style>
      <main>${mode === 'HTML' ? inBox(html) : ''}</main><footer>The end</footer>`,
    { origin: page.url() === 'about:blank' ? origin : undefined },
  );
  if (options.before) await page.evaluate(options.before);
  const props = Object.entries(own)
    .map(([name, value]) => `${name.replace(/^data-/, '')}="${value}"`)
    .join(' ');
  await runScene(
    page,
    mode,
    mode === 'HTML'
      ? `import { enhance } from 'formafui'; window.stop = enhance();`
      : `import { StrictMode, useState } from 'react';
         import { createRoot } from 'react-dom/client';
         import { ContentsRail } from 'formafui/react';
         const nest = ${nest};
         function Scene() {
           const [heads, setHeads] = useState(${JSON.stringify(heads)});
           window.setHeads = setHeads;
           const text = heads.map(([id, level, words], i) => {
             const Head = 'h' + level;
             return [<Head key={'h' + (id || i)} id={id || undefined}>{words}</Head>,
               <p key={'p' + (id || i)}>Text. <a href={'/?' + id}>More</a></p>];
           });
           const all = <><ContentsRail ${props} ${made ? '' : 'items={nest(heads)}'} /><article id="text">{text}</article></>;
           return ${box ? '<><div id="before" /><div id="box" tabIndex={0}>{all}</div></>' : 'all'};
         }
         const root = createRoot(document.querySelector('main'));
         window.stop = () => root.unmount();
         root.render(<StrictMode><Scene /></StrictMode>);`,
  );
  const nav = page.locator('[data-fui="contents-rail"]');
  await expect(nav).toHaveAttribute('data-ready', '');
  await page.evaluate(() => {
    window.nav = document.querySelector('[data-fui="contents-rail"]');
    window.list = nav.querySelector('ol');
    window.scroller = document.querySelector('#box') ?? document.scrollingElement;
    /** At which line the light is, with parts of lines. */
    window.lit = () =>
      Array.from(nav.querySelectorAll('a')).reduce(
        (sum, node, i) => sum + i * Number(getComputedStyle(node).getPropertyValue('--_on')),
        0,
      );
    /** What moves with time. The scroll moves the rest. */
    window.moves = () =>
      nav
        .getAnimations({ subtree: true })
        .filter(({ timeline }) => timeline === document.timeline)
        .map(({ transitionProperty, id }) => transitionProperty ?? id);
    window.topOf = (id) =>
      Math.round(
        document.getElementById(id).getBoundingClientRect().top -
          (scroller.id ? scroller.getBoundingClientRect().top : 0),
      );
  });
  return { nav, current: nav.locator('[aria-current]') };
}
const scrollTo = (page, top) =>
  page.evaluate(async (top) => {
    scroller.scrollTo({ top, behavior: 'instant' });
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  }, top);
/** The middle of a line, as the folded ones stand. */
const lineAt = (page, index) =>
  page.evaluate((index) => {
    const { left, right, top, height } = nav.querySelectorAll('a')[index].getBoundingClientRect();
    const isRight = getComputedStyle(nav).getPropertyValue('--_way').trim() === '1';
    return [isRight ? right - 14 : left + 14, top + height / 2];
  }, index);
const press = async (page, x, y) => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
};

/** The scroll moves the lines, and hands over from one heading to the next. */
async function checkScroll(tools, scene) {
  const { page, expect } = tools;
  const { current } = await open(tools, scene);
  const at = () => page.evaluate(() => lit());
  await expect(current).toHaveText('How to read a tide table');
  await expect(current).toHaveAttribute('aria-current', 'location');
  expect(await at()).toBe(0);
  // A heading is read 96 pixels below the upper edge. Each part is 400 high.
  await scrollTo(page, 304);
  await expect(current).toHaveText('Why the sea moves');
  await expect.poll(at).toBeCloseTo(1);
  await scrollTo(page, 704 - 36);
  await expect(current, 'still this one').toHaveText('Why the sea moves');
  await expect.poll(at, 'but half of the way is done').toBeCloseTo(1.5, 1);
  await scrollTo(page, 704);
  await expect.poll(at).toBeCloseTo(2);
  // The last ones cannot get up there. They still have their turn.
  const seen = [];
  const end = await page.evaluate(() => scroller.scrollHeight - scroller.clientHeight);
  for (let top = 1504; top < end + 20; top += 20) {
    await scrollTo(page, top);
    const words = await current.textContent();
    if (seen.at(-1) !== words) seen.push(words);
  }
  expect(seen).toEqual(sea.slice(4).map(([, , words]) => words));
  await expect.poll(at).toBeCloseTo(7);
  expect(await page.evaluate(restless)).toEqual([]);
}

/** A press goes where the browser says, and the page knows about it. */
async function checkWay(tools) {
  const { page, expect } = tools;
  const place = () => page.evaluate(() => Math.round(scroller.scrollTop));
  for (const box of [false, true]) {
    const { nav, current } = await open(tools, { box, motion: 'no-preference' });
    const outer = await page.evaluate(() => (scrollTo(0, 40), scrollY));
    await scrollTo(page, 100);
    await page.mouse.move(...(await lineAt(page, 3)));
    await expect(nav).toHaveAttribute('data-open', '');
    await expect.poll(() => page.evaluate(() => moves())).toEqual([]);
    await press(page, ...(await lineAt(page, 3)));
    expect(await place(), 'it is on its way').toBeLessThan(1180);
    await expect(current, 'the goal is named at once').toHaveText('The four numbers');
    await expect.poll(place, 'with its scroll-margin').toBe(1180);
    await expect(nav, 'it stays open under the pointer').toHaveAttribute('data-open', '');
    expect(new URL(page.url()).hash).toBe('#numbers');
    expect(await page.evaluate(() => document.querySelector(':target').id)).toBe('numbers');
    if (box) expect(await page.evaluate(() => scrollY), 'the page around it stays').toBe(outer);
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() => document.activeElement.getAttribute('href')),
      'the next Tab starts at the heading',
    ).toBe('/?numbers');

    // Again, for somebody who has scrolled on.
    await scrollTo(page, 1400);
    const entries = await page.evaluate(() => history.length);
    await press(page, ...(await lineAt(page, 3)));
    await expect.poll(place).toBe(1180);
    expect(await page.evaluate(() => history.length), 'the same address').toBe(entries);

    await press(page, ...(await lineAt(page, 2)));
    await expect.poll(place).toBe(780);
    await page.evaluate(() => history.back());
    await expect.poll(place, 'back where it was').toBe(1180);
    expect(new URL(page.url()).hash).toBe('#numbers');
    await page.evaluate(() => history.forward());
    await expect.poll(place).toBe(780);

    // Whoever scrolls on the way takes over.
    await press(page, ...(await lineAt(page, 7)));
    const [stopped, later] = await page.evaluate(async () => {
      scroller.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
      const top = scroller.scrollTop;
      await new Promise((done) => setTimeout(done, 300));
      return [top, scroller.scrollTop];
    });
    expect(later).toBe(stopped);

    // Such a click is for the browser.
    const isMine = await page.evaluate(() => {
      let mine;
      addEventListener(
        'click',
        (event) => (mine = event.defaultPrevented) ?? event.preventDefault(),
      );
      addEventListener('click', (event) => event.preventDefault());
      nav
        .querySelector('a')
        .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
      return mine;
    });
    expect(isMine).toBe(false);
  }

  // Below a header that stays, and on a page that scrolls smoothly by itself.
  const { nav } = await open(tools, {
    css: 'html { scroll-padding-top: 60px; scroll-behavior: smooth }',
  });
  await page.mouse.move(...(await lineAt(page, 1)));
  await nav.getByRole('link', { name: 'Between high and low' }).click();
  expect(await place(), 'there at once, with reduced motion').toBe(1920);
  expect(await page.evaluate(() => topOf('between'))).toBe(80);
}

/** The lines feel a pointer, and open into the list beside the text. */
async function checkHand(tools) {
  const { page, expect } = tools;
  const { nav } = await open(tools, {
    motion: 'no-preference',
    css: 'li a { color: red }',
  });
  const grown = () =>
    page.evaluate(() =>
      Array.from(nav.querySelectorAll('a'), (node) =>
        Number(node.style.getPropertyValue('--_grow')),
      ),
    );
  const [x, y] = await lineAt(page, 3);
  await page.mouse.move(x - 60, y);
  await expect.poll(async () => (await grown())[3], 'from afar').toBeGreaterThan(0.2);
  const near = await grown();
  expect(near[3]).toBeLessThan(1);
  expect(near[2], 'the next ones less').toBeLessThan(near[3]);
  await expect(nav).not.toHaveAttribute('data-open', '');
  await expect(nav.locator('a').first(), 'a page with colored links shows no words').toHaveCSS(
    '-webkit-text-fill-color',
    'rgba(0, 0, 0, 0)',
  );
  await page.mouse.move(x - 300, y);
  await expect.poll(async () => Math.max(...(await grown()))).toBe(0);

  await page.mouse.move(x, y);
  await expect(nav).toHaveAttribute('data-open', '');
  await expect.poll(() => page.evaluate(() => moves())).toEqual([]);
  const boxes = () =>
    page.evaluate(() => {
      const { left, right } = list.getBoundingClientRect();
      const text = document.querySelector('h2').getBoundingClientRect();
      return { left, right, from: text.left, to: text.right, all: innerWidth };
    });
  const opened = await boxes();
  expect(opened.left, 'not over the text').toBeGreaterThan(opened.to);
  expect(opened.right).toBeLessThanOrEqual(opened.all);
  await page.mouse.move(300, 300);
  await expect(nav).not.toHaveAttribute('data-open', '');

  // A mouse that is faster than the list goes to the nearest line.
  await press(page, x, y);
  await expect.poll(() => page.evaluate(() => topOf('numbers'))).toBe(20);

  // Also while the list opens, when its rows still lie on one another.
  await page.mouse.move(300, 300);
  await expect(nav).not.toHaveAttribute('data-open', '');
  await expect.poll(() => page.evaluate(() => moves())).toEqual([]);
  await scrollTo(page, 0);
  await page.evaluate(() => {
    window.held = new Promise((done) => {
      const seen = new MutationObserver(() => {
        seen.disconnect();
        const moving = nav.getAnimations({ subtree: true });
        for (const one of moving) one.pause();
        done(moving);
      });
      seen.observe(nav, { attributeFilter: ['data-open'] });
    });
  });
  await page.mouse.move(x, y);
  const upper = await page.evaluate(
    async ([x, y]) => {
      await held;
      return document.elementFromPoint(x, y).textContent;
    },
    [x, y],
  );
  expect(upper, 'another row is above it').not.toBe('The four numbers');
  await press(page, x, y);
  await expect.poll(() => page.evaluate(() => topOf('numbers'))).toBe(20);
  await page.evaluate(async () => {
    for (const one of await held) one.play();
  });

  // In a column as narrow as the text it stands outside, and opens away from it.
  for (const placement of ['end', 'start']) {
    const { nav } = await open(tools, {
      css: 'main { inline-size: 400px; margin-inline: auto }',
      attributes: { 'data-placement': placement },
    });
    await expect(nav).toHaveAttribute('data-out', '');
    await page.mouse.move(...(await lineAt(page, 2)));
    await expect(nav).toHaveAttribute('data-open', '');
    const { left, right, from, to, all } = await boxes();
    if (placement === 'end') expect(left).toBeGreaterThan(to);
    else expect(right).toBeLessThan(from);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(all);
  }
}

/** The lines are never on the words, nor in the way of who selects them. */
async function checkRoom(tools) {
  const { page, expect } = tools;
  const { nav } = await open(tools, { motion: 'no-preference' });
  // A hand that selects a line goes past its end.
  const [x, y] = await lineAt(page, 3);
  const [left, top] = await page.evaluate(() => {
    const { left, top } = document.querySelector('p').getBoundingClientRect();
    return [left, top];
  });
  await page.mouse.move(left + 5, top + 8);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 6 });
  await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
  await expect(nav, 'it is not in the way').not.toHaveAttribute('data-open', '');
  expect(await page.evaluate(() => String(getSelection()))).toContain('Text.');
  await page.mouse.up();
  await page.mouse.move(x - 4, y);
  await expect(nav, 'and then it is there again').toHaveAttribute('data-open', '');

  // With less room beside the text than the lines need, it is the button of a phone.
  for (const placement of ['end', 'start'])
    for (const [room, mode] of [
      [64, 'lines'],
      [50, 'pill'],
    ]) {
      const { nav } = await open(tools, {
        css: `article { max-inline-size: none; margin-inline: ${room}px }`,
        attributes: { 'data-placement': placement },
      });
      await expect(nav, `${room}px at the ${placement}`).toHaveAttribute('data-mode', mode);
      const at = await page.evaluate(
        () => document.elementFromPoint(innerWidth / 2, innerHeight / 2).localName,
      );
      expect(at).not.toBe('nav');
    }
}

/** What a key does is there at once, and a folded link is never in front of the keys. */
async function checkKeys(tools) {
  const { page, expect } = tools;
  const { nav } = await open(tools, { motion: 'no-preference' });
  await scrollTo(page, 704);
  await expect.poll(() => page.evaluate(() => moves())).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Why the sea moves' })).toBeFocused();
  await expect(nav).toHaveAttribute('data-open', '');
  expect(await page.evaluate(() => moves())).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(nav).not.toHaveAttribute('data-open', '');
  await expect(page.locator('#springs'), 'where one reads').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#springs')).not.toHaveAttribute('tabindex');
  await expect(page.locator('[href="/?springs"]')).toBeFocused();

  await nav.getByRole('link', { name: 'Where zero is' }).focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => [topOf('zero'), moves()])).toEqual([20, []]);
  await expect(nav, 'and out of the way').not.toHaveAttribute('data-open', '');
  await page.keyboard.press('Tab');
  await expect(page.locator('[href="/?zero"]')).toBeFocused();
}

/** The button of a phone says where one is, and grows into the list. */
async function checkPhone(tools) {
  const { page, mode, expect } = tools;
  const window = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 700 });
  const { nav, current } = await open(tools, { heads: [...sea, ...many] });
  const pill = nav.getByRole('button');
  await expect(pill).toHaveAccessibleName('In this article How to read a tide table');
  await expect(pill).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('link').first(), 'closed, no key gets into it').toBeHidden();
  await scrollTo(page, 704);
  await expect(pill).toHaveAccessibleName('In this article Springs and neaps');
  const ring = () =>
    page.evaluate(() => {
      const [, done] = nav.querySelectorAll('circle');
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      const share = (scrollTop / (scrollHeight - clientHeight)) * 100;
      return Math.abs(/[\d.]+/.exec(getComputedStyle(done).strokeDasharray)[0] - share) < 0.5;
    });
  await expect.poll(ring, 'as full as the page is read').toBe(true);

  await pill.click();
  await expect(pill).toHaveAttribute('aria-expanded', 'true');
  await expect(current).toBeInViewport({ ratio: 1 });
  const place = await page.evaluate(() => {
    const { top, bottom, left, right } = list.getBoundingClientRect();
    const pill = nav.querySelector('button').getBoundingClientRect();
    return {
      sits: Math.abs(bottom - pill.top) < 1,
      fits: top > 0 && left >= 12 && right <= innerWidth - 12 && pill.bottom < innerHeight,
      scrolls: list.scrollHeight > list.clientHeight,
      wide: document.documentElement.scrollWidth,
    };
  });
  expect(place).toEqual({ sits: true, fits: true, scrolls: true, wide: 390 });
  const row = nav.getByRole('link', { name: 'The four numbers' });
  await row.click();
  await expect.poll(() => page.evaluate(() => topOf('numbers'))).toBe(20);
  await expect(pill, 'it makes room for the text').toHaveAttribute('aria-expanded', 'false');

  // A press beside it and Escape close it, and the keys stay at the button.
  await pill.click();
  await page.mouse.click(5, 100);
  await expect(pill).toHaveAttribute('aria-expanded', 'false');
  await pill.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link').first(), 'from the button into the list').toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pill).toBeFocused();
  await expect(pill).toHaveAttribute('aria-expanded', 'false');

  // With a wider window it is the other one again.
  await page.setViewportSize(window);
  await expect(nav).toHaveAttribute('data-mode', 'lines');
  await expect(pill).toBeHidden();
  if (mode === 'React' || !inChromium) return;
  // A finger has rows of its size, and opens the lines before it can press one.
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, viewport: { width: 820, height: 900 } });
  try {
    const touch = await context.newPage();
    const { nav } = await open({ ...tools, page: touch });
    await touch.touchscreen.tap(...(await lineAt(touch, 4)));
    await expect(nav).toHaveAttribute('data-open', '');
    expect(await touch.evaluate(() => [scrollY, location.hash])).toEqual([0, '']);
    await touch.emulateMedia({ reducedMotion: 'reduce' });
    await touch.touchscreen.tap(...(await lineAt(touch, 4)));
    await expect.poll(() => touch.evaluate(() => topOf('zero'))).toBe(20);
    await expect(nav).not.toHaveAttribute('data-open', '');
  } finally {
    await context.close();
  }
}

/** More headings than the window has room for. */
async function checkLong(tools) {
  const { page, expect } = tools;
  const { nav, current } = await open(tools, { heads: many });
  const fits = () =>
    page.evaluate(() => {
      const all = Array.from(nav.querySelectorAll('a'), (node) => node.getBoundingClientRect());
      return all[0].top > 0 && all.at(-1).bottom < innerHeight;
    });
  expect(await fits(), 'folded, all lines are in the window').toBe(true);
  const [x, y] = await lineAt(page, 40);
  await page.mouse.move(x, y);
  await expect(nav).toHaveAttribute('data-open', '');
  const under = () =>
    page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [x, y]);
  await expect.poll(under, 'the line under the pointer is its row').toBe('Part 41');
  expect(
    await page.evaluate(() => {
      const { top, bottom } = list.getBoundingClientRect();
      return top > 0 && bottom < innerHeight && list.scrollHeight > list.clientHeight;
    }),
  ).toBe(true);
  await page.mouse.wheel(0, 4000);
  await expect
    .poll(() => page.evaluate(() => list.scrollTop + list.clientHeight))
    .toBe(await page.evaluate(() => list.scrollHeight));
  await nav.getByRole('link', { name: 'Part 58' }).click();
  await expect.poll(() => page.evaluate(() => topOf('part-57'))).toBe(20);
  await page.mouse.move(300, 300);
  await expect(nav).not.toHaveAttribute('data-open', '');
  expect(await fits()).toBe(true);

  // Always open, the list goes along with the page.
  await page.evaluate(() => scroller.scrollTo(0, 0));
  const { nav: column } = await open(tools, {
    heads: many,
    attributes: { 'data-layout': 'list' },
    css: 'main { display: grid; grid-template-columns: 15rem 1fr }',
  });
  await expect(column).toHaveAttribute('data-mode', 'list');
  for (const top of [400 * 30, 400 * 50, 0]) {
    await scrollTo(page, top);
    await expect
      .poll(async () => Number((await current.textContent()).slice(5)))
      .toBe(top / 400 + 1);
    await expect(current).toBeInViewport({ ratio: 1 });
  }
  await page.mouse.move(600, 300);
  await expect(current).toBeVisible();
}

/** The list comes from the headings, and follows them. */
async function checkMade(tools) {
  const { page, mode, expect } = tools;
  const heads = [
    ['', 1, 'Élan & <i>vital</i>'],
    ['', 2, 'Same'],
    ['own', 3, 'Smaller <a href="#own" aria-hidden="true">#</a>'],
    ['', 2, 'Same'],
  ].map(([id, level, words]) => [
    id,
    level,
    mode === 'HTML' ? words : words.replace(/<[^>]+>#?/g, ''),
  ]);
  const { nav, current } = await open(tools, { heads, made: true });
  const rows = () =>
    page.evaluate(() =>
      Array.from(nav.querySelectorAll('a'), (node) => {
        let level = 0;
        for (let list = node; (list = list.parentElement.closest('ol'));) level++;
        return [decodeURIComponent(node.hash), level, node.textContent];
      }),
    );
  const first = [
    ['#élan-vital', 1, 'Élan & vital'],
    ['#same', 1, 'Same'],
    ['#own', 2, 'Smaller'],
    ['#same-2', 1, 'Same'],
  ];
  expect(await rows()).toEqual(first);
  await expect(current).toHaveText('Élan & vital');

  // A heading comes, one gets other words, and one goes. The rows that stay are the same.
  await page.evaluate(() => (window.kept = nav.querySelectorAll('a')[1]));
  await page.evaluate((mode) => {
    if (mode === 'React')
      return setHeads((heads) => [heads[0], ['new', 2, 'New'], ...heads.slice(1)]);
    document.querySelector('h2').insertAdjacentHTML('beforebegin', '<h2 id="new">New</h2>');
  }, mode);
  await expect(nav.getByRole('link', { name: 'New' })).toHaveCount(1);
  expect((await rows()).map(([, , words]) => words)).toContain('New');
  await page.evaluate(() => (document.getElementById('new').textContent = 'Newer'));
  await expect(nav.getByRole('link', { name: 'Newer' })).toHaveCount(1);
  await page.evaluate(() => (document.getElementById('new').hidden = true));
  await expect(nav.getByRole('link', { name: 'Newer' })).toHaveCount(0);

  // Who is in the list stays there while the text grows.
  await nav.getByRole('link', { name: 'Smaller' }).focus();
  await page.evaluate((mode) => {
    if (mode === 'React') return setHeads((heads) => [...heads, ['last', 2, 'Last']]);
    document.querySelector('#text').insertAdjacentHTML('beforeend', '<h2 id="last">Last</h2>');
  }, mode);
  await expect(nav.getByRole('link', { name: 'Last' })).toHaveCount(1);
  await expect(nav.getByRole('link', { name: 'Smaller' })).toBeFocused();
  await page.evaluate(() => document.activeElement.blur());

  // Only some of them.
  await page.evaluate(() => (nav.dataset.headings = 'h3'));
  await expect(nav.getByRole('link')).toHaveCount(1);
  await page.evaluate(() => (nav.dataset.article = 'nothing'));
  await expect(nav, 'without headings there is nothing to see').toBeHidden();

  // An address that leads to a name it gives.
  if (mode === 'HTML') {
    await open(tools, { heads, made: true, before: () => (location.hash = 'same-2') });
    await expect.poll(() => page.evaluate(() => scroller.scrollTop)).toBeGreaterThan(0);
    // Only once: when it is taken out and put back, the page stays where somebody is.
    await scrollTo(page, 0);
    await page.evaluate(() => nav.remove());
    await expect(nav).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => nav.hasAttribute('data-mode'))).toBe(false);
    await page.evaluate(() => document.querySelector('main').prepend(nav));
    await expect(nav).toHaveAttribute('data-ready', '');
    expect(await page.evaluate(() => scroller.scrollTop)).toBe(0);
  }

  // Where nothing can scroll, the title is lit, although a heading stands right below it, and the
  // line of a link lights up all the same.
  const small = await open(tools, {
    heads,
    made: true,
    css: 'p { block-size: auto } #text { padding-block-end: 1px } footer { block-size: auto }',
  });
  expect(await page.evaluate(() => scroller.scrollHeight - scroller.clientHeight)).toBe(0);
  await expect(small.current).toHaveText('Élan & vital');
  for (const name of ['Smaller', 'Élan & vital']) {
    await small.nav.getByRole('link', { name }).focus();
    await page.keyboard.press('Enter');
    await expect(small.current).toHaveText(name);
  }

  // Nothing stays of it.
  await page.evaluate(() => stop());
  if (mode === 'HTML')
    expect(
      await page.evaluate(() => [
        nav.outerHTML,
        document.querySelectorAll('h1[id], h2[id]').length,
      ]),
    ).toEqual([
      '<nav data-fui="contents-rail" aria-label="In this article" data-article="text"></nav>',
      0,
    ]);
}

/** Without a script it is a list of links, and with one it takes the same place. */
async function checkPlain(tools) {
  const { page, mode, expect } = tools;
  const { nav } = await open(tools, {
    attributes: { 'data-face': 'dots', 'data-placement': 'start' },
    root: 'dir="rtl"',
  });
  expect(
    await page.evaluate(() => Number(getComputedStyle(nav).getPropertyValue('--_way'))),
    'the start is at the right',
  ).toBe(1);
  const [x] = await lineAt(page, 0);
  expect(x).toBeGreaterThan(1300);
  expect(await page.evaluate(() => nav.offsetHeight), 'it takes no room').toBe(0);
  // Away from the text, for a page that is printed.
  await page.emulateMedia({ media: 'print' });
  await expect(nav).toBeHidden();
  await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
  const colors = await page.evaluate(() =>
    Array.from(nav.querySelectorAll('a'), (node) => getComputedStyle(node).webkitTextFillColor),
  );
  expect(
    colors.every((color) => / 0\)|, 0\)|transparent/.test(color)),
    'folded words stay hidden: ' + colors[0],
  ).toBe(true);
  await page.emulateMedia({ forcedColors: null });
  if (mode === 'React') return;
  await silent(
    page,
    `<nav data-fui="contents-rail" aria-label="In this article">${links(nest(sea))}</nav>`,
    async (plain) => {
      await expect(plain.getByRole('link')).toHaveCount(sea.length);
      await expect(plain.getByRole('link', { name: 'Where zero is' })).toBeVisible();
      const [nav, row] = [plain.locator('nav'), plain.getByRole('link').first()];
      expect((await nav.boundingBox()).height).toBeGreaterThan(sea.length * 24);
      expect(await row.evaluate((node) => getComputedStyle(node, '::after').content)).toBe('none');
    },
  );
}

export const fixture = 'blank';
export default {
  'contents-rail': async (tools) => {
    await checkScroll(tools);
    await checkScroll(tools, { box: true });
    await checkPlain(tools);
  },
  'contents-rail-way': checkWay,
  'contents-rail-hand': checkHand,
  'contents-rail-room': checkRoom,
  'contents-rail-keys': checkKeys,
  'contents-rail-phone': checkPhone,
  'contents-rail-long': checkLong,
  'contents-rail-made': checkMade,
};
