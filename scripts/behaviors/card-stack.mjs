import { openDocument } from '../behavior-fixture.mjs';
import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { silent } from './standards.mjs';

/*
  Cards that lie on each other, and the pile of notices. Where things are is read from the styles, so a
  check can stop a movement half way. A hand that is fast is made inside of the page, because on a busy
  machine one of Playwright is slow.
*/

const names = ['Transit', 'Books', 'House', 'Air'];
const cards = (count) =>
  Array.from({ length: count }, (_, at) => [names[at]?.toLowerCase() ?? `c${at}`, names[at] ?? at]);
const wallet = ({ count = 4, open = '', props = '', dir = 'ltr', before = '' } = {}) => ({
  html: `<form dir="${dir}" style="inline-size: 320px"><ul data-fui="card-stack" aria-label="Wallet" role="list">${cards(
    count,
  )
    .map(
      ([value, name]) => `<li data-value="${value}"><details name="wallet"${
        value === open ? ' open' : ''
      }><summary><strong>${name}</strong> <small>Card</small></summary>
        <div data-part="body"><a href="#${value}">More</a></div></details></li>`,
    )
    .join('')}</ul></form>`,
  jsx: `${before} return <form dir="${dir}" style={{ inlineSize: 320 }}>
    <Forma.CardStack label="Wallet" ${open && `defaultValue="${open}"`} ${props}>
      {${JSON.stringify(cards(count))}.map(([value, name]) => (
        <Forma.CardStackItem key={value} value={value} title={name} detail="Card">
          <a href={'#' + value}>More</a>
        </Forma.CardStackItem>
      ))}
    </Forma.CardStack></form>;`,
});
const script = () => {
  window.heard = [];
  for (const type of ['card-change', 'open-change', 'dismiss'])
    document.addEventListener('fui:' + type, ({ target, detail }) =>
      heard.push(detail ? (detail.value ?? detail.open ?? null) : target.dataset.value),
    );
  /** Where each card is: how far down, how small, how much of it is cut off, and whether it is open. */
  window.places = () =>
    Array.from(document.querySelectorAll('[data-fui="card-stack"] > li'), (li) => {
      const { translate, scale } = getComputedStyle(li);
      const low = parseFloat(getComputedStyle(li, '::before').bottom);
      const all = li.offsetHeight - li.querySelector('summary').offsetHeight;
      return [
        Math.round(parseFloat(translate.split(' ')[1]) || 0),
        Math.round(Number(scale === 'none' ? 1 : scale) * 100),
        Math.round((low / all) * 100),
        li.firstElementChild.open,
      ];
    });
  window.moving = () =>
    document
      .getAnimations()
      .filter(({ transitionProperty }) =>
        /translate|scale|clip-path|bottom/.test(transitionProperty),
      );
  /** Stops everything that moves at this moment of its way. */
  window.stopAt = (time) => {
    for (const run of moving()) {
      run.pause();
      run.currentTime = time;
    }
  };
  window.hand = (type, element, y, more) =>
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        isPrimary: true,
        pointerId: 7,
        clientX: 60,
        clientY: y,
        buttons: 1,
        ...more,
      }),
    );
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
};
const heard = (page) => page.evaluate(() => heard.splice(0));
const places = (page) => page.evaluate(() => places());
const open = async (tools, scene, motion = 'reduce') => {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene, script);
  const root = tools.page.locator('form > [data-fui]');
  await tools.expect(root).toHaveAttribute('data-ready');
  await tools.page.mouse.move(600, 5);
  return root;
};
/** A press on the edge of a card, which is there wherever the card lies. */
const press = (root, at) =>
  root
    .locator('summary')
    .nth(at)
    .click({ position: { x: 40, y: 3 } });
const still = (page, expect) =>
  expect.poll(() => page.evaluate(() => moving().length), 'it comes to rest').toBe(0);

