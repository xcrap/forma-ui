import { inChromium } from '../engine.mjs';
import { openDocument } from '../behavior-fixture.mjs';
import { openForm } from './details.mjs';
import { silent } from './standards.mjs';

/*
  Rows that can be pulled aside. Every scene has the same five rows in HTML and in React, where they
  are the data of the page. `answer` is what the page says to an action, and `undo` puts a row back.
*/

const names = ['Ana', 'Bea', 'Carl', 'Dora', 'Eva'];
const button = (value, label, icon, more = '') =>
  `<button type="button" value="${value}" aria-label="${label}" ${more} data-fui="button" data-size="sm" data-appearance="ghost" data-icon-only><span data-fui="icon" data-icon="${icon}" aria-hidden="true"></span></button>`;
const actions =
  button('star', 'Star', 'star', 'data-side="start" data-tone="warning"') +
  button('archive', 'Archive', 'archive', 'data-leaves') +
  button('delete', 'Delete', 'trash-2', 'data-tone="danger" data-leaves');
const rowOf = (name) =>
  `<li id="${name}"><div data-fui="item"><span data-part="content"><strong><a data-part="link" href="#${name}-page">${name}</a></strong><small>Lunch</small></span><span data-part="trailing"><time>9:41</time></span><div data-part="actions">${actions}</div></div></li>`;
const inbox = {
  html: `<form><ul data-fui="swipe-list" role="list" aria-label="Inbox">${names.map(rowOf).join('')}</ul></form>`,
  jsx: `const [rows, setRows] = useState(${JSON.stringify(names)});
    window.setRows = setRows;
    const { Icon, Item, SwipeAction, SwipeList, SwipeListItem } = Forma;
    return <form><SwipeList aria-label="Inbox" ref={(list) => void (window.ref = list)}>{rows.map((name) => (
      <SwipeListItem key={name} id={name} onAction={(value, { reason, leaves }) => {
        heard.push([name, value, reason, leaves].join(' '));
        const answer = window.answer(name, value);
        if (answer !== undefined) return answer;
        if (!leaves) return;
        setRows((all) => all.filter((one) => one !== name));
        window.undo = () => setRows((all) => ${JSON.stringify(names)}.filter((one) => one === name || all.includes(one)));
      }}>
        <Item href={'#' + name + '-page'} description="Lunch" trailing={<time>9:41</time>} actions={<>
          <SwipeAction side="start" value="star" label="Star" icon={<Icon name="star" />} tone="warning" />
          <SwipeAction value="archive" label="Archive" icon={<Icon name="archive" />} leaves />
          <SwipeAction value="delete" label="Delete" icon={<Icon name="trash-2" />} tone="danger" leaves />
        </>}>{name}</Item>
      </SwipeListItem>))}</SwipeList></form>;`,
};

const listen = () => {
  window.list = document.querySelector('[data-fui="swipe-list"]');
  window.heard = [];
  window.answer = () => undefined;
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
  const pullOf = (row) => +getComputedStyle(row).getPropertyValue('--_swipe-pull');
  /** The rows as they are seen, with what makes them more than a row. */
  window.seen = () =>
    Array.from(list.children, (row) =>
      [
        row.id,
        ...row
          .getAttributeNames()
          .filter((name) => name !== 'id')
          .sort(),
      ].join(' '),
    );
  window.pulled = (name) => Math.round(pullOf(document.getElementById(name)));
  window.tiles = (name) =>
    Array.from(document.querySelectorAll(`#${name} > [data-part="tile"]`), (tile) =>
      tile.textContent.concat('taken' in tile.dataset ? '!' : ''),
    );
  // What starts to move, with a frame of it.
  window.moves = [];
  const { animate } = Element.prototype;
  Element.prototype.animate = function (frames, options) {
    window.moves.push([this.closest('li')?.id, JSON.stringify(frames), options.duration]);
    return animate.call(this, frames, options);
  };
};
/** The same for HTML, where the script of the library takes the row out. */
const inHtml = () =>
  list.addEventListener('fui:swipe-action', (event) => {
    const { value, reason, leaves, waitUntil, undo } = event.detail;
    const { id } = event.target;
    heard.push([id, value, reason, leaves].join(' '));
    window.undo = undo;
    const answer = window.answer(id, value);
    if (answer === false) event.preventDefault();
    else if (answer?.then) waitUntil(answer);
  });

