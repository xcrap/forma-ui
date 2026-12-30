import { mount, said } from './react.mjs';
import { inWebKit, plain } from './standards.mjs';

/*
  Safari takes a dialog or a popover away as it closes. A sheet is out of the window by then there,
  whoever closes it. Only a key has it gone at once, as everywhere. The motion lasts a minute where
  something has to happen on the way.
*/
const words = '<p>Everything that was sent this week.</p><p>And the week before.</p>';
const close =
  '<button data-fui="button" type="button" value="shut" data-dialog-close data-popover-close>Close</button>';
const sheet = (id, more = '') =>
  `<button data-fui="button" type="button" data-dialog-open="${id}">Open ${id}</button>
   <dialog data-fui="dialog" data-layout="sheet" data-side="bottom" closedby="any" id="${id}" aria-label="${id}">
     ${words}<form method="dialog"><button data-fui="button" value="saved">Save</button></form>${more}${close}
   </dialog>`;
const panel = `<div data-fui="popover" data-narrow="sheet" id="root">
    <button data-fui="button" type="button" popovertarget="one">Open one</button>
    <div popover id="one" data-part="surface">${words}${close}</div>
  </div><dialog data-fui="dialog" id="other" aria-label="Other">Other</dialog>`;
const modal = `<div data-fui="popover" data-narrow="sheet" id="root">
    <button data-fui="button" type="button" command="show-modal" commandfor="one">Open one</button>
    <dialog id="one" data-part="surface" closedby="any" aria-label="Reports">${words}${close}</dialog>
  </div>`;

/** Notes what is asked and why, and whether the surface is still in the window when it closes. */
const follow = (page, selector = 'dialog, [popover]') =>
  page.evaluate((selector) => {
    const surface = document.querySelector(selector);
    window.seen = [];
    document.addEventListener('fui:before-open-change', ({ detail }) => {
      if (!detail.open) seen.push('asked ' + detail.reason);
    });
    document.addEventListener('fui:open-change', ({ detail }) => {
      if (!detail.open) seen.push('closed ' + detail.reason);
    });
    // Heard before the library, which has it out of sight at once after a key.
    const place = ({ target, newState }) => {
      if (target !== surface || newState !== 'closed') return;
      const { top } = surface.getBoundingClientRect();
      seen.push(top > innerHeight - 1 ? 'out' : 'in sight');
    };
    document.addEventListener('beforetoggle', place, true);
  }, selector);
/** Everything since the last time, once it has all come. */
async function saw(page, expect, list, message) {
  await expect.poll(() => page.evaluate(() => window.seen), message).toEqual(list);
  await forget(page);
}
const forget = (page) => page.evaluate(() => void (window.seen.length = 0));
/** Only the sheet itself, because buttons move under a press too. */
const pace = (surface, time) =>
  surface.evaluate(({ style }, time) => style.setProperty('--fui-motion-duration', time), time);
/** What a key closes does not move. */
const placeFor = (reason) => (reason === 'escape' ? 'in sight' : 'out');
const arrived = (surface) =>
  surface.evaluate((element) =>
    Promise.all(element.getAnimations().map(({ finished }) => finished.catch(() => {}))),
  );
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const outside = (page) => page.mouse.click(330, 300);
const ways = {
  close: (page) => press(page, 'Close'),
  escape: (page) => page.keyboard.press('Escape'),
  outside,
};

/** Opens it, closes it in each way, and looks at what is left of that. */
async function leaves(page, expect, ways, unasked = []) {
  const surface = page.locator('#one');
  const opener = page.getByRole('button', { name: 'Open one', includeHidden: true });
  for (const [reason, act] of Object.entries(ways)) {
    await opener.click();
    // A controlled dialog can still be waiting for React when the click returns.
    await expect(surface).toBeInViewport({ ratio: 0.99 });
    await arrived(surface);
    await act(page);
    await expect(surface, reason).toBeHidden();
    const asked = unasked.includes(reason) ? [] : ['asked ' + reason];
    await saw(page, expect, [...asked, placeFor(reason), 'closed ' + reason]);
    await expect(surface).not.toHaveAttribute('data-leaving');
    await expect(opener, 'the focus after ' + reason).toBeFocused();
  }
}