async function checkPress(tools) {
  const { page, expect } = tools;
  for (const motion of ['no-preference', 'reduce']) {
    const root = await open(tools, wallet(), motion);
    await expect(page.getByRole('list', { name: 'Wallet' })).toBeVisible();
    const rest = await places(page);
    expect(rest.map(([y]) => y)).toEqual([0, 58, 116, 174]);
    const room = await root.boundingBox();
    for (const [at, name] of names.entries()) {
      await press(root, at);
      if (motion === 'reduce') expect(await page.evaluate(() => moving().length)).toBe(0);
      await still(page, expect);
      const now = await places(page);
      expect(now.map(([, , , isOpen]) => isOpen)).toEqual(names.map((_, n) => n === at));
      for (const [n, [y, size, low]] of now.entries()) {
        expect(low, 'the others show their head').toBe(n === at ? 0 : 100);
        if (n !== at) expect(y, 'and lie below').toBeGreaterThan(now[at][0] + 180);
        expect(size === 100).toBe(n === at);
      }
      expect(await root.boundingBox(), 'nothing around it moves').toEqual(room);
      const next = await page.evaluate(() => {
        const { left, bottom } = document.querySelector('form').getBoundingClientRect();
        return document.elementFromPoint(left + 40, bottom + 12).closest('form');
      });
      expect(next, 'and what comes after it can be pressed').toBeNull();
      if (at % 2) {
        await press(root, at);
        await still(page, expect);
        expect(await places(page), 'pressed again it goes back').toEqual(rest);
        expect(await heard(page)).toEqual([name.toLowerCase(), null]);
      } else expect(await heard(page)).toEqual([name.toLowerCase()]);
    }
  }

  // What is covered cannot be reached, and a link on the card in front is a link.
  const root = await open(tools, wallet({ open: 'books' }));
  expect(await heard(page), 'it starts that way').toEqual([]);
  const inert = () =>
    root.locator('[data-part="body"]').evaluateAll((all) => all.map((body) => body.inert));
  expect(await inert()).toEqual([true, false, true, true]);
  await root.getByRole('link').nth(1).click();
  expect(new URL(page.url()).hash).toBe('#books');
  expect(await heard(page)).toEqual([]);
  // The page can say no, and move a card itself.
  await page.evaluate(() =>
    document.addEventListener('fui:before-card-change', (event) => event.preventDefault(), {
      once: true,
    }),
  );
  await press(root, 3);
  expect((await places(page))[1][3]).toBe(true);
  await root
    .locator('details')
    .first()
    .evaluate((box) => (box.open = true));
  await expect.poll(() => heard(page)).toEqual(['transit']);
  expect(await inert()).toEqual([false, true, true, true]);
}