async function open(tools, { motion = 'no-preference', scene = inbox, style = '' } = {}) {
  const { page, mode, expect } = tools;
  await page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene, listen);
  if (mode === 'HTML') await page.evaluate(inHtml);
  await page.addStyleTag({ content: `main { inline-size: 480px; padding: 24px } ${style}` });
  await expect(page.locator('#Ana [data-part="actions"]')).toHaveAttribute('role', 'toolbar');
  return page.locator('[data-fui="swipe-list"]');
}
const seen = (page) => page.evaluate(() => seen());
const heard = (page) => page.evaluate(() => heard.splice(0));
/** What has moved in the rows. The color of a row that came back is no movement. */
const moves = async (page) =>
  (await page.evaluate(() => moves.splice(0))).filter(
    ([name, frames, time]) => name && time && !frames.includes('backgroundColor'),
  );
const pulled = (page, name) => page.evaluate((name) => pulled(name), name);
/** Rows that slide are somewhere else for a hand. */
const still = (page) =>
  page.evaluate(async () => {
    while (document.getAnimations().length) await pause(20);
  });
/** A mouse takes a row by its middle and moves it in small steps, and can keep it. */
async function pull(page, name, by, { rest = 200, steps = 12, keep } = {}) {
  const { x, y, width, height } = await page.locator('#' + name).boundingBox();
  const from = x + width / 2 - by / 2;
  await page.mouse.move(from, y + height / 2);
  await page.mouse.down();
  for (let step = 1; step <= steps; step++)
    await page.mouse.move(from + (by * step) / steps, y + height / 2);
  // So it is let go without any speed.
  await page.evaluate((time) => pause(time), rest);
  if (!keep) await page.mouse.up();
}

