import { openDocument } from '../behavior-fixture.mjs';
import { inChromium } from '../engine.mjs';
import { openForm } from './details.mjs';
import { silent } from './standards.mjs';

/*
  A button that has to be held: with a pointer, a key or a finger, or pressed twice by those who
  cannot. Whatever way it is, the page hears of one click. Short presses are made inside of the page,
  because on a busy machine one of Playwright can take as long as a hold.
*/

const scene = ({ more = '', props = '', words = 'Hold to delete', field = '' } = {}) => ({
  html: `<form>${field}<button type="button" data-fui="hold-button" data-duration="600" ${more}>${words}</button></form>`,
  jsx: `return <form>${field}<Forma.HoldButton duration={600} ${props}>${words}</Forma.HoldButton></form>;`,
});
const listen = () => {
  window.heard = [];
  document.addEventListener('click', ({ target, detail }) => {
    if (target.closest('form button')) heard.push(detail);
    else heard.push('outside');
  });
  document.addEventListener('submit', (event) => {
    event.preventDefault();
    heard.push(Object.fromEntries(new FormData(event.target, event.submitter)));
  });
  window.hand = (type, more) =>
    document
      .querySelector('form button')
      .dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, ...more }),
      );
  /** As fast as any person, and as VoiceOver does it: the pointer goes down and up in one moment. */
  window.tap = () => {
    hand('pointerdown');
    hand('pointerup');
    document
      .querySelector('form button')
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  };
  window.pause = (time) => new Promise((done) => setTimeout(done, time));
  window.level = () =>
    Number(getComputedStyle(document.querySelector('form button')).getPropertyValue('--_level'));
};
const heard = (page) => page.evaluate(() => heard.splice(0));
const open = async (tools, options, motion = 'reduce') => {
  await tools.page.emulateMedia({ reducedMotion: motion });
  await openForm(tools, scene(options), listen);
  const button = tools.page.locator('form button');
  await tools.expect(button).toHaveAttribute('data-state', 'ready');
  return button;
};
const deleted = {
  more: 'data-done-tick data-done-label="Deleted"',
  props: 'doneTick doneLabel="Deleted"',
};

async function checkPointer(tools) {
  const { page, expect } = tools;
  for (const motion of ['no-preference', 'reduce']) {
    const button = await open(tools, deleted, motion);
    await expect(button).toHaveAccessibleName('Hold to delete');
    const before = await button.boundingBox();
    await page.evaluate(() => {
      const [button] = document.forms[0].elements;
      window.times = [];
      window.levels = new Set();
      for (const type of ['pointerdown', 'click'])
        button.addEventListener(type, () => times.push(performance.now()));
      const look = () => {
        levels.add(level());
        requestAnimationFrame(look);
      };
      look();
    });
    await button.hover();
    await page.mouse.down();
    await expect(button).toHaveAccessibleName('Keep holding');
    await expect(button).toHaveAttribute('data-state', 'done');
    expect(await heard(page), 'one click').toEqual([1]);
    await page.mouse.up();
    await expect(button).toHaveAccessibleName('Deleted');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByRole('status')).toHaveText('Deleted');
    expect(await button.boundingBox(), 'its size never changes').toEqual(before);
    const { took, count } = await page.evaluate(() => ({
      took: times[1] - times[0],
      count: levels.size,
    }));
    expect(took, 'less motion takes as long').toBeGreaterThan(590);
    // The level jumps to a quarter more, and nothing slides.
    if (motion === 'reduce') expect(count).toBeLessThanOrEqual(6);
    // Another press while it says so is no answer to anything.
    await page.evaluate(() => tap());
    await expect(button, 'it ends by itself').toHaveAttribute('data-state', 'ready');
    await expect(button).not.toHaveAttribute('aria-disabled');
    expect(await heard(page), 'and letting go says nothing').toEqual([]);
  }
}