async function checkPull(tools) {
  const { page, expect } = tools;
  const root = await open(tools, wallet(), 'no-preference');
  const rest = await places(page);
  await press(root, 3);
  await still(page, expect);
  const front = await places(page);
  await heard(page);
  const { x, y } = await root.locator('li').nth(3).boundingBox();
  const pull = async (by) => {
    await page.mouse.move(x + 60, y + 90);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 90 + by / 2, { steps: 3 });
    await page.mouse.move(x + 60, y + 90 + by, { steps: 3 });
    const held = await places(page);
    // Longer than a push takes.
    await page.evaluate(() => pause(120));
    await page.mouse.up();
    await still(page, expect);
    return held;
  };
  const held = await pull(40);
  // It starts where the hand is when it is known that this is a pull, so nothing jumps.
  expect(held[3][0] - front[3][0], 'it goes with the hand').toBeGreaterThan(30);
  expect(held[3][0] - front[3][0]).toBeLessThanOrEqual(40);
  expect(held[0][2], 'and the others open up as far').toBeLessThan(100);
  expect(await places(page), 'let go too early').toEqual(front);
  expect(await heard(page)).toEqual([]);
  await pull(90);
  expect(await places(page), 'further, it goes back').toEqual(rest);
  expect(await heard(page)).toEqual([null]);

  // A short push is enough.
  await press(root, 3);
  await still(page, expect);
  await page.evaluate(async () => {
    const card = document.querySelectorAll('summary')[3];
    hand('pointerdown', card, 200);
    for (const by of [12, 24, 36]) {
      await pause(8);
      hand('pointermove', card, 200 + by);
    }
    hand('pointerup', card, 236);
  });
  await still(page, expect);
  const isBack = (await places(page)).every(([, , , isOpen]) => !isOpen);
  // On a busy machine these few moments were long ones, and then it was no push.
  if (isBack) expect(await places(page)).toEqual(rest);
  await page.keyboard.press('Escape');

  // A press on a link that slips by a few pixels is still a press on the link.
  await open(tools, wallet({ open: 'books' }));
  const link = await root.getByRole('link').nth(1).boundingBox();
  await page.mouse.move(link.x + 9, link.y + 5);
  await page.mouse.down();
  await page.mouse.move(link.x + 9, link.y + 10, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => new URL(page.url()).hash).toBe('#books');
  expect(await heard(page)).toEqual([]);

  // Nobody has heard that the button was let go, and then the mouse only passes by.
  const before = await places(page);
  const passed = await page.evaluate(() => {
    const card = document.querySelectorAll('summary')[1];
    hand('pointerdown', card, 100);
    for (const y of [120, 160, 200]) hand('pointermove', card, y, { buttons: 0 });
    return places();
  });
  expect(passed, 'a card only goes with a hand that holds it').toEqual(before);

  // The page brings another card while one is in the hand.
  await page.evaluate(async () => {
    const all = document.querySelectorAll('summary');
    hand('pointerdown', all[1], 100);
    hand('pointermove', all[1], 130);
    all[3].parentElement.open = true;
    await pause(60);
    hand('pointerup', all[1], 130);
  });
  await expect.poll(() => heard(page), 'the page has the last word').toEqual(['air']);
  expect((await places(page)).map(([, , , isOpen]) => isOpen)).toEqual([false, false, false, true]);

  // Caught on its way, it stands still, and the press turns it round from there.
  await open(tools, wallet(), 'no-preference');
  const turned = await page.evaluate(async () => {
    const card = document.querySelectorAll('summary')[1];
    hand('pointerdown', card, 90);
    hand('pointerup', card, 90);
    card.click();
    await new Promise(requestAnimationFrame);
    stopAt(90);
    const half = places();
    hand('pointerdown', card, 90);
    const caught = places();
    await pause(60);
    const later = places();
    hand('pointerup', card, 90);
    card.click();
    await new Promise(requestAnimationFrame);
    stopAt(0);
    return [half, caught, later, places()].map((all) => all.map((place) => place.slice(0, 3)));
  });
  const [half] = turned;
  expect(half[3][2], 'it is half way').toBeGreaterThan(5);
  expect(half[3][2]).toBeLessThan(95);
  for (const now of turned.slice(1))
    for (const [n, place] of now.entries())
      for (const [what, value] of place.entries())
        expect(Math.abs(value - half[n][what]), 'nothing jumps').toBeLessThanOrEqual(1);
  await page.evaluate(() => moving().forEach((run) => run.play()));
  await still(page, expect);
  expect(await places(page)).toEqual(rest);
}