/** A little pull opens one side, and everything else closes it. */
async function checkPull(tools) {
  const { page, expect } = tools;
  await open(tools);
  const rest = await page.locator('#Bea').evaluate((row) => row.outerHTML);

  await pull(page, 'Bea', -90);
  await expect.poll(() => pulled(page, 'Bea'), 'two tiles wide').toBe(-156);
  expect(await page.evaluate(() => tiles('Bea'))).toEqual(['Star', 'Delete', 'Archive']);
  await expect(page.locator('#Bea > [data-part="tile"]').first()).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  await expect(page.locator('#Bea [data-part="trailing"]')).toHaveCSS('opacity', '1');
  await page.locator('#Dora').click({ position: { x: 20, y: 20 } });
  await expect.poll(() => seen(page), 'a press beside it closes it').toEqual(names);
  expect(new URL(page.url()).hash, 'and does nothing else').toBe('');
  expect(await page.locator('#Bea').evaluate((row) => row.outerHTML), 'nothing is left').toBe(rest);

  await pull(page, 'Bea', -40);
  await expect.poll(() => seen(page), 'too little').toEqual(names);
  await pull(page, 'Bea', 70);
  await expect.poll(() => pulled(page, 'Bea'), 'the other side has one').toBe(78);
  await pull(page, 'Carl', -90);
  await expect.poll(() => pulled(page, 'Carl')).toBe(-156);
  await expect
    .poll(() => seen(page), 'one at a time')
    .toEqual(['Ana', 'Bea', 'Carl data-pulled style', 'Dora', 'Eva']);
  await page.locator('#outside').click();
  await expect.poll(() => seen(page)).toEqual(names);
  expect(await heard(page), 'nothing was asked for').toEqual([]);

  // A tile does what its button does, and this one leaves the row where it is.
  await pull(page, 'Bea', 70);
  await page
    .locator('#Bea > [data-part="tile"]', { hasText: 'Star' })
    .click({ position: { x: 20, y: 20 } });
  expect(await heard(page)).toEqual(['Bea star press false']);
  await expect.poll(() => seen(page)).toEqual(names);
  // So does a pull all the way.
  await pull(page, 'Bea', 300);
  expect(await heard(page)).toEqual(['Bea star swipe false']);
  await expect.poll(() => seen(page)).toEqual(names);

  // A row with nothing on that side gives way a little.
  await page.evaluate(() => {
    const star = document.querySelector('#Ana [value="star"]');
    star.disabled = true;
  });
  await pull(page, 'Ana', 200, { keep: true });
  expect(await pulled(page, 'Ana')).toBeGreaterThan(10);
  expect(await pulled(page, 'Ana')).toBeLessThan(28);
  await page.mouse.up();
  await expect.poll(() => seen(page)).toEqual(names);
  expect(await heard(page)).toEqual([]);

  // Without a pull the row is a link as ever.
  await page.locator('#Dora').click({ position: { x: 20, y: 20 } });
  await expect(page).toHaveURL(/#Dora-page$/);
}

/** Far out the outermost action takes over, and letting go does it. */
async function checkFar(tools) {
  const { page, expect } = tools;
  await open(tools);
  await pull(page, 'Bea', -330, { keep: true });
  expect(await page.evaluate(() => tiles('Bea'))).toEqual(['Star', 'Delete!', 'Archive']);
  const { x, y } = await page.locator('#Bea').boundingBox();
  await page.mouse.move(x + 200, y + 30);
  await expect
    .poll(
      () =>
        page
          .locator('#Bea')
          .evaluate((row) => +getComputedStyle(row).getPropertyValue('--_swipe-take')),
      'back, and it lets go',
    )
    .toBe(0);
  await page.mouse.move(x + 60, y + 30);
  await page.evaluate(() => pause(120));
  await moves(page);
  await page.mouse.up();
  expect(await heard(page)).toEqual(['Bea delete swipe true']);
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  const gone = await moves(page);
  const closed = gone.filter(([name, frames]) => name === 'Bea' && frames.includes('clipPath'));
  expect(closed, 'it leaves once').toHaveLength(1);
  expect(
    gone
      .filter(([, frames]) => frames.includes('--_slide'))
      .map(([name]) => name)
      .sort(),
  ).toEqual(['Bea', 'Carl', 'Dora', 'Eva']);

  await page.evaluate(() => undo());
  await expect.poll(() => seen(page), 'in its old place').toEqual(names);
  const back = (await moves(page)).filter(([name]) => name === 'Bea');
  expect(back.filter(([, frames]) => frames.includes('clipPath'))).toHaveLength(1);
  expect(back.map(([, frames]) => frames).join(), 'from where it went').toContain(
    '"translate":"-64px 0"',
  );
  await still(page);
  expect(await seen(page)).toEqual(names);

  // Two that leave one after the other, and one that comes back while it is still leaving.
  await page.evaluate(async () => {
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.querySelector('#Bea [value="delete"]').click();
    await pause(60);
    document.querySelector('#Carl [value="delete"]').click();
  });
  await expect
    .poll(() => page.evaluate(() => list.querySelectorAll(':scope > :not([data-leaving])').length))
    .toBe(3);
  expect(
    (await seen(page)).filter((row) => row.startsWith('Ana') || row.startsWith('Dora')),
  ).toEqual(['Ana', 'Dora']);
  await page.evaluate(() => undo());
  await expect
    .poll(() => seen(page), 'no shadow of it stays')
    .toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  await page.evaluate(() => pause(700));
  expect(await seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
}

/** A hand takes it from wherever it is. */
async function checkCatch(tools) {
  const { page, expect } = tools;
  await open(tools, { style: '[data-fui="swipe-list"] { --fui-duration-slow: 3s }' });
  await pull(page, 'Bea', -90);
  const { x, y } = await page.locator('#Bea').boundingBox();
  await expect.poll(() => pulled(page, 'Bea')).toBeLessThan(-95);
  await page.mouse.down();
  const caught = await pulled(page, 'Bea');
  expect(caught, 'half way').toBeGreaterThan(-156);
  await page.evaluate(() => pause(200));
  expect(await pulled(page, 'Bea'), 'stands still').toBe(caught);
  const at = await page.evaluate(() => list.hasAttribute('data-dragging'));
  expect(at).toBe(true);
  await page.mouse.move(x + 100, y + 30);
  await page.mouse.up();
  expect(await heard(page)).not.toContain('Bea delete press true');
}

/** A hand that is quick, that changes its mind, and that loses the row on the way. */
async function checkHand(tools) {
  const { page, expect } = tools;
  await open(tools);
  // A quick one comes in few steps, and the row is not left behind.
  await pull(page, 'Bea', -330, { steps: 1, keep: true });
  expect(await pulled(page, 'Bea')).toBeLessThan(-300);
  expect(await page.evaluate(() => tiles('Bea'))).toContain('Delete!');

  // Escape takes it out of the hand.
  await page.keyboard.press('Escape');
  const { x, y, width } = await page.locator('#Bea').boundingBox();
  await page.mouse.move(x + 40, y + 30);
  await page.mouse.move(x + 20, y + 30);
  await page.mouse.up();
  await expect.poll(() => seen(page), 'nothing goes on').toEqual(names);
  expect(await page.evaluate(() => list.hasAttribute('data-dragging'))).toBe(false);
  await expect(page.locator('#Bea')).toBeVisible();

  // The system takes the pointer away, past the point where letting go does it.
  await pull(page, 'Bea', -90);
  await expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  await pull(page, 'Bea', -200, { keep: true });
  expect(await page.evaluate(() => tiles('Bea'))).toContain('Delete!');
  await page.evaluate(() =>
    list.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true })),
  );
  const taken = () =>
    page
      .locator('#Bea')
      .evaluate((row) => +getComputedStyle(row).getPropertyValue('--_swipe-take'));
  await expect.poll(taken, 'open as before, with all of its tiles').toBe(0);
  await page.mouse.up();
  expect(await pulled(page, 'Bea')).toBe(-156);

  // From a tile to the side and back is no press on it.
  await page.mouse.move(x + width - 60, y + 30);
  await page.mouse.down();
  for (const by of [20, 50, 20, 0]) {
    await page.mouse.move(x + width - 60 + by, y + 30);
    // The browser would make one move of all of them.
    await page.evaluate(() => pause(60));
  }
  await page.evaluate(() => pause(200));
  await page.mouse.up();
  await expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  expect(await heard(page), 'none of it did anything').toEqual([]);

  // The same hand again in the last moment of a row that closes.
  await page.locator('#outside').click();
  await page.evaluate(async () => {
    const row = document.querySelector('#Bea');
    while (row.hasAttribute('data-pulled') && Math.abs(pulled('Bea')) >= 1)
      await new Promise(requestAnimationFrame);
    const { top } = row.getBoundingClientRect();
    const go = (type, clientX, on = list) =>
      on.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          isPrimary: true,
          buttons: 1,
          bubbles: true,
          clientX,
          clientY: top + 30,
        }),
      );
    go('pointerdown', 400, row.querySelector('[data-part="content"]'));
    await pause(400);
    for (let x = 390; x > 290; x -= 10) go('pointermove', x);
    await pause(200);
    go('pointerup', 290);
  });
  await expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  await page.mouse.click(x + width - 110, y + 30);
  expect(await heard(page), 'its tiles are alive').toEqual(['Bea archive press true']);
}