/** Somebody who asks twice cannot wait, and a page that opens it again gets it back. */
async function changesItsMind(page, expect) {
  const surface = page.locator('#one');
  const open = async () => {
    await pace(surface, '');
    await press(page, 'Open one');
    await arrived(surface);
    await pace(surface, '60s');
  };
  await open();
  await press(page, 'Close');
  await expect(surface).toHaveAttribute('data-leaving');
  // Not with the time that it takes to open, which would be over by now on a busy computer.
  await expect(surface, 'the time to leave').toHaveCSS('transition-duration', /^60s/);
  await expect(surface, 'still on its way').toBeVisible();
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await saw(page, expect, ['asked close', 'in sight', 'closed close']);

  await open();
  await press(page, 'Close');
  await expect(surface).toHaveAttribute('data-leaving');
  await surface.evaluate((element) =>
    (element.closest('#root') ?? element).dispatchEvent(
      new CustomEvent('fui:set-open', { detail: { open: true } }),
    ),
  );
  await expect(surface).not.toHaveAttribute('data-leaving');
  await pace(surface, '');
  await arrived(surface);
  await expect(surface).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await saw(page, expect, ['asked close', 'asked escape', 'in sight', 'closed escape']);
  // So it is with a key on its own button.
  await press(page, 'Open one');
  await arrived(surface);
  await surface.getByRole('button', { name: 'Close' }).press('Enter');
  await saw(page, expect, ['asked close', 'in sight', 'closed close']);
}

const scene = `
  const [open, setOpen] = useState(false);
  const say = (name, next, { reason }) => next || said.push(name + ' ' + reason);
  return <>
    <Dialog title="Reports" layout="sheet" side="bottom" open={open} trigger="Open one" id="one"
      onOpenChange={(next, why) => { say('dialog', next, why); setOpen(next); }}>
      <Button type="button" onClick={() => setOpen(false)}>Done</Button>
    </Dialog>
    <Popover narrow="sheet" trigger="Filters" onOpenChange={(next, why) => say('popover', next, why)}>
      <p>Only what is new</p>
    </Popover>
  </>;`;

/** An earlier request can expire while the page is answering a second Escape. */
async function consecutiveKeys(page, expect) {
  await plain(page, sheet('one'));
  await press(page, 'Open one');
  const surface = page.locator('#one');
  await expect(surface).toBeVisible();
  await surface.evaluate((element) => {
    window.requests = [];
    element.addEventListener('fui:before-open-change', (event) => {
      window.requests.push(event.detail.reason);
      event.preventDefault();
    });
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(60_000);
  await page.keyboard.press('Escape');
  await page.clock.fastForward(700);
  await page.keyboard.press('Escape');
  await page.clock.fastForward(400);
  const result = await surface.evaluate((element) => {
    const detail = { open: false, reason: 'escape' };
    element.dispatchEvent(new CustomEvent('fui:set-open', { detail }));
    return {
      requests: window.requests,
      open: element.open,
      instant: element.hasAttribute('data-instant'),
    };
  });
  await page.clock.resume();
  expect(result).toEqual({ requests: ['escape', 'escape'], open: false, instant: true });
}

/** A page that decides by itself answers a task after the key, while that is still down. */
async function answersLate(page, expect, name, selector) {
  const surface = page.locator(selector);
  const opener = page.getByRole('button', { name, exact: true, includeHidden: true });
  for (const [act, isInstant] of [
    [() => opener.press('Enter', { delay: 90 }), true],
    [() => page.keyboard.press('Escape', { delay: 90 }), true],
    [() => opener.click(), false],
    [() => outside(page), false],
  ]) {
    const wasOpen = await surface.isVisible();
    await act();
    await expect(surface).toBeVisible({ visible: !wasOpen });
    await expect(surface).toHaveJSProperty('dataset.instant', isInstant ? '' : undefined);
    await arrived(surface);
  }
}

/** What somebody has closed is closed, also while it can still be seen. */
async function isOver(page, expect) {
  const surface = page.locator('#one');
  const save = surface.getByRole('button', { name: 'Save' });
  await press(page, 'Open one');
  await arrived(surface);
  await page.evaluate(() => {
    window.pressed = 0;
    const [button] = document.querySelectorAll('#one form button, #one [data-popover-close]');
    button.addEventListener('click', () => window.pressed++);
  });
  // So slow that the button is still under the pointer when that comes down again.
  await pace(surface, '60s');
  const button = (await save.count()) ? save : surface.getByRole('button', { name: 'Close' });
  const { x, y, width, height } = await button.boundingBox();
  for (let count = 0; count < 2; count++) await page.mouse.click(x + width / 2, y + height / 2);
  await expect(surface).toHaveAttribute('data-leaving');
  expect(await page.evaluate(() => window.pressed), 'pressed twice').toBe(1);
  await page.keyboard.press('Escape');
  await expect(surface).toBeHidden();
  await pace(surface, '');
  await forget(page);
}

/** A page can refuse with the event of the browser, and listen for that after the library does. */
async function canRefuse(page, expect) {
  const surface = page.locator('#one');
  await press(page, 'Open one');
  await arrived(surface);
  await surface.evaluate((element) => {
    window.refused = 0;
    window.refuse = (event) => {
      event.preventDefault();
      window.refused++;
    };
    element.addEventListener('cancel', window.refuse);
  });
  await outside(page);
  await expect.poll(() => page.evaluate(() => window.refused)).toBe(1);
  await expect(surface).not.toHaveAttribute('data-leaving');
  await expect(surface).toHaveJSProperty('open', true);
  await surface.evaluate((element) => element.removeEventListener('cancel', window.refuse));
  await outside(page);
  await expect(surface).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.seen.at(-1))).toBe('closed outside');
  await forget(page);
}