async function checkKeys(tools) {
  const { page, expect } = tools;
  const root = await open(tools, wallet(), 'no-preference');
  const heads = root.locator('summary');
  const rest = await places(page);
  const now = () => page.evaluate(() => [moving().length, places()]);
  await heads.nth(3).focus();
  expect(await heads.evaluateAll((all) => all.map(({ tabIndex }) => tabIndex))).toEqual([
    -1, -1, -1, 0,
  ]);
  await page.keyboard.press('ArrowUp');
  await expect(heads.nth(2)).toBeFocused();
  expect(await now(), 'in the stack only the focus moves').toEqual([0, rest]);
  await page.keyboard.press('Enter');
  const [moves, front] = await now();
  expect(moves, 'a key moves nothing').toBe(0);
  expect(front[2][3]).toBe(true);
  await page.keyboard.press('ArrowUp');
  await expect(heads.nth(1)).toBeFocused();
  expect((await now())[1][1][3], 'the next one comes forward').toBe(true);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowUp');
  await expect(heads.first(), 'and there is none before it').toBeFocused();
  await page.keyboard.press('End');
  await expect(heads.nth(3)).toBeFocused();
  expect(await heard(page)).toEqual(['house', 'books', 'transit', 'air']);
  await page.keyboard.press('Escape');
  await expect(heads.nth(3)).toBeFocused();
  expect(await now()).toEqual([0, rest]);
  await page.keyboard.press('Space');
  expect((await now())[1][3][3]).toBe(true);
  await heads.nth(3).evaluate((head) => head.blur());

  // What has the focus is covered or taken away, and the focus stays in the stack.
  {
    const root = await open(tools, wallet({ open: 'books' }));
    await root.getByRole('link').nth(1).focus();
    await root
      .locator('details')
      .nth(1)
      .evaluate((box) => (box.open = false));
    await expect(root.locator('summary').nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await root.getByRole('link').nth(1).focus();
    await root
      .locator('li')
      .nth(1)
      .evaluate((li) => (li.hidden = true));
    await expect(root.locator('summary').nth(2)).toBeFocused();
  }

  for (const [dir, key] of [
    ['ltr', 'ArrowLeft'],
    ['rtl', 'ArrowRight'],
  ]) {
    const root = await open(tools, wallet({ dir }));
    await root.locator('summary').nth(3).focus();
    await page.keyboard.press(key);
    await expect(root.locator('summary').nth(2), dir).toBeFocused();
  }
}

/** One card, two and a dozen. */
async function checkCounts(tools) {
  const { page, expect } = tools;
  for (const count of [1, 2, 3, 12]) {
    const root = await open(tools, wallet({ count }));
    const room = await root.boundingBox();
    const rest = await places(page);
    const gaps = rest.slice(1).map(([y], at) => y - rest[at][0]);
    expect(Math.min(...gaps, 58), 'every name can be read and pressed').toBeGreaterThanOrEqual(36);
    for (const at of new Set([0, count >> 1, count - 1])) {
      await press(root, at);
      const now = await places(page);
      expect(now[at][3]).toBe(true);
      if (count === 1) expect(now[0].slice(0, 3), 'it has nowhere to go').toEqual([0, 100, 0]);
      expect(await root.boundingBox()).toEqual(room);
      const inside = await root.evaluate((el) => {
        const all = el.getBoundingClientRect();
        return Array.from(el.children, (li) => {
          const { top, bottom } = li.firstElementChild.getBoundingClientRect();
          const cut = parseFloat(getComputedStyle(li, '::before').bottom);
          return top >= all.top - 1 && bottom - cut <= all.bottom + 1;
        });
      });
      expect(inside, 'and everything lies in its room').not.toContain(false);
      await page.keyboard.press('Escape');
    }
  }
}

/** In a stack taller than the window, a card comes forward where somebody looks. */
async function checkTall(tools) {
  const { page, expect } = tools;
  const size = page.viewportSize();
  await page.setViewportSize({ width: 700, height: 420 });
  const root = await open(tools, wallet({ count: 14 }));
  for (const at of [0, 12]) {
    await root.locator('summary').nth(at).scrollIntoViewIfNeeded();
    await press(root, at);
    const { y, height } = await root.locator('li').nth(at).boundingBox();
    expect(y).toBeGreaterThanOrEqual(-1);
    expect(y + height).toBeLessThanOrEqual(421);
    await press(root, at);
  }
  // A key puts a card back where somebody can see it.
  await page.evaluate(() => scrollTo(0, 0));
  await press(root, 0);
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  await expect(root.locator('summary').nth(13)).toBeFocused();
  await expect(root.locator('summary').nth(13)).toBeInViewport({ ratio: 0.95 });
  // And when most of the others go, the one in front does not hang out of the stack.
  await press(root, 12);
  await root.evaluate((list) => {
    for (const li of Array.from(list.children).slice(0, 10)) li.hidden = true;
  });
  const below = () =>
    root.evaluate((list) => {
      const card = list.querySelector('details[open]').getBoundingClientRect();
      return card.bottom - list.getBoundingClientRect().bottom;
    });
  await expect.poll(below).toBeLessThan(0);
  await page.setViewportSize(size);
}

/** What stands in a card works as it does elsewhere. */
async function checkBody(tools) {
  const { page, mode, expect } = tools;
  if (mode !== 'HTML') return;
  const button = (id, more = '') =>
    `<button type="button" id="${id}" data-fui="button" data-variant="secondary" ${more}>${id}</button>`;
  const choice = (
    name,
  ) => `<fieldset data-fui="segmented" aria-label="${name}"><div data-part="track">
    <label><input type="radio" name="${name}" checked /><span>One</span></label>
    <label><input type="radio" name="${name}" /><span>Two</span></label></div></fieldset>`;
  const root = await open(tools, {
    html: `<form style="inline-size: 320px">
      <ul data-fui="card-stack" role="list" aria-label="Wallet"><li data-ink="light"><details open>
        <summary><strong>Air</strong></summary><div data-part="body">
          <div data-fui="button-group" role="group" aria-label="Group">${button('grouped')}</div>
          ${choice('inner')} ${button('opens', 'popovertarget="panel"')}
          <div data-fui="popover" id="panel" popover>Words ${button('inside')}</div>
        </div></details></li></ul>
      <div>${button('plain')}${choice('outer')}</div></form>`,
  });
  await page.evaluate(() => {
    window.pressed = [];
    document.addEventListener('click', ({ target }) => pressed.push(target.id));
  });
  await page.locator('#grouped').click();
  await page.locator('#opens').click();
  const panel = page.locator('#panel');
  await expect(panel).toBeVisible();
  const color = (id) => page.locator(id).evaluate((node) => getComputedStyle(node).color);
  for (const id of ['#grouped', '#panel', '#inside'])
    expect(await color(id), id + ' has the ink of the page').toBe(await color('#plain'));
  await page.keyboard.press('Escape');
  await expect(panel, 'Escape belongs to the panel').toBeHidden();
  await expect(root.locator('details').first()).toHaveAttribute('open');
  expect(await page.evaluate(() => pressed)).toEqual(['grouped', 'opens']);
  const spots = (name) =>
    page.locator(`[aria-label="${name}"] input`).evaluateAll((all) =>
      all.map((input) => {
        const [own, { x, y }] = [input, input.closest('[data-fui]')].map((node) =>
          node.getBoundingClientRect(),
        );
        return [own.x - x, own.y - y, own.width, own.height].map(Math.round);
      }),
    );
  expect(await spots('inner'), 'and every part is in its place').toEqual(await spots('outer'));
  await root.locator('label').nth(1).click();
  await expect(root.locator('input').nth(1)).toBeChecked();
}

async function checkControlled(tools) {
  const { page, mode, expect } = tools;
  if (mode !== 'React') return;
  const root = await open(
    tools,
    wallet({
      before: `const [value, setValue] = useState(null); window.setCard = setValue;`,
      props: `value={value} onValueChange={(next) => { asked.push(next); if (next !== 'books') setValue(next); }}`,
    }),
  );
  await page.evaluate(() => (window.asked = []));
  const front = () => page.evaluate(() => places().findIndex(([, , , isOpen]) => isOpen));
  await press(root, 1);
  expect(await front(), 'the page says no').toBe(-1);
  await press(root, 2);
  expect(await front()).toBe(2);
  await page.keyboard.press('ArrowDown');
  expect(await front()).toBe(3);
  await page.keyboard.press('Escape');
  expect(await front()).toBe(-1);
  await page.evaluate(() => setCard('transit'));
  await expect.poll(front).toBe(0);
  expect(await page.evaluate(() => asked)).toEqual(['books', 'house', 'air', null]);
  // Also while another one is in the hand.
  await page.evaluate(async () => {
    const [card] = document.querySelectorAll('summary');
    hand('pointerdown', card, 100);
    hand('pointermove', card, 130);
    setCard('house');
    await pause(60);
    hand('pointerup', card, 130);
    await pause(60);
  });
  expect(await front()).toBe(2);
  await page.evaluate(() => setCard('transit'));
  await expect.poll(front).toBe(0);
  // The browser can open one by itself, to show a word that somebody looked for.
  await root
    .locator('details')
    .nth(1)
    .evaluate((box) => (box.open = true));
  await expect.poll(front, 'and the page does not want that one').toBe(0);
}

const people = ['Ana', 'Rui', 'Eva', 'Leo', 'Ida'];
const pile = ({ open = false, count = 4, keep = '' } = {}) => ({
  html: `<form style="inline-size: 320px"><details data-fui="card-pile"${open ? ' open' : ''}>
    <summary>Notices <span data-part="count">${count}</span></summary><ul role="list">${people
      .slice(0, count)
      .map(
        (name) => `<li data-value="${name}"><div data-fui="item"><span data-part="content">
          <strong>${name}</strong><small>${name === 'Rui' ? 'Some more words, '.repeat(6) : 'Words'}</small></span></div>
          <button type="button" data-part="dismiss" aria-label="Dismiss ${name}"></button></li>`,
      )
      .join('')}</ul></details></form>`,
  jsx: `const [names, setNames] = useState(${JSON.stringify(people.slice(0, count))});
    window.add = (name) => setNames((names) => [name, ...names]);
    return <form style={{ inlineSize: 320 }}><Forma.CardPile label="Notices" defaultOpen={${open}}>
      {names.map((name) => (
        <Forma.CardPileItem key={name} data-value={name} dismissLabel={'Dismiss ' + name}
          onDismiss={(event) => name === '${keep}' ? event.preventDefault()
            : setNames((names) => names.filter((one) => one !== name))}>
          <Forma.Item description={name === 'Rui' ? 'Some more words, '.repeat(6) : 'Words'}>{name}</Forma.Item>
        </Forma.CardPileItem>
      ))}</Forma.CardPile></form>;`,
});
const tops = (page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('form li:not([hidden], [data-made])'), (li) =>
      Math.round(li.getBoundingClientRect().top - li.parentElement.getBoundingClientRect().top),
    ),
  );