/** The page changes its rows while somebody is at them. */
async function checkChanges(tools) {
  const { page, mode, expect } = tools;
  await open(tools);
  const { width } = await page.locator('#Bea').boundingBox();
  const isOpen = () => expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  const tile = (words) => page.locator('#Bea > [data-part="tile"]', { hasText: words });
  const order = (rows) =>
    page.evaluate(
      (rows) =>
        window.setRows
          ? window.setRows(rows)
          : list.append(...rows.map((name) => document.getElementById(name))),
      rows,
    );
  // It stands somewhere else now, under the same hand.
  await pull(page, 'Bea', -90, { keep: true });
  await order(['Ana', 'Carl', 'Dora', 'Eva', 'Bea']);
  await expect.poll(async () => (await seen(page)).at(-1)).toBe('Bea data-pulled style');
  await page.mouse.up();
  await isOpen();
  expect(await page.evaluate(() => tiles('Bea'))).toEqual(['Star', 'Delete', 'Archive']);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await seen(page)).at(-1)).toBe('Bea');
  await order(names);
  await still(page);

  // A button that is switched off, or means something else now.
  for (const change of ['disabled', 'value']) {
    await pull(page, 'Bea', -90);
    await isOpen();
    await page.evaluate((change) => {
      const last = document.querySelector('#Bea [value="delete"]');
      last[change] = change === 'value' ? 'keep' : true;
    }, change);
    await tile('Delete').click({ position: { x: width - 20, y: 20 } });
    await expect.poll(() => seen(page)).toEqual(names);
    expect(await heard(page), change).toEqual([]);
    await page.evaluate((change) => {
      const last = document.querySelector('#Bea [data-tone="danger"]');
      last[change] = change === 'value' ? 'delete' : false;
    }, change);
  }

  // The page takes it out, and puts it back.
  await pull(page, 'Bea', -90);
  await isOpen();
  await page.evaluate((names) => {
    window.bea = document.querySelector('#Bea');
    if (window.setRows) window.setRows(names.filter((name) => name !== 'Bea'));
    else window.bea.remove();
  }, names);
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  const isEaten = await page.evaluate(() => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    return !document.body.dispatchEvent(event);
  });
  expect(isEaten, 'nothing is open').toBe(false);
  if (mode === 'React') await order(names);
  else await page.evaluate(() => document.querySelector('#Carl').before(window.bea));
  await expect.poll(() => seen(page)).toEqual(names);
  await still(page);
  await pull(page, 'Bea', -90);
  await isOpen();
  await tile('Archive').click({ position: { x: width - 110, y: 20 } });
  expect(await heard(page)).toEqual(['Bea archive press true']);
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);

  // The first button of a toolbar that is switched off gives its place to the next.
  await page.evaluate(() => (document.querySelector('#Ana [value="star"]').disabled = true));
  await expect(page.locator('#Ana [value="archive"]')).toHaveAttribute('tabindex', '0');
}