async function checkLettingGo(tools) {
  const { page, expect } = tools;
  const button = await open(
    tools,
    { more: 'data-duration="20000"', props: 'duration={20000}' },
    'no-preference',
  );
  if (tools.mode === 'HTML') await button.evaluate((el) => (el.dataset.duration = 20_000));
  const ways = {
    up: () => page.mouse.up(),
    off: () => page.mouse.move(2, 2),
    escape: () => page.keyboard.press('Escape'),
    window: () => page.evaluate(() => dispatchEvent(new Event('blur'))),
    cancel: () => page.evaluate(() => hand('pointercancel')),
  };
  for (const [name, letGo] of Object.entries(ways)) {
    await button.hover();
    await page.mouse.down();
    await expect(button).toHaveAttribute('data-state', 'holding');
    await page.evaluate(() => pause(300));
    await letGo();
    await expect(button, name).toHaveAttribute('data-state', 'ready');
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => level()), name).toBe(0);
  }
  await button.hover();
  await page.mouse.down({ button: 'right' });
  await expect(button, 'the other button of the mouse').toHaveAttribute('data-state', 'ready');
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('Escape');

  // Pressed again on the way back, it goes on from there. All in one task, so nothing gets between.
  const turned = await page.evaluate(async () => {
    hand('pointerdown');
    const [running] = document.forms[0].elements[0].getAnimations();
    running.currentTime = 10_000;
    const half = level();
    await pause(260);
    hand('pointerup');
    const start = level();
    hand('pointerdown');
    const again = level();
    hand('pointercancel');
    return [half, start, again];
  });
  for (const at of turned) expect(at).toBeCloseTo(0.5, 1);
  expect(await heard(page).then((all) => all.filter((one) => one !== 'outside'))).toEqual([]);
}

async function checkTwice(tools) {
  const { page, expect } = tools;
  const button = await open(tools);
  const presses = {
    'a short press': () => tap(),
    // Voice control, a switch and most screen readers.
    'a click without a hand': () => document.querySelector('form button').click(),
  };
  for (const [name, press] of Object.entries(presses)) {
    await page.evaluate(press);
    await expect(button, name).toHaveAccessibleName('Press again');
    await expect(page.getByRole('status')).toHaveText(/^Press again/);
    // A double click is one press.
    await page.evaluate(press);
    await expect(button, name).toHaveAttribute('data-state', 'again');
    expect(await heard(page), name).toEqual([]);
    await page.evaluate(() => pause(450));
    await page.evaluate(press);
    await expect(button, 'without a tick it is ready again').toHaveAttribute('data-went');
    expect(await heard(page), name).toEqual([1]);
    await page.evaluate(() => pause(450));
  }
  // Nobody came back.
  await page.evaluate(presses['a short press']);
  await expect(button).toHaveAttribute('data-state', 'again');
  await expect(button).toHaveAttribute('data-state', 'ready');
  await expect(button).toHaveAccessibleName('Hold to delete');
}

/** What a key does is there at once. Only the time to hold is what it is. */
async function checkKeys(tools) {
  const { page, expect } = tools;
  let button;
  for (const [key, options, state] of [
    ['Enter', deleted, 'done'],
    ['Space', undefined, 'ready'],
  ]) {
    button = await open(tools, options, 'no-preference');
    await button.focus();
    await page.keyboard.down(key);
    await expect(button).toHaveAttribute('data-state', 'holding');
    // The key repeats by itself.
    await page.keyboard.down(key);
    await expect(button).toHaveAttribute('data-state', state);
    const moves = await button.evaluate(
      (el) =>
        el.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running')
          .length,
    );
    expect(moves, 'a key moves nothing').toBe(0);
    await page.keyboard.up(key);
    expect(await heard(page), key).toEqual([0]);
    await expect(button).toBeFocused();
  }
  await page.evaluate(() => {
    const [button] = document.forms[0].elements;
    const key = (type) =>
      button.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true }));
    window.type = () => [key('keydown'), key('keyup')];
    type();
  });
  await expect(button).toHaveAccessibleName('Press again');
  expect(await page.evaluate(() => level()), 'back at once').toBe(0);
  await page.locator('#outside').focus();
  await expect(button, 'the focus has gone').toHaveAttribute('data-state', 'ready');
  await button.focus();
  const waits = await page.evaluate(() => {
    const waits = [];
    const own = window.setTimeout;
    window.setTimeout = (run, time, ...more) => (waits.push(time), own(run, time, ...more));
    type();
    window.setTimeout = own;
    return waits;
  });
  expect(waits, 'a key has more time for its second press').toContain(20_000);
  await page.evaluate(() => pause(450));
  await page.evaluate(() => type());
  expect(await heard(page)).toEqual([0]);

  // The key is still down when the page puts the focus somewhere else.
  await expect(button).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() =>
    document.forms[0].addEventListener('click', () => document.querySelector('#outside').focus()),
  );
  for (const key of ['Enter', 'Space']) {
    await button.focus();
    await page.keyboard.down(key);
    await expect(page.locator('#outside')).toBeFocused();
    await page.keyboard.down(key);
    await page.keyboard.up(key);
    expect(await heard(page), 'the next button is not pressed').toEqual([0]);
    await expect(button).toHaveAttribute('data-state', 'ready');
  }
  await page.locator('#outside').press('Enter');
  expect(await heard(page), 'but it is with a press of its own').toEqual(['outside']);
}