const steps = `
  const [step, go] = useState(0);
  return <>
    <Button type="button" onClick={() => go(1)}>Start</Button>
    <Dialog title="First" layout="sheet" open={step === 1} onOpenChange={() => go(0)}>
      <Button type="button" onClick={() => go(2)}>Next</Button>
    </Dialog>
    <Dialog title="Second" layout="sheet" open={step === 2} onOpenChange={() => go(0)}>
      <Input aria-label="Name" />
      <Button type="button" onClick={() => go(1)}>Back</Button>
    </Dialog>
  </>;`;

/** One sheet takes the place of another, which closes a moment later and leaves the focus alone. */
async function takesTurns(page, expect) {
  await mount({ page }, steps);
  const field = page.getByRole('textbox', { name: 'Name' });
  const [first, second] = [page.locator('dialog').first(), page.locator('dialog').last()];
  await press(page, 'Start');
  for (const isBack of [false, true]) {
    if (isBack) {
      await press(page, 'Back');
      await expect(second).toBeHidden();
    }
    await arrived(first);
    await press(page, 'Next');
    await expect(first).toBeHidden();
    await expect(field, isBack ? 'once more' : 'the first time').toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(second).toBeHidden();
  await expect(page.getByRole('button', { name: 'Start' })).toBeFocused();
}

/** The page goes out of sight before the sheet does. When it is back, that stays closed. */
async function staysClosed(page, expect) {
  await mount(
    { page },
    `const [away, setAway] = useState(false);
     window.go = (next) => change(() => setAway(next));
     return keep(away,
       <Dialog title="Menu" layout="sheet" trigger="Menu" id="one"
         onOpenChange={(open, { reason }) => said.push(open + ' ' + reason)}>
         <DialogClose>Orders</DialogClose>
       </Dialog>);`,
    `import { Activity } from 'react';
     const keep = (away, page) => <Activity mode={away ? 'hidden' : 'visible'}>{page}</Activity>;`,
  );
  const surface = page.locator('#one');
  await press(page, 'Menu');
  await arrived(surface);
  await pace(surface, '60s');
  await press(page, 'Orders');
  await expect(surface).toHaveAttribute('data-leaving');
  await page.evaluate(() => window.go(true));
  await expect(surface).toHaveJSProperty('open', false);
  await page.evaluate(() => window.go(false));
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  await expect(surface).toHaveJSProperty('open', false);
  expect(await said(page)).toEqual(['true trigger', 'false close']);
}

/** The page closes a dialog and not the one inside it, which can still be seen and used. */
async function keepsInner(page, expect) {
  await mount(
    { page },
    `const [open, setOpen] = useState(true);
     return <Dialog title="Order" open={open} onOpenChange={setOpen} id="outer">
       <Dialog title="Discount" trigger="Discount" id="inner">
         <Button type="button" onClick={() => setOpen(false)}>Save the order</Button>
       </Dialog>
     </Dialog>;`,
  );
  const [outer, inner] = [page.locator('#outer'), page.locator('#inner')];
  await press(page, 'Discount');
  await press(page, 'Save the order');
  await expect(outer).toHaveJSProperty('open', false);
  await arrived(outer);
  await expect(inner).toBeInViewport({ ratio: 0.99 });
  await inner.getByRole('button', { name: 'Close dialog' }).click();
  await expect(inner).toBeHidden();
  await expect(outer).toBeHidden();
}

export const fixture = true;
export default {
  dialog: async ({ page, mode, expect }) => {
    if (mode === 'React') {
      await keepsInner(page, expect);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await mount({ page }, scene);
      await answersLate(page, expect, 'Open one', '#one');
    }
    await inWebKit(page, async (page, origin) => {
      await page.setViewportSize({ width: 390, height: 780 });
      if (mode === 'React') {
        await page.goto(origin + '/__fixture');
        await mount({ page }, scene);
        await answersLate(page, expect, 'Open one', '#one');
        await page.evaluate(() => (window.said.length = 0));
        await follow(page);
        await leaves(page, expect, { escape: ways.escape, outside });
        // The page closes it by itself, and nobody asks.
        await press(page, 'Open one');
        await arrived(page.locator('#one'));
        await press(page, 'Done');
        await saw(page, expect, ['out', 'closed undefined']);
        expect(await said(page)).toEqual(['dialog escape', 'dialog outside']);
        await takesTurns(page, expect);
        return staysClosed(page, expect);
      }
      await plain(page, sheet('one', sheet('two')), { origin });
      await follow(page);
      const one = page.locator('#one');
      await leaves(page, expect, ways);
      const value = () => one.evaluate((element) => element.returnValue);
      await leaves(page, expect, { close: ways.close });
      expect(await value()).toBe('shut');
      await leaves(page, expect, { close: () => press(page, 'Save') });
      expect(await value(), 'the value of a form').toBe('saved');
      // Only the browser knows the value that a script brings along.
      await press(page, 'Open one');
      await one.evaluate((element) => element.requestClose('mine'));
      await expect(one).toBeHidden();
      expect(await value()).toBe('mine');
      await expect.poll(() => page.evaluate(() => window.seen.at(-1))).toMatch(/^closed/);
      await forget(page);
      await changesItsMind(page, expect);
      await isOver(page, expect);
      await canRefuse(page, expect);

      // What it covers comes back while it leaves, and so does a message for the page.
      await press(page, 'Open one');
      await press(page, 'Open two');
      await expect(one).toHaveAttribute('data-behind', 'sheet');
      const two = page.locator('#two');
      await arrived(two);
      await pace(two, '60s');
      await two.getByRole('button', { name: 'Close' }).click();
      await expect(two).toHaveAttribute('data-leaving');
      await expect(one).not.toHaveAttribute('data-behind');
      await page.keyboard.press('Escape');
      await expect(two).toBeHidden();
      await expect(one).toBeInViewport({ ratio: 0.99 });
      await pace(one, '60s');
      await one.getByRole('button', { name: 'Close' }).click();
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        notify('Saved', { duration: 600_000 });
      });
      await expect(page.locator('[data-fui="toast"]')).toHaveText(/Saved/);
      await expect(one, 'on its way').toHaveAttribute('data-leaving');
      await expect(page.locator('dialog [data-fui="toast"]')).toHaveCount(0);
      await expect(page.locator('body > [data-part="speaker"]')).toHaveText('Saved');
      await page.keyboard.press('Escape');
      await pace(one, '');

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(one).toBeHidden();
      await expect.poll(() => page.evaluate(() => window.seen.at(-1))).toMatch(/^closed/);
      await forget(page);
      await press(page, 'Open one');
      await press(page, 'Close');
      await saw(page, expect, ['asked close', 'in sight', 'closed close'], 'less motion');
    });
    if (mode === 'HTML') await consecutiveKeys(page, expect);
  },

  popover: ({ page, mode, expect }) =>
    inWebKit(page, async (page, origin) => {
      await page.setViewportSize({ width: 390, height: 780 });
      if (mode === 'React') {
        await page.goto(origin + '/__fixture');
        const root = await mount({ page }, scene);
        const surface = root.locator('[popover]');
        await follow(page, '[popover]');
        const trigger = () => press(page, 'Filters');
        for (const [reason, act] of Object.entries({ outside, escape: ways.escape, trigger })) {
          await press(page, 'Filters');
          await arrived(surface);
          await act(page);
          await expect(surface).toBeHidden();
          await expect
            .poll(() => page.evaluate(() => window.seen), 'its motion')
            .toContain(placeFor(reason));
          await forget(page);
        }
        return expect
          .poll(() => said(page))
          .toEqual(['popover outside', 'popover escape', 'popover trigger']);
      }
      await plain(page, modal, { origin });
      await follow(page);
      await leaves(page, expect, ways);
      await changesItsMind(page, expect);
      await isOver(page, expect);

      await plain(page, panel, { origin });
      await follow(page);
      const surface = page.locator('#one');
      const trigger = () => press(page, 'Open one');
      // The browser asks nobody about a press outside.
      await leaves(page, expect, { ...ways, trigger }, ['outside']);
      await changesItsMind(page, expect);
      await isOver(page, expect);
      await expect(surface, 'as the page wrote it').toHaveJSProperty('popover', 'auto');
      // A finger that scrolls the page has not tapped it.
      await trigger();
      await page.evaluate(() => {
        for (const type of ['pointerdown', 'pointercancel', 'pointerup'])
          document.body.dispatchEvent(new PointerEvent(type, { bubbles: true }));
      });
      await expect(surface).toBeVisible();
      await expect(surface).not.toHaveAttribute('data-leaving');
      // Another one that opens takes its place, as the browser has it.
      await page.evaluate(() => document.querySelector('#other').showModal());
      await expect(surface).toBeHidden();
    }),
};