/** What only HTML has: undo in any order, and rows that go to another list. */
async function checkLists(tools) {
  const { page, expect } = tools;
  const html = inbox.html + '<ul data-fui="swipe-list" role="list" id="done"></ul>';
  await open(tools, { scene: { html } });
  await page.evaluate(() => {
    window.undos = {};
    list.addEventListener('fui:swipe-action', ({ target, detail }) => {
      undos[target.id] = detail.undo;
    });
  });
  const press = (name) =>
    page.evaluate((name) => document.querySelector(`#${name} [value="delete"]`).click(), name);
  for (const name of ['Carl', 'Bea', 'Eva', 'Dora']) {
    await press(name);
    await expect(page.locator(`#${name}:not([data-leaving])`)).toHaveCount(0);
  }
  for (const name of ['Carl', 'Dora', 'Eva', 'Bea'])
    await page.evaluate((name) => undos[name](), name);
  await expect.poll(() => seen(page), 'each finds its place').toEqual(names);
  await still(page);

  // The server has not answered yet, and does not take it away afterwards.
  await page.evaluate(() => (window.answer = () => new Promise((yes) => (window.yes = yes))));
  await pull(page, 'Bea', -330);
  await page.evaluate(() => undos.Bea());
  await expect.poll(() => seen(page)).toEqual(names);
  await still(page);
  await page.evaluate(() => yes());
  await page.evaluate(() => pause(300));
  expect(await seen(page)).toEqual(names);

  // The list stands somewhere else when the answer comes.
  await pull(page, 'Bea', -330);
  await page.evaluate(async () => {
    const around = list.parentElement;
    list.remove();
    await pause(50);
    around.append(list);
    await pause(50);
    yes();
  });
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  await still(page);

  // Into another list, at once and while it is still seen leaving.
  for (const [name, time] of [
    ['Ana', 0],
    ['Carl', 150],
  ]) {
    await page.evaluate(
      ([name, time]) => {
        window.answer = async () => {};
        const row = document.getElementById(name);
        row.addEventListener('fui:swipe-action', async () => {
          if (time) row.remove();
          if (time) await pause(time);
          document.querySelector('#done').append(row);
        });
      },
      [name, time],
    );
    await pull(page, name, -330);
    await page.evaluate((time) => pause(time + 50), time);
    await still(page);
  }
  expect(
    await page.evaluate(() =>
      Array.from(document.querySelector('#done').children, (row) => [
        row.getAttributeNames().join(),
        row.querySelectorAll('[data-part="tile"], [aria-busy]').length,
      ]),
    ),
    'nothing of the pull is left',
  ).toEqual([
    ['id', 0],
    ['id', 0],
  ]);

  // The next row that can be seen has the focus.
  await page.evaluate(() => {
    window.answer = () => undefined;
    list.insertAdjacentHTML('beforeend', '<li id="Hid" hidden><button>Hidden</button></li>');
  });
  await page.locator('#Eva [value="delete"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#Dora [value="delete"]')).toBeFocused();

  // A press in a menu of a row that slips to the side is still a press.
  await page.evaluate(() => {
    document
      .querySelector('#Dora [data-part="content"]')
      .insertAdjacentHTML(
        'beforeend',
        '<div popover id="more"><button type="button" id="mute">Mute this thread</button></div>',
      );
    document.querySelector('#mute').addEventListener('click', () => heard.push('mute'));
    document.querySelector('#more').showPopover();
  });
  await heard(page);
  const mute = await page.locator('#mute').boundingBox();
  await page.mouse.move(mute.x + 10, mute.y + 5);
  await page.mouse.down();
  for (const by of [12, 16, 20]) await page.mouse.move(mute.x + by, mute.y + 5);
  await page.mouse.up();
  expect(await heard(page)).toEqual(['mute']);
}

