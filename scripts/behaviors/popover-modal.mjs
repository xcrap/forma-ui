import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { mount as mountMarkup } from './pickers.mjs';
import { exitOf, glide, noteExit, swipe } from './control-surfaces.mjs';
import { mount, said } from './react.mjs';

const scene = `
  const [open, setOpen] = useState(false);
  window.show = next => change(() => setOpen(next));
  return <>
    <Button id="behind" onClick={() => said.push('behind')}>Another action</Button>
    <Popover modal narrow="sheet" triggerAsChild
      trigger={<Button id="invoker" onClick={() => said.push('button')}>Reports</Button>}
      open={open} onOpenChange={(next, { reason }) => {
        said.push(reason);
        if (!window.refuse) setOpen(next);
      }}>
      <Input aria-label="Name" />
      <Button disabled>Unavailable</Button>
      <Button data-popover-close="">Done</Button>
    </Popover>
  </>;`;

async function pressOutside(page, expect, touch) {
  const panel = page.getByRole('dialog', { name: 'Reports' });
  const button = page.locator('#invoker');
  const behind = page.locator('#behind');
  const { x, y, width, height } = await behind.boundingBox();
  const press = () =>
    touch
      ? page.touchscreen.tap(x + width / 2, y + height / 2)
      : page.mouse.click(x + width / 2, y + height / 2);
  await button[touch ? 'tap' : 'click']();
  await expect(panel).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('textbox')).toBeFocused();
  if (touch) {
    const box = await panel.boundingBox();
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize().height);
  }
  await page.evaluate(() => (window.refuse = true));
  await press();
  await expect.poll(() => said(page)).toEqual(['button', 'trigger', 'outside']);
  await expect(panel).toBeVisible();
  await page.evaluate(() => (window.refuse = false));
  await press();
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  expect(await said(page)).toEqual(['button', 'trigger', 'outside', 'outside']);
  await press();
  await expect
    .poll(() => said(page))
    .toEqual(['button', 'trigger', 'outside', 'outside', 'behind']);
}

/** A page of its own on a small screen that can be touched. */
async function onPhone(page, run) {
  const phone = await page
    .context()
    .browser()
    .newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
  try {
    phone.setDefaultTimeout(patience);
    // WebKit has no touch points here, and the script for a finger asks for them.
    await phone.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }),
    );
    await phone.goto(page.url());
    await run(phone);
  } finally {
    await phone.close();
  }
}

/** A finger pushes the sheet down, and it goes on from there to its edge. */
async function swipeAway(phone, expect) {
  await phone.emulateMedia({ reducedMotion: 'no-preference' });
  const sheet = phone.locator('dialog');
  await noteExit(sheet);
  await phone.locator('#invoker').tap();
  await expect(sheet).toBeVisible();
  await sheet.evaluate((element) =>
    Promise.all(element.getAnimations().map(({ finished }) => finished)),
  );
  const { height } = await sheet.boundingBox();
  await swipe(sheet, { y: height * 0.6, rest: 150 });
  await expect(sheet).toBeHidden();
  expect(await exitOf(sheet)).toEqual(expect.arrayContaining(glide));
  await expect(sheet).toHaveJSProperty('style.translate', '');
}

/** Let go too early it goes back. A finger that stops it there may rest before it pulls again. */
async function catchIt(phone, expect) {
  const sheet = phone.locator('dialog');
  await phone.locator('#invoker').tap();
  await expect(sheet).toBeVisible();
  const settled = () =>
    sheet.evaluate((element) =>
      Promise.all(element.getAnimations().map(({ finished }) => finished)),
    );
  await settled();
  await swipe(sheet, { y: 50, rest: 150 });
  const moved = await sheet.evaluate(async (element) => {
    const top = () => element.getBoundingClientRect().top;
    const send = (type, clientY) => {
      const touch = { identifier: 1, target: element, clientX: 20, clientY };
      const touches = type === 'touchend' ? [] : [touch];
      const event = new Event(type, { bubbles: true, cancelable: true });
      element.dispatchEvent(Object.assign(event, { touches, changedTouches: [touch] }));
    };
    const low = innerHeight - 20;
    send('touchstart', low);
    await Promise.all(element.getAnimations().map(({ finished }) => finished));
    const rest = top();
    send('touchmove', low + 10);
    const moved = top() - rest;
    send('touchend', low + 10);
    return moved;
  });
  expect(Math.round(moved), 'as far as the finger').toBe(10);
  await settled();
  await phone.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
}