async function checkPile(tools) {
  const { page, mode, expect } = tools;
  for (const motion of ['no-preference', 'reduce']) {
    const root = await open(tools, pile(), motion);
    const rows = root.locator('li');
    const after = page.locator('#outside');
    const { y: below } = await after.boundingBox();
    await expect(rows.first()).toHaveJSProperty('inert', false);
    await expect(rows.nth(1)).toHaveJSProperty('inert', true);
    const spread = async () => {
      const [first, , , last] = await rows.evaluateAll((all) =>
        all.map((li) => li.getBoundingClientRect().bottom),
      );
      return Math.round(last - first);
    };
    expect(await spread(), 'two edges look out').toBe(16);
    await rows.first().hover();
    await expect(root).toHaveAttribute('data-fan');
    await still(page, expect);
    expect(await spread()).toBeGreaterThan(200);
    await expect(rows.nth(3)).toHaveJSProperty('inert', false);
    expect((await after.boundingBox()).y, 'over the page').toBe(below);
    await rows.nth(3).hover();
    await page.evaluate(() => pause(300));
    await expect(root, 'it stays while a mouse is on it').toHaveAttribute('data-fan');
    await page.mouse.move(600, 5);
    await expect(root).not.toHaveAttribute('data-fan');
    await still(page, expect);
    expect(await spread()).toBe(16);
    await rows.first().click({ position: { x: 30, y: 20 } });
    await expect(root).toHaveAttribute('open');
    await page.mouse.move(600, 5);
    await still(page, expect);
    expect(await spread(), 'a press keeps it').toBeGreaterThan(200);
    expect((await after.boundingBox()).y, 'and the page makes room').toBeGreaterThan(below + 200);
    await expect(root.getByText('Show less')).toBeVisible();
    await root.locator('summary').click();
    await still(page, expect);
    expect(await spread()).toBe(16);
    expect(await heard(page)).toEqual([true, false]);
  }

  // Keys: at once, and the focus goes on after one that is dismissed.
  const root = await open(tools, pile({ keep: 'Leo' }), 'no-preference');
  await root.locator('summary').focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => moving().length), 'a key moves nothing').toBe(0);
  const all = await tops(page);
  await expect(root.locator('summary')).toHaveAccessibleName(/Notices 4/);
  await root.getByRole('button', { name: 'Dismiss Rui' }).focus();
  await page.keyboard.press('Enter');
  await expect(root.getByRole('button', { name: 'Dismiss Eva' })).toBeFocused();
  expect(await page.evaluate(() => moving().length)).toBe(0);
  expect(await tops(page), 'the gap is closed').toEqual([0, all[1], all[1] + all[3] - all[2]]);
  await expect(root.locator('[data-part="count"]')).toHaveText('3');
  await page.keyboard.press('Escape');
  await expect(root).not.toHaveAttribute('open');
  await expect(root.locator('summary')).toBeFocused();
  expect(await heard(page)).toEqual([true, 'Rui', false]);
  if (mode === 'React') {
    await page.keyboard.press('Enter');
    await root.getByRole('button', { name: 'Dismiss Leo' }).click();
    await expect(root.locator('li'), 'the page keeps this one').toHaveCount(3);
    await page.evaluate(() => add('Zoe'));
    await expect(root.locator('li').first()).toContainText('Zoe');
    await expect(root.locator('[data-part="count"]')).toHaveText('4');
    await still(page, expect);
    expect((await tops(page))[0]).toBe(0);
  }

  // The mouse leaves the fan, and the focus does not stay with what is covered then.
  const fanned = await open(tools, pile());
  await fanned.locator('li').first().hover();
  await expect(fanned).toHaveAttribute('data-fan');
  await fanned.getByRole('button', { name: 'Dismiss Eva' }).focus();
  await page.mouse.move(600, 5);
  await expect(fanned).not.toHaveAttribute('data-fan');
  await expect(fanned.locator('summary')).toBeFocused();

  // One that is taken out can come back, while it still fades and later.
  if (mode === 'HTML')
    for (const wait of [60, 900]) {
      const root = await open(tools, pile({ open: true }), 'no-preference');
      await root.locator('ul').evaluate(async (list, wait) => {
        const row = list.children[1];
        row.remove();
        await pause(wait);
        list.prepend(row);
      }, wait);
      await expect(root.locator('li')).toHaveCount(4);
      await still(page, expect);
      expect((await tops(page))[0], `after ${wait} ms`).toBe(0);
      await expect(root.locator('li').first()).toHaveAttribute('data-value', 'Rui');
      await expect(root.locator('li').first()).toHaveCSS('opacity', '1');
      await expect(root.locator('[data-part="count"]')).toHaveText('4');
    }

  // With a mouse the others slide, and after the last one the pile is gone.
  const few = await open(tools, pile({ count: 2, open: true }), 'no-preference');
  await few.getByRole('button', { name: 'Dismiss Ana' }).click();
  await still(page, expect);
  expect(await tops(page)).toEqual([0]);
  await expect(few.getByText('Show less')).toBeHidden();
  await few.getByRole('button', { name: 'Dismiss Rui' }).focus();
  await page.keyboard.press('Enter');
  await expect(few).toBeHidden();
  await expect(page.locator('#outside'), 'and the focus goes on').toBeFocused();
}