/** Keys have the buttons at the end, and nothing moves for them. */
async function checkKeys(tools) {
  const { page, expect } = tools;
  await open(tools);
  const at = () =>
    page.evaluate(() => {
      const { activeElement: one } = document;
      return [one.closest('li')?.id, one.value ?? one.localName].join(' ');
    });
  await page.locator('#Bea a').focus();
  await page.keyboard.press('Tab');
  expect(await at()).toBe('Bea star');
  await expect(page.locator('#Bea [data-part="actions"]')).toHaveCSS('opacity', '1');
  await expect(page.locator('#Bea [data-part="trailing"]')).toHaveCSS('opacity', '0');
  await expect(page.getByRole('toolbar', { name: 'Actions for Bea' })).toBeVisible();
  await expect(page.locator('[data-part="tip"]')).toHaveText('Star');
  await page.keyboard.press('ArrowLeft');
  expect(await at(), 'around the end').toBe('Bea delete');
  await page.keyboard.press('Home');
  expect(await at()).toBe('Bea star');
  await page.keyboard.press('End');
  expect(await at()).toBe('Bea delete');
  await page.keyboard.press('Tab');
  expect(await at(), 'one stop').toBe('Carl a');
  await page.keyboard.press('Shift+Tab');
  expect(await at()).toBe('Bea delete');
  await moves(page);
  await page.keyboard.press('Enter');
  expect(await heard(page)).toEqual(['Bea delete press true']);
  expect(await seen(page), 'gone at once').toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  expect(await at(), 'on to the next').toBe('Carl delete');
  await page.evaluate(() => pause(100));
  expect(await moves(page), 'a key moves nothing').toEqual([]);
  await page.evaluate(() => document.addEventListener('keydown', () => undo(), { once: true }));
  await page.keyboard.press('u');
  await expect.poll(() => seen(page)).toEqual(names);
  expect(await moves(page)).toEqual([]);

  // One press is one row, however long it lasts.
  await page.evaluate(() => document.querySelector('#Ana [value="archive"]').focus());
  await heard(page);
  for (let time = 0; time < 3; time++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  expect(await heard(page)).toEqual(['Ana archive press true']);
  await page.evaluate(() => undo());
  await expect.poll(() => seen(page)).toEqual(names);

  // The last one leads to the one before it, and the last of all to the list.
  await page.evaluate(() => document.querySelector('#Eva [value="archive"]').focus());
  for (const name of ['Dora', 'Carl', 'Bea', 'Ana']) {
    await page.keyboard.press('Enter');
    await expect.poll(at).toBe(name + ' archive');
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-fui="swipe-list"]')).toBeFocused();
  await expect.poll(() => seen(page)).toEqual([]);
}

/** A server can answer late, refuse and fail. */
async function checkServer(tools) {
  const { page, expect } = tools;
  await open(tools);
  await page.evaluate(() => {
    window.answer = () => new Promise((yes, no) => Object.assign(window, { yes, no }));
    window.addEventListener('error', (event) => {
      heard.push('error ' + event.error?.message);
      event.preventDefault();
    });
  });
  const waiting = ['Ana', 'Bea data-acting data-pulled style', 'Carl', 'Dora', 'Eva'];
  const busy = page.locator('#Bea button[aria-busy="true"]');
  for (const say of ['no(new Error("down"))', 'yes(false)']) {
    await pull(page, 'Bea', -330);
    await expect(busy).toHaveAttribute('value', 'delete');
    expect(await seen(page), 'it waits').toEqual(waiting);
    await expect.poll(() => pulled(page, 'Bea'), 'out of sight').toBeLessThan(-430);
    await page.evaluate(say);
    await expect.poll(() => seen(page), 'and comes back').toEqual(names);
    await expect(busy).toHaveCount(0);
    await expect(page.locator('#Bea [aria-disabled]')).toHaveCount(0);
    const fault = say.startsWith('no') ? ['error down'] : [];
    expect(await heard(page)).toEqual(['Bea delete swipe true', ...fault]);
  }
  await pull(page, 'Bea', 300);
  await expect.poll(() => pulled(page, 'Bea'), 'one that stays is open until then').toBe(78);
  await page.evaluate(() => yes());
  await expect.poll(() => seen(page)).toEqual(names);

  // By keys it waits in the button, and then it is gone at once.
  const last = page.locator('#Bea [value="delete"]');
  await page.evaluate(() => {
    const once = window.answer;
    window.answer = (name) =>
      once().then(() => window.setRows?.((all) => all.filter((one) => one !== name)));
  });
  await page.locator('#Bea a').focus();
  await last.press('Enter');
  await expect(last).toHaveAttribute('aria-busy', 'true');
  await last.press('Enter');
  expect(await seen(page)).toEqual(['Ana', 'Bea data-acting', 'Carl', 'Dora', 'Eva']);
  await moves(page);
  await page.evaluate(() => yes());
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  expect(await moves(page)).toEqual([]);
  await expect(page.locator('#Carl [value="delete"]')).toBeFocused();
  expect(await heard(page), 'and is asked once').toEqual([
    'Bea star swipe false',
    'Bea delete press true',
  ]);

  // Refused at once.
  await page.evaluate(() => (window.answer = () => false));
  await pull(page, 'Carl', -330);
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  await expect(page.locator('#Carl')).toBeVisible();
  // In React the data decides.
  if (tools.mode === 'HTML') return;
  await page.evaluate(() => (window.answer = () => true));
  await pull(page, 'Carl', -330);
  await page.evaluate(() => pause(100));
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  await page.evaluate(() => {
    window.answer = () => {
      throw new Error('thrown');
    };
  });
  await heard(page);
  await pull(page, 'Carl', -330);
  await expect.poll(() => seen(page)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  expect(await heard(page)).toEqual(['Carl delete swipe true', 'error thrown']);
  expect(await page.evaluate(() => window.ref === list)).toBe(true);
}

/** Two fingers open a row and close it, and go no further. */
async function checkWheel(tools) {
  const { page, expect } = tools;
  await open(tools);
  await page.locator('#Bea').hover();
  const roll = async (by, times) => {
    for (let time = 0; time < times; time++) await page.mouse.wheel(by, 0);
  };
  await roll(40, 12);
  await expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  await page.evaluate(() => pause(200));
  await roll(40, 12);
  await page.evaluate(() => pause(200));
  expect(await pulled(page, 'Bea'), 'no further').toBe(-156);
  await roll(-40, 4);
  await expect.poll(() => seen(page)).toEqual(names);
  expect(await heard(page), 'and does nothing').toEqual([]);

  // A page that is busy in the middle of it hears the rest late. That is no second stroke.
  const late = await page.evaluate(async () => {
    await pause(200);
    const row = document.querySelector('#Bea');
    const turn = (deltaX, time) => {
      const event = new WheelEvent('wheel', { deltaX, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'timeStamp', { value: time });
      row.dispatchEvent(event);
    };
    for (const time of [1000, 1016, 1032, 1048]) turn(40, time);
    await pause(200);
    turn(40, 1300);
    for (const time of [2000, 2016, 2032, 2048]) turn(-40, time);
    await pause(200);
    turn(-40, 2064);
    turn(-40, 2080);
    return seen();
  });
  expect(late).toEqual(names);

  // Anything that scrolls closes it.
  await page.evaluate(() => (document.body.style.minBlockSize = '300vh'));
  await pull(page, 'Bea', -90);
  await expect.poll(() => pulled(page, 'Bea')).toBe(-156);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => seen(page)).toEqual(names);
}

/** The other way around, and with less motion. */
async function checkRtl(tools) {
  const { page, expect } = tools;
  await open(tools, { motion: 'reduce' });
  await page.evaluate(() => (document.documentElement.dir = 'rtl'));
  await pull(page, 'Bea', 90);
  expect(await pulled(page, 'Bea'), 'at once').toBe(156);
  await page.keyboard.press('Escape');
  expect(await seen(page)).toEqual(names);
  await page.locator('#Bea [value="star"]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#Bea [value="archive"]')).toBeFocused();
  await pull(page, 'Bea', 330);
  expect(await heard(page)).toEqual(['Bea delete swipe true']);
  expect(await seen(page), 'without a shadow').toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
  await page.evaluate(() => undo());
  await expect.poll(() => seen(page)).toEqual(names);
  expect(await moves(page)).toEqual([]);
}

/** A finger on a phone: to the side it pulls, up and down it scrolls. */
async function checkTouch({ page, mode, expect }) {
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 600 } });
  try {
    const phone = await context.newPage();
    await open(
      { page: phone, mode, origin: page.url(), expect },
      {
        style: 'main { inline-size: auto; padding: 8px } body { min-block-size: 300vh; margin: 0 }',
      },
    );
    const bar = phone.locator('#Bea [data-part="actions"]');
    await expect(bar).toHaveCSS('opacity', '0');
    await expect(phone.getByRole('button', { name: 'Delete' })).toHaveCount(5);
    const { x, y, width, height } = await phone.locator('#Bea').boundingBox();
    expect(height, 'a finger finds it').toBeGreaterThanOrEqual(44);
    // The words have the room of the buttons.
    expect(
      await phone.locator('#Bea [data-part="trailing"]').evaluate((one) => one.offsetWidth),
    ).toBeLessThan(60);
    // Only here a finger can move.
    if (!inChromium) return;
    const session = await context.newCDPSession(phone);
    const touch = (type, touchPoints) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const drag = async (from, to) => {
      await touch('touchStart', [from]);
      for (let step = 1; step <= 10; step++)
        await touch('touchMove', [
          {
            x: from.x + ((to.x - from.x) * step) / 10,
            y: from.y + ((to.y - from.y) * step) / 10,
          },
        ]);
      await phone.evaluate(() => pause(150));
      await touch('touchEnd', []);
    };
    const mid = { x: x + width / 2, y: y + height / 2 };
    // A second finger somewhere else does not take it out of the first one.
    await touch('touchStart', [{ x: mid.x + 60, y: mid.y, id: 1 }]);
    const first = (x) => ({ x: mid.x + x, y: mid.y, id: 1 });
    for (const x of [40, 20, 0, -40]) await touch('touchMove', [first(x)]);
    await touch('touchStart', [first(-40), { x: 20, y: 590, id: 2 }]);
    await phone.evaluate(() => pause(500));
    await touch('touchMove', [first(-60), { x: 20, y: 590, id: 2 }]);
    await expect.poll(() => pulled(phone, 'Bea')).toBeLessThan(-90);
    expect(await phone.evaluate(() => tiles('Bea'))).toHaveLength(3);
    await touch('touchCancel', []);
    await expect.poll(() => seen(phone)).toEqual(names);

    await drag({ x: mid.x + 60, y: mid.y }, { x: mid.x - 60, y: mid.y + 8 });
    await expect.poll(() => pulled(phone, 'Bea')).toBe(-156);
    const tile = phone.locator('#Bea > [data-part="tile"]', { hasText: 'Archive' });
    const area = await tile.evaluate((one) => {
      const { top, bottom, right } = one.getBoundingClientRect();
      const hits = [top + 2, bottom - 2].map(
        (y) => document.elementFromPoint(right - 100, y) === one,
      );
      return [bottom - top >= 44, ...hits];
    });
    expect(area).toEqual([true, true, true]);
    await phone.touchscreen.tap(x + width - 100, mid.y);
    await expect.poll(() => heard(phone)).toEqual(['Bea archive press true']);
    await expect.poll(() => seen(phone)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);

    await drag({ x: mid.x, y: mid.y + 140 }, { x: mid.x - 30, y: mid.y - 60 });
    expect(await phone.evaluate(() => scrollY), 'the page scrolls').toBeGreaterThan(80);
    expect(await seen(phone)).toEqual(['Ana', 'Carl', 'Dora', 'Eva']);
    expect(await heard(phone)).toEqual([]);
  } finally {
    await context.close();
  }
}