async function checkForm(tools) {
  const { page, expect } = tools;
  const field = '<input name="reason" aria-label="Reason" required />';
  const button = await open(tools, {
    field,
    words: 'Hold to send',
    more: 'type="submit" name="do" value="send" data-done-tick',
    props: 'type="submit" name="do" value="send" doneTick',
  });
  await button.evaluate((el) => (el.type = 'submit'));
  const press = () => page.evaluate(() => [tap(), pause(450).then(tap)][1]);
  await press();
  await expect(button).toHaveAttribute('data-went');
  expect(await heard(page), 'a mistake keeps the form here').toEqual([1]);
  await page.getByLabel('Reason').fill('moved away');
  await press();
  await expect.poll(() => page.evaluate(() => heard.length)).toBe(2);
  expect(await heard(page)).toEqual([1, { reason: 'moved away', do: 'send' }]);
  await expect(button, 'nobody knows yet whether it went well').not.toHaveAttribute(
    'aria-disabled',
  );
  // The browser presses the button of the form for a key in its field.
  await page.evaluate(() => pause(450));
  await page.getByLabel('Reason').press('Enter');
  await expect(button).toHaveAccessibleName('Press again');
  expect(await heard(page)).toEqual([]);
  await page.evaluate(() => pause(450));
  await page.getByLabel('Reason').press('Enter');
  await expect.poll(() => page.evaluate(() => heard.length)).toBe(2);
}

/** What could look like an answer and is none, and what the page does while it is held. */
async function checkAccidents(tools) {
  const { page, mode, expect } = tools;
  const type = 'type="submit"';
  const field = '<input name="reason" aria-label="Reason" />';
  let button = await open(tools, { field, more: type, props: type });
  await button.evaluate((el) => (el.type = 'submit'));
  // The click of a press comes long after it, when the page has a lot to do in between.
  await page.evaluate(() => {
    const work = () => {
      const end = performance.now() + 500;
      while (performance.now() < end);
    };
    document.addEventListener('pointerup', work, { once: true });
  });
  await button.hover();
  await page.mouse.down();
  await page.mouse.up();
  await page.evaluate(() => pause(500));
  expect(await heard(page), 'one press on a busy page').toEqual([]);
  await expect(button).toHaveAttribute('data-state', 'ready');

  // The key of a field repeats, which is one press.
  await page.getByLabel('Reason').focus();
  await page.keyboard.down('Enter');
  await expect(button).toHaveAttribute('data-state', 'again');
  await page.evaluate(() => pause(500));
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  expect(await heard(page), 'a key that stays down in a field').toEqual([]);

  // Safari takes the focus away from a button that a mouse presses.
  button = await open(tools);
  await button.focus();
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveAttribute('data-went');
  await page.mouse.up();
  expect(await heard(page), 'held with the focus on it').toEqual([1]);

  // The page puts it somewhere else, and the pointer goes up over what is there now.
  await page.evaluate(() => pause(450));
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveAttribute('data-state', 'holding');
  await button.evaluate((el) => {
    el.style.cssText = 'position: fixed; inset: auto 0 0 auto';
    el.form.append(el);
  });
  await page.mouse.up();
  await expect(button).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => pause(700));
  expect((await heard(page)).filter((one) => one !== 'outside')).toEqual([]);

  // The page says for itself that it is off from now on.
  button = await open(tools, {
    ...deleted,
    props:
      deleted.props + ' onClick={({ currentTarget }) => (currentTarget.ariaDisabled = "true")}',
  });
  if (mode === 'HTML')
    await button.evaluate((el) => el.addEventListener('click', () => (el.ariaDisabled = 'true')));
  const twice = () => page.evaluate(() => [tap(), pause(450).then(tap)][1]);
  await twice();
  await expect(button).toHaveAttribute('data-state', 'done');
  await expect(button).toHaveAttribute('data-state', 'ready');
  await expect(button, 'it stays off').toHaveAttribute('aria-disabled', 'true');

  // No tick for what did not happen.
  button = await open(tools, {
    ...deleted,
    props: deleted.props + ' onClick={() => { throw new Error("Offline"); }}',
  });
  await page.evaluate((mode) => {
    addEventListener('error', (event) => event.preventDefault());
    const fail = () => {
      throw new Error('Offline');
    };
    if (mode === 'HTML') document.forms[0].elements[0].addEventListener('click', fail);
  }, mode);
  await twice();
  await expect(button).toHaveAttribute('data-went');
  await expect(button).not.toHaveAttribute('data-tick');
  if (mode === 'HTML') return;

  // The page says that nothing is busy. The tick still waits for the promise.
  button = await open(tools, {
    props:
      'doneTick loading={false} onClick={() => new Promise((done) => Object.assign(window, { done }))}',
  });
  await twice();
  await expect(button).toHaveAttribute('data-went');
  await expect(button).not.toHaveAttribute('data-tick');
  await page.evaluate(() => done());
  await expect(button).toHaveAttribute('data-state', 'done');
}