async function keptOpen(page, expect) {
  const root = await mount(
    { page },
    `const [tab, select] = useState('a');
    const [open, show] = useState(true);
    window.tab = next => change(() => select(next));
    window.show = next => change(() => show(next));
    const filters = <Popover modal trigger="Filters" open={open}
      onOpenChange={(_, {reason}) => said.push(reason)}>
      <form method="dialog"><Button type="submit">Save</Button></form>
    </Popover>;
    return <Tabs label="Pages" mount="lazy" value={tab} items={[
      { value: 'a', label: 'First', content: filters },
      { value: 'b', label: 'Second', content: <Button>Outside</Button> }
    ]}/>;`,
  );
  const panel = root.locator('dialog');
  await expect(panel).toHaveJSProperty('open', true);
  await root.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => said(page)).toEqual(['close']);
  await expect(panel).toHaveJSProperty('open', true);
  await page.evaluate(() => window.tab('b'));
  await expect(panel).toHaveJSProperty('open', false);
  await root.getByRole('button', { name: 'Outside' }).focus();
  await expect(root.getByRole('button', { name: 'Outside' })).toBeFocused();
  await page.evaluate(() => window.tab('a'));
  await expect(panel).toHaveJSProperty('open', true);
  await page.evaluate(() => window.tab('b'));
  await expect(panel).toHaveJSProperty('open', false);
  await page.evaluate(() => {
    window.show(false);
    window.tab('a');
  });
  await expect(root.getByRole('button', { name: 'Filters' })).toBeVisible();
  await expect(panel).toHaveJSProperty('open', false);
  expect(await said(page)).toEqual(['close']);
}

export const fixture = true;
export default {
  /** The page closes this sheet itself, so its answer comes with the next render. */
  dialog: only('React', ({ page, expect }) =>
    onPhone(page, async (phone) => {
      const root = await mount(
        { page: phone },
        `const [open, setOpen] = useState(false);
         return <Dialog title="Reports" layout="sheet" side="bottom" open={open}
           trigger="Reports" triggerProps={{ id: 'invoker' }}
           onOpenChange={(next, { reason }) => { said.push(reason); setOpen(next); }}>
           <p>Everything that was sent this week.</p>
         </Dialog>;`,
      );
      await swipeAway(phone, expect);
      expect(await said(phone)).toEqual(['trigger', 'swipe']);
      await expect(root.locator('#invoker')).toBeFocused();
      await catchIt(phone, expect);
    }),
  ),
  async popover({ page, mode, expect }) {
    if (mode === 'HTML') {
      await mountMarkup(
        { page, mode },
        `<div data-fui="popover">
          <button data-fui="button" type="button" command="show-modal" commandfor="outer">Reports</button>
          <dialog id="outer" data-part="surface" closedby="any" aria-label="Reports">
            <div data-fui="popover">
              <button data-fui="button" type="button" popovertarget="inner">More</button>
              <div id="inner" data-part="surface" popover>
                <button data-fui="button" type="button" data-popover-close>Done</button>
              </div>
            </div>
          </dialog>
        </div>`,
      );
      const trigger = page.getByRole('button', { name: 'Reports' });
      await trigger.click();
      const panel = page.getByRole('dialog', { name: 'Reports' });
      const more = panel.getByRole('button', { name: 'More' });
      await expect(more).toBeFocused();
      await more.click();
      await panel.getByRole('button', { name: 'Done' }).click();
      await expect(page.locator('#inner')).toBeHidden();
      await expect(panel).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      return onPhone(page, async (phone) => {
        const sheet = `<div data-fui="popover" data-narrow="sheet">
          <button id="invoker" data-fui="button" type="button" command="show-modal" commandfor="sheet">Reports</button>
          <dialog id="sheet" data-part="surface" closedby="any" aria-label="Reports">
            <p>Everything that was sent this week.</p><button data-fui="button" type="button">Done</button>
          </dialog></div>`;
        await mountMarkup({ page: phone, mode }, sheet);
        await swipeAway(phone, expect);
      });
    }
    const root = await mount({ page }, scene);
    await expect(root.locator('button button')).toHaveCount(0);
    await pressOutside(page, expect, false);
    const button = root.locator('#invoker');
    const panel = root.locator('dialog');
    await button.press('Enter');
    await expect(panel).toHaveCSS('opacity', '1');
    await root.locator('#behind').evaluate((target) => target.focus());
    await expect(root.getByRole('textbox')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(root.getByRole('button', { name: 'Done' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(root.getByRole('textbox')).toBeFocused();
    await page.evaluate(() => {
      window.said.length = 0;
      window.refuse = true;
    });
    await page.keyboard.press('Escape');
    await expect.poll(() => said(page)).toEqual(['escape']);
    await expect(panel).toBeVisible();
    await page.evaluate(() => (window.refuse = false));
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(() => window.show(true));
    await root.getByRole('button', { name: 'Done' }).click();
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
    expect(await said(page)).toEqual(['escape', 'escape', 'close']);

    await keptOpen(page, expect);
    await onPhone(page, async (phone) => {
      await mount({ page: phone }, scene);
      await pressOutside(phone, expect, true);
      await swipeAway(phone, expect);
      expect((await said(phone)).at(-1)).toBe('swipe');
    });
  },
};
