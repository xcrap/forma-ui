import { engine, inChromium } from '../engine.mjs';
import { mount, said } from './react.mjs';
import { plain } from './standards.mjs';

/*
  Each key is a catalog id. What a button does by itself: being busy, copying, and standing on the
  edge around it.
*/

/** Buttons that send for real. The answer of the server waits, and the addresses are kept. */
async function checkSending({ page, expect, assert }) {
  const sent = [];
  await page.route('**/answer?**', (route) => void sent.push(route.request().url()));
  await page.route('**/arrived', (route) => route.fulfill({ body: String(sent.length) }));
  // While a page is on its way to another, Safari lets no request go, and Chrome hears no answer
  // of Playwright.
  if (engine === 'webkit') await page.exposeFunction('arrivals', () => sent.length);
  else
    await page.addInitScript(() => {
      window.arrivals = async () => (await fetch('/arrived')).text();
    });
  await plain(
    page,
    `<form action="/answer" data-busy="auto"><input name="title" required aria-label="Title">
       <button data-fui="button" name="do" value="save">Save</button>
       <button data-fui="button" name="do" value="publish">Publish</button></form>
     <button data-fui="button" form="other" data-busy="auto">Send</button>
     <form id="other" action="/answer"><input name="note" aria-label="Note"></form>`,
  );
  const publish = page.getByRole('button', { name: 'Publish' });
  await publish.click();
  await expect(publish, 'a mistake keeps the form here').not.toHaveAttribute('aria-busy');
  await page.getByLabel('Title').fill('Harbor');

  // All of it inside the page, because Playwright waits for one that is on its way to another.
  const seen = await page.evaluate(async () => {
    const [form] = document.forms;
    const [, publish, send] = document.querySelectorAll('button');
    const pause = () => new Promise((done) => setTimeout(done, 200));
    // Stopped before it has left, a request would never be seen.
    const arrived = async (count) => {
      for (let tries = 0; tries < 50; tries++) {
        await pause();
        if (Number(await window.arrivals()) >= count) return;
      }
    };
    const seen = {};
    const look = (name, { ariaBusy, ariaDisabled, offsetWidth }) =>
      (seen[name] = [ariaBusy, ariaDisabled, offsetWidth].join(' '));
    look('before', publish);
    // Two presses in one task, faster than any person, and then the key.
    publish.click();
    publish.click();
    await arrived(1);
    form.requestSubmit();
    look('sent', publish);
    // Back on a page that the browser has kept.
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    look('back', publish);
    stop();
    // A button outside of its form, until the reader stops it.
    send.click();
    look('outside', send);
    await arrived(2);
    stop();
    await pause();
    look('stopped', send);
    return seen;
  });
  const { width } = await publish.evaluate(({ offsetWidth: width }) => ({ width }));
  assert.equal(seen.before, `  ${width}`);
  assert.equal(seen.sent, `true true ${width}`, 'busy, and as wide as before');
  assert.equal(seen.back, seen.before);
  assert.match(seen.outside, /^true true /);
  // The others do not tell a page that the reader has stopped it.
  if (inChromium) assert.match(seen.stopped, /^ {2}/);
  const asked = sent.map((address) => new URL(address).search);
  assert.deepEqual(asked, ['?title=Harbor&do=publish', '?note='], 'each once, with its button');

  // Somebody else takes care of this one, or takes it back.
  for (const type of ['submit', 'fui:action']) {
    sent.length = 0;
    await page.evaluate(
      (type) => document.addEventListener(type, (event) => event.preventDefault(), { once: true }),
      type,
    );
    await publish.click();
    await expect(publish, type).not.toHaveAttribute('aria-busy');
    assert.equal(sent.length, 0, type);
  }
}

/** A page that sends by itself hands over its promise. */
async function checkWaiting({ page, expect }) {
  await plain(
    page,
    `<form data-busy="auto"><button data-fui="button" name="do" value="save">Save</button></form>
     <button type="button" data-fui="button" data-busy="auto">Refresh</button>
     <script>
       const asked = [];
       const failed = [];
       addEventListener('error', (event) => { event.preventDefault(); failed.push(event.message); });
       document.addEventListener('fui:action', ({ detail }) => {
         asked.push(detail.button.textContent);
         detail.waitUntil(new Promise((done, fail) => Object.assign(window, { done, fail })));
       });
     </script>`,
  );
  const address = page.url();
  for (const name of ['Save', 'Refresh']) {
    const button = page.getByRole('button', { name });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('Enter');
    await expect(button).toBeFocused();
    await page.evaluate((name) => (name === 'Save' ? done() : fail(new Error('Offline'))), name);
    await expect(button).not.toHaveAttribute('aria-busy');
  }
  expect(await page.evaluate(() => asked)).toEqual(['Save', 'Refresh']);
  expect(await page.evaluate(() => failed.join())).toContain('Offline');
  expect(page.url(), 'the form has not left the page').toBe(address);
}