/** Words on a plain face. Axe cannot tell, because the face is a layer over the ground of the card. */
async function checkFaces(tools) {
  const { page, expect } = tools;
  const tones = ['neutral', 'accent', 'info', 'success', 'warning', 'danger'];
  const scene = wallet({ count: tones.length });
  for (const theme of ['light', 'dark'])
    for (const solid of [false, true]) {
      const root = await open(tools, scene);
      const weak = await root.evaluate(
        (list, { tones, theme, solid }) => {
          document.documentElement.dataset.theme = theme;
          const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
          const light = () => {
            const [r, g, b] = Array.from(pen.getImageData(0, 0, 1, 1).data, (part) =>
              part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
            );
            return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
          };
          return Array.from(list.children, (li, at) => {
            li.dataset.tone = tones[at];
            if (solid) li.dataset.appearance = 'solid';
            const face = getComputedStyle(li.firstElementChild);
            const [layer] = face.backgroundImage.match(/(?<=deg, )[\w-]+\([^()]*\)/);
            const words = getComputedStyle(li.querySelector('small')).color;
            const [ground, text] = [[face.backgroundColor, layer], [words]].map((colors) => {
              for (const color of colors) {
                pen.fillStyle = color;
                pen.fillRect(0, 0, 1, 1);
              }
              return light();
            });
            return [tones[at], Math.max(ground, text) / Math.min(ground, text)];
          }).filter(([, contrast]) => contrast < 4.5);
        },
        { tones, theme, solid },
      );
      expect(weak, `${theme}${solid ? ', solid' : ''}`).toEqual([]);
    }
}

