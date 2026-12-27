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

export const fixture = true;
export default {
  dialog: async ({ page, mode, expect }) => {
    if (mode === 'React') {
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
        return expect(await said(page)).toEqual(['dialog escape', 'dialog outside']);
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

      await plain(page, panel, { origin });
      await follow(page);
      const surface = page.locator('#one');
      const trigger = () => press(page, 'Open one');
      // The browser asks nobody about a press outside.
      await leaves(page, expect, { ...ways, trigger }, ['outside']);
      await changesItsMind(page, expect);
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