/** Rows that come later, other buttons, words of the page, and a list that is let go of. */
async function checkTidy({ page, expect }) {
  const list = `<ul data-fui="swipe-list" data-actions-label="Do with {name}">${rowOf('Ana')}${rowOf('Bea')}</ul>`;
  await openDocument(
    page,
    `<!doctype html><title>Scene</title><link rel="stylesheet" href="/forma/styles/index.css">
     <dialog data-fui="dialog" id="around"><div data-part="body">${list}</div></dialog>`,
  );
  await page.evaluate(listen);
  const before = await page.evaluate(() => window.list.outerHTML);
  await page.evaluate(async () => {
    const { enhance, whenReady } = await import('/forma/src/index.js');
    document.querySelector('#around').showModal();
    document.querySelector('#Ana [value="delete"]').focus();
    window.stopAll = enhance();
    await whenReady(window.list);
  });
  const bar = (name) => page.locator(`#${name} [data-part="actions"]`);
  await expect(bar('Ana')).toHaveAttribute('aria-label', 'Do with Ana');
  // The focus was there before the script.
  await page.evaluate(() => {
    window.ana = document.querySelector('#Ana');
    window.ana.remove();
  });
  await expect(page.locator('#Bea [value="delete"]')).toBeFocused();
  await page.evaluate(() => window.list.prepend(window.ana));
  await page.evaluate(() => (window.list.dataset.actionsLabel = 'More for {name}'));
  await expect(bar('Bea')).toHaveAttribute('aria-label', 'More for Bea');
  await page.evaluate(() => (window.list.dataset.actionsLabel = 'Do with {name}'));
  await page.evaluate((row) => window.list.insertAdjacentHTML('beforeend', row), rowOf('Carl'));
  await expect(bar('Carl')).toHaveAttribute('aria-label', 'Do with Carl');
  await page.evaluate(() => {
    document.querySelector('#Carl a').firstChild.data = 'Carla';
    document.querySelector('#Carl [value="star"]').remove();
  });
  await expect(bar('Carl')).toHaveAttribute('aria-label', 'Do with Carla');
  await expect(bar('Carl').locator('button').first()).toHaveAttribute('tabindex', '0');

  await still(page);
  await pull(page, 'Ana', -90);
  await expect.poll(() => pulled(page, 'Ana')).toBe(-156);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => seen())).toEqual(['Ana', 'Bea', 'Carl']);
  await expect(page.locator('#around'), 'the dialog stays').toHaveAttribute('open', '');
  await pull(page, 'Ana', -90);
  await page.evaluate(() => stopAll());
  await page.evaluate(() => document.querySelector('#Carl').remove());
  expect(await page.evaluate(() => window.list.outerHTML)).toBe(before);

  // Without a script the buttons stand beside what is at the end.
  await silent(page, `<ul data-fui="swipe-list">${rowOf('Ana')}</ul>`, async (tab) => {
    await expect(tab.locator('[data-part="actions"]')).toHaveCSS('opacity', '1');
    await expect(tab.locator('[data-part="trailing"]')).toHaveCSS('opacity', '1');
    await expect(tab.getByRole('button', { name: 'Delete' })).toBeVisible();
  });
}

export const fixture = ['swipe-list'];
export default {
  'swipe-list': async (tools) => {
    for (const check of [
      checkPull,
      checkFar,
      checkCatch,
      checkHand,
      checkChanges,
      checkKeys,
      checkServer,
      checkWheel,
      checkRtl,
      checkTouch,
    ])
      await check(tools);
    if (tools.mode !== 'HTML') return;
    await checkLists(tools);
    await checkTidy(tools);
  },
};