async function checkWork(tools) {
  const { page, mode, expect } = tools;
  const button = await open(tools, {
    more: 'data-busy="auto" data-done-tick="stay"',
    props:
      'doneTick="stay" onClick={() => new Promise((done, fail) => Object.assign(window, { done, fail }))}',
  });
  await page.evaluate(() => {
    window.failed = [];
    for (const type of ['error', 'unhandledrejection'])
      addEventListener(type, (event) => {
        event.preventDefault();
        failed.push(type);
      });
    document.addEventListener('fui:action', ({ detail }) =>
      detail.waitUntil(new Promise((done, fail) => Object.assign(window, { done, fail }))),
    );
  });
  const press = async () => {
    await button.focus();
    await page.keyboard.down('Enter');
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.up('Enter');
  };
  await press();
  await expect(button).toHaveAttribute('data-state', 'busy');
  await expect(button, 'it is still the same button').toHaveAccessibleName('Hold to delete');
  await page.evaluate(() => [tap(), document.querySelector('form button').click()][2]);
  expect(await heard(page), 'nobody presses it now').toEqual([0]);
  await page.evaluate(() => fail(new Error('Offline')));
  await expect(button, 'it did not work').toHaveAttribute('data-state', 'ready');
  await expect(button).toBeFocused();
  await press();
  await page.evaluate(() => done());
  await expect(button).toHaveAccessibleName('Done');
  await expect(button).not.toHaveAttribute('aria-busy');
  await expect(button).toBeFocused();
  // Longer than the words of another one stay.
  await page.evaluate(() => pause(4500));
  await expect(button, 'until the page takes it away').toHaveAttribute('data-state', 'done');
  await button.evaluate((el) => el.removeAttribute('data-done-tick'));
  await expect(button).toHaveAttribute('data-state', 'ready');
  await expect(button).not.toHaveAttribute('aria-disabled');

  // The page says itself what it is.
  await button.evaluate((el) => (el.ariaBusy = 'true'));
  await expect(button).toHaveAttribute('data-state', 'busy');
  await button.evaluate((el) => (el.ariaBusy = null));
  await expect(button).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => hand('pointerdown'));
  await expect(button).toHaveAttribute('data-state', 'holding');
  await button.evaluate((el) => (el.disabled = true));
  await expect(button, 'switched off while it is held').toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => [tap(), hand('pointerdown')][2]);
  await expect(button).toHaveAttribute('data-state', 'ready');
  if (mode === 'HTML') expect(await page.evaluate(() => failed)).toEqual(['error']);
}