const letCopy = (page) =>
  page.evaluate(() => {
    window.copies = [];
    window.told = [];
    window.refuse = false;
    document.addEventListener('fui:copy', ({ detail }) => told.push(detail));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        async writeText(text) {
          if (refuse) throw new DOMException('Not allowed', 'NotAllowedError');
          copies.push(text);
        },
      },
    });
  });

/** The same in both languages: three sources, the answer, and what happens without permission. */
async function checkCopying({ page, mode, expect, assert }, scope) {
  await letCopy(page);
  const button = (name) => scope.getByRole('button', { name, exact: true });
  const { width } = await button('Copy code').boundingBox();
  await button('Copy code').click();
  await expect(button('Copy code')).toHaveAttribute('data-tick', 'on');
  assert.equal((await button('Copy code').boundingBox()).width, width);
  await expect(page.getByRole('status').getByText('Copied')).toHaveCount(1);
  // Pressed again while the tick is there, it keeps the place and the size of the icon.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const sizes = await button('Copy address').evaluate(async (node) => {
    const seen = [];
    for (let press = 1; press < 3; press++) {
      node.click();
      do await new Promise(requestAnimationFrame);
      while (copies.length <= press || node.dataset.tick !== 'on');
      seen.push(node.style.getPropertyValue('--_tick-size'));
      // The icon has made room by then.
      await Promise.all(node.getAnimations({ subtree: true }).map(({ finished }) => finished));
    }
    return seen;
  });
  if (mode === 'HTML') expect(sizes[0]).toMatch(/px$/);
  expect(sizes[1]).toBe(sizes[0]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('Copy API key').click();
  await expect(button('Copy API key')).toHaveAttribute('data-tick', 'on');
  expect(await page.evaluate(() => copies)).toEqual([
    'edition-12',
    'example.com/tide',
    'example.com/tide',
    'key_1',
  ]);
  expect(await page.evaluate(() => told[0])).toEqual({ text: 'edition-12', copied: true });
  await expect(button('Copy code'), 'the tick leaves again').not.toHaveAttribute('data-tick');

  await page.evaluate(() => (refuse = true));
  await button('Copy address').click();
  const refused = 'Not copied. The text is selected.';
  await expect(page.getByRole('status').getByText(refused)).toHaveCount(1);
  await expect(page.locator('[data-part="tip"]:popover-open')).toHaveText(refused);
  await expect(button('Copy address')).not.toHaveAttribute('data-tick');
  assert.equal(await page.evaluate(() => getSelection().toString()), 'example.com/tide');
  await button('Copy API key').click();
  const field = scope.getByLabel('API key', { exact: true });
  await expect(field).toBeFocused();
  const selected = await field.evaluate((input) => [input.selectionStart, input.selectionEnd]);
  expect(selected).toEqual([0, 5]);
  const hint = page.locator('[data-part="tip"]:popover-open');
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
  await button('Copy address').click();
  await expect(hint).toHaveCount(1);
  const stays = await button('Copy address').evaluate(async (node) => {
    const start = performance.now();
    node.remove();
    while (document.querySelector('[data-part="tip"]:popover-open'))
      await new Promise(requestAnimationFrame);
    return performance.now() - start;
  });
  // By itself they would stay for longer.
  expect(stays, 'the words leave with their button').toBeLessThan(1000);
}

/** How far the words, or the stroke of the glyph, are from the edges of the box around them. */
const gaps = (scope) =>
  scope.locator('[data-inset]').evaluateAll((all) =>
    all.map((button) => {
      const frame = button.parentElement.getBoundingClientRect();
      const range = document.createRange();
      const icon = button.querySelector('[data-fui="icon"]');
      range.selectNodeContents(button);
      const seen = (icon ?? range).getBoundingClientRect();
      // The air that a glyph brings along on each side, and the rest of the line of the words.
      const air = icon ? 2 : 0;
      const rest = icon ? 0 : (parseFloat(getComputedStyle(button).lineHeight) - seen.height) / 2;
      const box = button.getBoundingClientRect();
      return {
        name: [button.dataset.fui, button.dataset.size, icon && 'icon'].join(' '),
        left: seen.left + air - frame.left,
        right: frame.right - seen.right + air,
        top: seen.top - rest + air - frame.top,
        bottom: frame.bottom - seen.bottom - rest + air,
        width: box.width,
        height: box.height,
      };
    }),
  );