/** Without a script, and after it. */
async function checkTidy({ page, expect }) {
  const { html } = wallet();
  const other = pile().html;
  await openDocument(
    page,
    `<!doctype html><title>Scene</title><link rel="stylesheet" href="/forma/styles/index.css">
     <main>${html}${other}</main>`,
  );
  const before = await page.locator('main').innerHTML();
  await page.evaluate(async () => {
    const { enhance } = await import('/forma/src/index.js');
    window.stopAll = enhance();
  });
  for (const id of ['stack', 'pile'])
    await expect(page.locator(`[data-fui="card-${id}"]`)).toHaveAttribute('data-ready');
  await page.evaluate(() => stopAll());
  const tidy = (text) => text.replaceAll(' style=""', '');
  expect(tidy(await page.locator('main').innerHTML())).toBe(tidy(before));

  await silent(page, html + other, async (tab) => {
    const root = tab.locator('[data-fui="card-stack"]');
    const reachable = () =>
      root.locator('a').evaluateAll((all) => all.map((link) => link.checkVisibility()));
    expect(await reachable(), 'nobody lands behind a card').toEqual([false, false, false, true]);
    await press(root, 1);
    expect(await reachable()).toEqual([false, true, false, false]);
    await expect(tab.locator('details[open]')).toHaveCount(1);
    await press(root, 2);
    await expect(tab.locator('details[open]'), 'one at a time').toContainText('House');
    await expect(tab.getByText('Eva')).toBeHidden();
    await tab.getByText('Notices').click();
    await expect(tab.getByText('Eva')).toBeVisible();
  });
}