/** The ring with an icon alone says its words in a hint, and the level starts where reading does. */
async function checkLooks(tools) {
  const { page, mode, expect } = tools;
  const icon = '<span data-fui="icon" data-icon="trash-2" aria-hidden="true"></span>';
  const button = await open(tools, {
    words: mode === 'HTML' ? icon : '<Forma.Icon name="trash-2" />',
    more: 'data-icon-only aria-label="Hold to delete"',
    props: 'iconOnly aria-label="Hold to delete"',
  });
  await expect(button).toHaveAccessibleName('Hold to delete');
  await expect(button.locator('[data-part="plate"] [data-icon="trash-2"]')).toBeVisible();
  await page.evaluate(() => tap());
  await expect(page.getByText('Press again').filter({ visible: true }).last()).toBeVisible();
  const { width, height } = await button.boundingBox();
  expect(width).toBe(height);

  const wide = await open(tools, { more: 'data-size="sm"', props: 'size="sm"' }, 'no-preference');
  for (const [direction, edge] of [
    ['ltr', /^inset\(0px (?!0)\S+ 0px 0px\)$/],
    ['rtl', /^inset\(0px 0px 0px (?!0)\S+\)$/],
  ]) {
    await page.evaluate((direction) => (document.documentElement.dir = direction), direction);
    await page.evaluate(() => hand('pointerdown'));
    const clip = await wide
      .locator('[data-part="fill"]')
      .evaluate((el) => getComputedStyle(el).clipPath);
    expect(clip.replaceAll('0%', '0px'), direction).toMatch(edge);
    await page.evaluate(() => hand('pointercancel'));
  }
}

/** In the places that lay out the buttons in them it gets the room that a button gets. */
async function checkPlaces({ page, expect }) {
  const { width, height } = page.viewportSize();
  const button = (kind, id, words = 'Hold to delete everything') =>
    `<button type="button" data-fui="${kind}" id="${id}">${words}</button>`;
  const row = (id) =>
    `<tr><th scope="row">Issue</th><td data-part="actions">${button('hold-button', id)}</td></tr>`;
  const footer = (kind, id) =>
    `<div data-fui="${kind}"><dialog data-fui="dialog" id="${id}" aria-label="Delete?">
       <div data-part="footer">${button('button', id + '-no', 'Cancel')}
         ${button('hold-button', id + '-yes', 'Hold to delete')}</div></dialog></div>`;
  await page.setViewportSize({ width: 390, height: 700 });
  await openDocument(
    page,
    `<!doctype html><title>Scene</title><link rel="stylesheet" href="/forma/styles/index.css">
     ${button('hold-button', 'free')}<table data-fui="table"><tbody>${row('cell')}</tbody></table>
     <div style="display: flex"><p>${'Nobody can bring it back. '.repeat(9)}</p>
       ${button('hold-button', 'tight')}</div>
     ${footer('dialog-group', 'plain')}${footer('alert-dialog', 'alert')}`,
  );
  await page.evaluate(async () => {
    const { enhance } = await import('/forma/src/index.js');
    enhance();
  });
  for (const id of ['free', 'cell', 'tight'])
    await expect(page.locator('#' + id)).toHaveAttribute('data-state', 'ready');
  const wide = (id) => page.locator('#' + id).evaluate((el) => el.getBoundingClientRect().width);
  expect(await wide('cell'), 'in a row of a table').toBeCloseTo(await wide('free'), 0);
  const room = await page.locator('#tight').evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(el.querySelector('[data-when="ready"]'));
    return el.getBoundingClientRect().right - words.getBoundingClientRect().right;
  });
  expect(room, 'the words keep off the edge').toBeGreaterThan(8);
  const grow = await page
    .locator('[data-part="footer"] > *')
    .evaluateAll((all) => all.map((one) => getComputedStyle(one).flexGrow));
  expect(grow, 'on a phone the buttons of a dialog share the row').toEqual(['1', '1', '1', '1']);
  await page.setViewportSize({ width, height });
}