const sizes = ['sm', 'md', 'lg'];
async function checkInset({ page, assert }, markup) {
  for (const root of ['', 'dir="rtl"']) {
    await plain(
      page,
      sizes
        .flatMap((size) =>
          ['Edit', '<span data-fui="icon" data-icon="x"></span>'].map((content) => {
            const box = '<div style="display:grid;inline-size:max-content;outline:1px solid">';
            return `${box}${markup(size, content)}</div><br>`;
          }),
        )
        .join(''),
      { root },
    );
    for (const one of await gaps(page)) {
      for (const side of ['left', 'right', 'top', 'bottom'])
        assert.ok(Math.abs(one[side]) <= 1, `${root} ${one.name} ${side}: ${one[side]}`);
      assert.ok(one.width >= 24 && one.height >= 24, one.name + ' keeps its size');
    }
  }
}

export const fixture = true;
export default {
  async button(tools) {
    const { page, mode, expect } = tools;
    if (mode === 'HTML') {
      await checkSending(tools);
      await checkWaiting(tools);
      await plain(
        page,
        `<button data-fui="button" data-copy="edition-12">Copy code</button>
         <code id="address">example.com/tide</code>
         <button data-fui="button" data-copy-from="address"><span data-fui="icon" data-icon="copy"></span>Copy address</button>
         <div data-fui="field"><label for="key">API key</label><div data-fui="input-group" data-copyable>
           <input id="key" data-fui="input" readonly value="key_1"></div></div>
         <p><input data-fui="input" aria-label="Token"> <button data-fui="button" data-copy>Copy token</button></p>`,
      );
      await checkCopying(tools, page.locator('body'));
      // Without a text and a name it is about the field beside it, when that has a text.
      const beside = page.getByRole('button', { name: 'Copy token' });
      await beside.click();
      await expect(page.getByLabel('Token')).not.toBeFocused();
      await page.getByLabel('Token').fill('t_2');
      await beside.click();
      await expect(page.getByLabel('Token')).toBeFocused();
      await checkInset(
        tools,
        (size, content) =>
          `<button data-fui="button" data-variant="ghost" data-size="${size}" data-inset="start end block"` +
          `${content.startsWith('<') ? ' data-icon-only' : ''}>${content}</button>`,
      );
      return;
    }
    const scene = await mount(
      tools,
      `const [shown, setShown] = useState(true);
       window.hide = () => change(() => setShown(false));
       const work = (name) => () => {
         said.push(name);
         return new Promise((done, fail) => Object.assign(window, { done, fail }));
       };
       return <>
         {shown && <Button onClick={work('save')}>Save</Button>}
         <Button loading={false} onClick={work('own')}>Own</Button>
         <Button onClick={() => said.push('plain')}>Plain</Button>
         <form onSubmit={(event) => { event.preventDefault(); said.push('submit'); }}>
           <Button type="submit" onClick={work('press')}>Send</Button>
         </form>
         <Button copy={() => Promise.resolve('edition-12')}>Copy code</Button>
         <code id="address">example.com/tide</code>
         <Button copyFrom="address">Copy address</Button>
         <FormField label="API key"><Input copyable readOnly value="key_1" /></FormField>
       </>;`,
    );
    const button = (name) => scene.getByRole('button', { name, exact: true });
    const { width } = await button('Save').boundingBox();
    await button('Save').press('Enter');
    await expect(button('Save')).toHaveAttribute('aria-busy', 'true');
    await expect(button('Save')).toHaveAttribute('aria-disabled', 'true');
    await expect(button('Save')).toBeFocused();
    expect((await button('Save').boundingBox()).width).toBe(width);
    await button('Save').press('Enter');
    await page.evaluate(() => done());
    await expect(button('Save')).not.toHaveAttribute('aria-busy');
    await button('Own').press('Enter');
    await expect(button('Own'), 'the page has the last word').not.toHaveAttribute('aria-busy');
    await button('Own').press('Enter');
    await button('Plain').press('Enter');
    await expect(button('Plain')).not.toHaveAttribute('aria-busy');
    await button('Send').press('Enter');
    await expect(button('Send')).toHaveAttribute('aria-busy', 'true');
    await button('Send').press('Enter');
    expect(await said(page)).toEqual(['save', 'own', 'own', 'plain', 'press', 'submit']);
    // Gone before its work is over.
    await button('Save').press('Enter');
    await page.evaluate(() => (hide(), done()));
    await expect(button('Save')).toHaveCount(0);

    await checkCopying(tools, scene);
  },

  async toggle(tools) {
    if (tools.mode === 'HTML')
      await checkInset(
        tools,
        (size, content) =>
          `<button data-fui="toggle" type="button" aria-pressed="false" data-appearance="ghost" data-size="${size}"` +
          ` data-inset="start end block"${content.startsWith('<') ? ' aria-label="Bold"' : ''}>${content}</button>`,
      );
  },
};