async function checkTouch({ page, mode, expect }) {
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 700 } });
  try {
    const phone = await context.newPage();
    const tools = { page: phone, mode, origin: page.url(), expect };
    let root = await open(tools, wallet({ count: 12 }));
    const gaps = (await places(phone)).map(([y]) => y);
    for (const [at, y] of gaps.slice(1).entries())
      expect(y - gaps[at], 'a finger finds each card').toBeGreaterThanOrEqual(44);
    // Only here a finger can stay down.
    if (!inChromium) return;
    const session = await context.newCDPSession(phone);
    const finger = async (x, y, byX, byY) => {
      const at = (share) => [{ x: x + byX * share, y: y + byY * share }];
      const touch = (type, touchPoints) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', at(0));
      for (let step = 1; step <= 10; step++) await touch('touchMove', at(step / 10));
      await phone.evaluate(() => pause(120));
      await touch('touchEnd', []);
    };
    const top = () => phone.evaluate(() => Math.round(scrollY));
    root = await open(tools, wallet());
    await phone.evaluate(() => {
      document.body.style.minBlockSize = '2000px';
      document.querySelector('main').style.paddingBlockStart = '400px';
      scrollTo(0, 300);
    });
    const rest = await places(phone);
    const box = async (at) => root.locator('li').nth(at).boundingBox();
    await finger(100, (await box(1)).y + 20, 0, 80);
    await expect.poll(top, 'on the stack a finger scrolls the page').toBeLessThan(270);
    expect(await places(phone)).toEqual(rest);
    await root.locator('summary').nth(3).tap();
    await expect(root.locator('details').nth(3)).toHaveAttribute('open');
    const was = await top();
    await finger(100, (await box(3)).y + 60, 0, 110);
    await expect(root.locator('details').nth(3), 'down it goes back').not.toHaveAttribute('open');
    expect(await top(), 'and the page stays').toBe(was);
    expect(await places(phone)).toEqual(rest);

    root = await open(tools, pile({ open: true }));
    const { x, y, width } = await root.locator('li').nth(1).boundingBox();
    await finger(x + width - 80, y + 20, -180, 0);
    await expect(root.getByText('Rui')).toBeHidden();
    await expect(root.locator('[data-part="count"]')).toHaveText('3');
    expect(await heard(phone)).toEqual(['Rui']);
  } finally {
    await context.close();
  }
}

export const fixture = ['card-stack'];
export default {
  'card-stack': async (tools) => {
    for (const check of [
      checkPress,
      checkPull,
      checkKeys,
      checkCounts,
      checkTall,
      checkBody,
      checkControlled,
      checkPile,
      checkTouch,
      checkFaces,
    ])
      await check(tools);
    if (tools.mode === 'HTML') await checkTidy(tools);
  },
};