/** Before the script nothing gets through, and after it the page is as it was. */
async function checkTidy({ page, expect }) {
  const words = 'Hold to <b id="what">delete</b>';
  const button = `<button type="button" data-fui="hold-button" data-tone="danger">${words}</button>`;
  await openDocument(
    page,
    `<!doctype html><title>Scene</title><link rel="stylesheet" href="/forma/styles/index.css">
     <form>${button}</form>`,
  );
  // At once, so its code is still on its way.
  const early = await page.evaluate(async () => {
    const { enhance } = await import('/forma/src/index.js');
    const heard = [];
    const [button] = document.forms[0].elements;
    button.addEventListener('click', () => heard.push('click'));
    window.stopAll = enhance();
    button.click();
    return [button.dataset.state, heard];
  });
  expect(early, 'nothing gets through before it can ask').toEqual([undefined, []]);
  const hold = page.locator('form button');
  await expect(hold).toHaveAttribute('data-state', 'ready');
  expect(await page.locator('#what').count(), 'no id is there twice').toBe(1);
  // The words can change at any time.
  await page.evaluate(() => {
    document.querySelector('#what').textContent = 'keep';
    document
      .querySelector('form button')
      .dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true }));
  });
  await expect(hold.locator('[data-part="fill"] [data-when="ready"]')).toHaveText('Hold to keep');
  const left = await page.evaluate(() => {
    stopAll();
    return document.querySelector('form').innerHTML;
  });
  expect(left).toBe(button.replace('>delete<', '>keep<'));

  await silent(
    page,
    `<form action="/forma/LICENSE">${button.replace('"button"', '"submit"')}</form>`,
    async (tab) => {
      const at = tab.url();
      await tab.locator('button').click();
      await tab.waitForURL((url) => url.href !== at);
    },
  );
}

async function checkTouch({ page, mode, expect }) {
  const context = await page
    .context()
    .browser()
    .newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 700 } });
  try {
    const phone = await context.newPage();
    const tools = { page: phone, mode, origin: page.url(), expect };
    const button = await open(tools, {
      more: 'data-size="sm" data-done-tick',
      props: 'size="sm" doneTick',
    });
    const missed = await button.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const reach = (dy) =>
        el.contains(document.elementFromPoint(x + width / 2, y + height / 2 + dy));
      return [-21, 21].filter((dy) => !reach(dy));
    });
    expect(missed, 'a finger finds it').toEqual([]);
    await button.tap();
    await expect(button).not.toHaveAttribute('data-state', 'ready');
    await expect(button).toHaveAttribute('data-state', 'ready');
    await heard(phone);
    // Only here a finger can stay down.
    if (!inChromium) return;
    const { x, y } = await button.boundingBox();
    const session = await context.newCDPSession(phone);
    const touch = (type, touchPoints) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const at = { x: x + 20, y: y + 12 };
    await touch('touchStart', [at]);
    await expect(button).toHaveAttribute('data-state', 'holding');
    await expect(button).toHaveAttribute('data-touch');
    // What the page shows after the click is under the finger that is still there.
    await phone.evaluate(() => {
      const { style } = document.querySelector('#outside');
      const cover = () => (style.cssText = 'position: fixed; inset: 0; z-index: 9');
      document.forms[0].addEventListener('click', cover, { once: true });
    });
    await expect(button).toHaveAttribute('data-state', 'done');
    await touch('touchEnd', []);
    await phone.evaluate(() => pause(500));
    expect(await heard(phone), 'and lifting it presses nothing').toEqual([1]);
    await phone.evaluate(() => (document.querySelector('#outside').style.cssText = ''));
    await expect(button).toHaveAttribute('data-state', 'ready');
    await touch('touchStart', [at]);
    await expect(button).toHaveAttribute('data-state', 'holding');
    await touch('touchMove', [{ x: at.x, y: at.y + 200 }]);
    await expect(button, 'the finger slid off').toHaveAttribute('data-state', 'ready');
    await touch('touchEnd', []);
    expect(await heard(phone)).toEqual([]);
  } finally {
    await context.close();
  }
}

export const fixture = ['hold-button'];
export default {
  'hold-button': async (tools) => {
    for (const check of [
      checkPointer,
      checkLettingGo,
      checkTwice,
      checkKeys,
      checkForm,
      checkAccidents,
      checkWork,
      checkLooks,
      checkTouch,
    ])
      await check(tools);
    if (tools.mode === 'HTML') {
      await checkPlaces(tools);
      await checkTidy(tools);
    }
  },
};
