import { build } from 'esbuild';
import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { mount } from './react.mjs';
import { inWebKit, plain } from './standards.mjs';

/*
  What lies above the page and has to stay with something else: a menu with its button, a tip with
  its place, a message with the one who listens. Each key is a catalog id.
*/

/** The same markup on the page and in a shadow root, one after the other. */
async function inBoth(page, markup, run, options) {
  for (const place of ['the page', 'a shadow root']) {
    await plain(page, '<div id="host"></div>', options);
    await page.evaluate(
      async ([markup, isShadow]) => {
        const { enhance, whenReady } = await import('/forma/src/index.js');
        const host = document.querySelector('#host');
        const root = isShadow ? host.attachShadow({ mode: 'open' }) : host;
        root.innerHTML = '<link rel="stylesheet" href="/forma/styles/index.css">' + markup;
        enhance(root);
        await whenReady();
      },
      [markup, place !== 'the page'],
    );
    await run(place);
  }
}

/** Where a surface stands beside its anchor, and how far from it. */
const placeOf = (page, anchor, surface) =>
  page.evaluate(
    ([one, other]) => {
      const [a, b] = [one, other].map((name) =>
        document.querySelector(name).getBoundingClientRect(),
      );
      if (!b.width) return 'closed';
      if (b.bottom <= a.top) return 'top ' + Math.round(a.top - b.bottom);
      if (b.top >= a.bottom) return 'bottom ' + Math.round(b.top - a.bottom);
      return b.right <= a.left ? 'left' : b.left >= a.right ? 'right' : 'over';
    },
    [anchor, surface],
  );
/** Writes attributes, and says where the surface is in the next frame. Nothing scrolls meanwhile. */
async function moved(page, root, attributes, anchor, surface) {
  await page.evaluate(
    async ([root, attributes]) => {
      for (const [name, value] of Object.entries(attributes))
        document.querySelector(root).setAttribute(name, value);
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
    },
    [root, attributes],
  );
  return placeOf(page, anchor, surface);
}
const middle = 'style="padding:220px 300px"';

/** Collects what a screen reader is told directly, and whether the message is there by then. */
const hear = (page) =>
  page.addInitScript(() => {
    window.heard = [];
    Element.prototype.ariaNotify = (words) => window.heard.push(words);
  });
const heard = (page) => page.evaluate(() => window.heard);
/**
 * What a live region says in a browser without a direct notice: words that come into one which was
 * there a moment before, and that nothing between the two switches off.
 */
const listen = (page) =>
  page.addInitScript(() => {
    for (const { prototype } of [Element, Document]) delete prototype.ariaNotify;
    window.heard = [];
    const since = new WeakMap();
    const live = '[role="status"], [aria-live]';
    new MutationObserver((records) => {
      for (const { target, addedNodes } of records)
        for (const node of addedNodes) {
          if (node.nodeType !== 1) continue;
          for (const region of [node, ...node.querySelectorAll(live)])
            if (region.matches(live) && !since.has(region)) since.set(region, performance.now());
          const region = node.matches('[aria-live="off"]') ? null : target.closest?.(live);
          if (!region || region.getAttribute('aria-live') === 'off') continue;
          if (performance.now() - since.get(region) > 100) window.heard.push(node.textContent);
        }
    }).observe(document, { childList: true, subtree: true });
  });
const words = '[data-fui="toast"] [data-part="content"]';

const editor = `<div data-fui="editor"><div role="group" aria-label="Tools" data-part="toolbar">
  <div data-part="styles"></div><button type="button" data-format="bold" aria-label="Bold">B</button></div>
  <div data-part="document" aria-label="Story"><p>Morning light</p></div><textarea data-part="value" hidden></textarea></div>`;
/** The part of the window that a keyboard on the screen leaves free, which no engine has here. */
const cover = (page, top, bottom) =>
  page.evaluate(
    ([top, bottom]) => {
      for (const [name, value] of Object.entries({ offsetTop: top, height: bottom - top }))
        Object.defineProperty(visualViewport, name, { get: () => value, configurable: true });
      for (const type of ['resize', 'scroll']) visualViewport.dispatchEvent(new Event(type));
    },
    [top, bottom],
  );

/** The keyboard comes while a surface is open, and the surface moves out of its way. */
async function staysAbove(page, expect, surface, bottom) {
  await cover(page, 0, bottom);
  await expect
    .poll(async () => {
      const { y, height } = await surface.boundingBox();
      return y >= 0 && y + height <= bottom;
    }, 'above the keyboard')
    .toBe(true);
}

/** The words that a server puts into the region, and React in the browser, which takes them over. */
const written = `
  import { StrictMode, useState } from 'react';
  import { Icon, ToastRegion } from 'formafui/react';
  function Scene({ first }) {
    const [message, setMessage] = useState(first);
    const [turn, setTurn] = useState(0);
    if (typeof window !== 'undefined') Object.assign(window, { setMessage, setTurn });
    return <><button id="before">Turn {turn}</button><ToastRegion id="region" limit={turn || undefined}>
      {message && <div data-fui="toast" data-tone="success" data-duration="0"><Icon name="circle-check" />
        <div data-part="content">{message}</div></div>}</ToastRegion></>;
  }
  const page = (first) => <StrictMode><Scene first={first} /></StrictMode>;`;
const bundle = async (contents) =>
  (
    await build({
      stdin: { contents: written + contents, loader: 'jsx', resolveDir: import.meta.dirname },
      bundle: true,
      write: false,
      format: 'iife',
      jsx: 'automatic',
      logLevel: 'silent',
      define: { 'process.env.NODE_ENV': '"development"' },
    })
  ).outputFiles[0].text;

const checks = {
  navbar: {
    // Safari gives no focus to a button that is clicked.
    'Escape closes an unfolded menu after a click': ({ page, expect }) =>
      inWebKit(page, async (other, origin) => {
        await other.setViewportSize({ width: 380, height: 700 });
        const markup = `<nav data-fui="navbar" aria-label="Main"><button data-part="trigger" type="button" aria-expanded="false" aria-controls="links">Menu</button>
          <div data-part="links" id="links"><div data-fui="dropdown"><button type="button" popovertarget="panel">More</button>
          <div data-part="panel" popover id="panel"><a href="#x">One</a></div></div></div></nav>`;
        const run = async (place) => {
          await other.getByRole('button', { name: 'Menu' }).click();
          const more = other.getByRole('button', { name: 'More' });
          await more.click();
          await expect(more, place).toHaveAttribute('aria-expanded', 'true');
          await other.keyboard.press('Escape');
          await expect(more, place).toHaveAttribute('aria-expanded', 'false');
          await expect(more, place).toBeFocused();
        };
        await inBoth(other, markup, run, { origin });
      }),
  },
  calendar: {
    'Escape closes the months after a click on their button': ({ page, expect }) =>
      inWebKit(page, async (other, origin) => {
        const markup = `<div data-fui="calendar"><div data-part="fields"><div><label for="day">Day</label>
          <input data-fui="input" id="day" type="date" value="2026-11-25"></div></div><div data-part="month"></div></div>`;
        const run = async (place) => {
          const title = other.locator('[data-part="month-title"][aria-expanded]');
          await title.click();
          await expect(title, place).toHaveAttribute('aria-expanded', 'true');
          await other.keyboard.press('Escape');
          await expect(title, place).toHaveAttribute('aria-expanded', 'false');
        };
        await inBoth(other, markup, run, { origin });
      }),
  },
  tooltip: {
    'goes to its new place at once': async ({ page, expect }) => {
      await plain(
        page,
        `<div ${middle}><span data-fui="tooltip" id="root"><button data-fui="button" aria-describedby="tip" id="anchor">Save</button><span role="tooltip" id="tip" popover="manual">Saves</span></span>
        <div data-tips id="tips" style="margin-block-start:80px"><button data-fui="button" aria-label="Bold" id="bold">B</button></div></div>`,
      );
      const go = (attributes) => moved(page, '#root', attributes, '#anchor', '#tip');
      await page.locator('#anchor').focus();
      await page.locator('#anchor').hover();
      await expect.poll(() => placeOf(page, '#anchor', '#tip')).toBe('top 6');
      expect(await go({ 'data-position': 'bottom' })).toBe('bottom 6');
      expect(await go({ 'data-gap': '30' })).toBe('bottom 30');
      expect(await go({ 'data-position': 'right' })).toBe('right');
      expect(await go({ 'data-position': 'top' })).toBe('top 30');
      // Longer words take another place as well.
      await page.evaluate(() => {
        document.querySelector('#tip').innerHTML = 'Saves this story,<br>and the others';
      });
      expect(await go({})).toBe('top 30');
      await page.locator('#bold').hover();
      const tip = '[data-part="tip"]:popover-open';
      await expect(page.locator(tip)).toBeVisible();
      const side = () => placeOf(page, '#bold', tip).then((place) => place.split(' ')[0]);
      expect(await side()).toBe('top');
      await moved(page, '#tips', { 'data-tip-side': 'bottom' }, '#bold', tip);
      expect(await side()).toBe('bottom');
    },
  },
  popover: {
    'goes to its new place at once': async ({ page, expect }) => {
      const run = async (open) => {
        const go = (attributes) => moved(open, '#root', attributes, '#anchor', '#surface');
        await open.locator('#anchor').click();
        await expect.poll(() => placeOf(open, '#anchor', '#surface')).toBe('bottom 6');
        expect(await go({ 'data-position': 'top' })).toBe('top 6');
        expect(await go({ 'data-gap': '30' })).toBe('top 30');
        // More in it must not cover what it hangs on.
        await open.evaluate(() => {
          const lines = Array.from({ length: 3 }, () => document.createElement('p'));
          for (const line of lines) line.textContent = 'One more line';
          document.querySelector('#surface').append(...lines);
        });
        expect(await go({})).toBe('top 30');
        expect(await go({ 'data-position': 'left' })).toBe('left');
      };
      const markup = `<div ${middle}><div data-fui="popover" id="root"><button data-fui="button" popovertarget="surface" id="anchor">Open</button>
        <div data-part="surface" id="surface" popover style="inline-size:160px">Words</div></div></div>`;
      await plain(page, markup);
      await run(page);
      await inWebKit(page, async (other, origin) => {
        await other.setViewportSize({ width: 1000, height: 800 });
        await plain(other, markup, { origin });
        await run(other);
      });
    },
  },
  'hover-card': {
    'goes to its new place at once': async ({ page, expect }) => {
      await plain(
        page,
        `<div ${middle}><span data-fui="hover-card" id="root" data-open-delay="0"><a href="#x" id="anchor">Ana</a><span data-part="surface" popover="manual" id="card">Card</span></span></div>`,
      );
      await page.locator('#anchor').hover();
      await expect.poll(() => placeOf(page, '#anchor', '#card')).toMatch(/^(top|bottom)/);
      const go = (side) => moved(page, '#root', { 'data-position': side }, '#anchor', '#card');
      expect((await go('top')).split(' ')[0]).toBe('top');
      expect(await go('right')).toBe('right');
      expect((await go('bottom')).split(' ')[0]).toBe('bottom');
    },
  },
  gallery: {
    'the wheel zooms in Safari, and a pinch over a button too': ({ page, expect, assert }) =>
      inWebKit(page, async (other, origin) => {
        const picture = '/examples/html/art/dawn.webp';
        await plain(other, `<div data-viewer><a href="${picture}" id="dawn">Dawn</a></div>`, {
          origin,
        });
        await other.locator('#dawn').click();
        const frame = other.locator('dialog [data-part="slide"]:not([inert]) [data-part="frame"]');
        const width = async () => (await frame.boundingBox()).width;
        await expect(frame).toBeVisible();
        const { x, y, width: whole, height } = await frame.boundingBox();
        await other.mouse.move(x + whole / 2, y + height / 2);
        // A whole line, as a mouse sends it there. A trackpad begins with less.
        await other.mouse.wheel(0, -120);
        await expect.poll(width, { timeout: patience }).toBeGreaterThan(whole * 1.2);
        await other.mouse.wheel(0, 1200);
        await expect.poll(width, { timeout: patience }).toBeLessThan(whole * 1.05);
        const stopped = await other.evaluate(() => {
          const button = document.querySelector('dialog [data-part="close"]');
          return ['gesturestart', 'gesturechange'].map((type) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { scale: 1.5, clientX: 300, clientY: 300 });
            return !button.dispatchEvent(event);
          });
        });
        assert.deepEqual(stopped, [true, true], 'the page itself does not zoom');
      }),
  },
  editor: {
    'a menu leaves the keyboard of a phone where it is': async ({ page, expect }) => {
      const origin = new URL(page.url()).origin;
      const run = async (phone) => {
        await plain(phone, `<div style="padding-block:300px 900px">${editor}</div>`, { origin });
        const text = phone.locator('[data-ready] [data-part="document"]');
        const button = phone.getByRole('button', { name: /^Text style/ });
        const menu = phone.getByRole('menu', { name: 'Text style' });
        const row = (name) => phone.getByRole('menuitemradio', { name });
        const chosen = () => phone.evaluate(() => String(getSelection()));
        const html = () => phone.locator('textarea').inputValue();
        await text.evaluate((node) => {
          node.focus();
          getSelection().setBaseAndExtent(
            node.querySelector('p').firstChild,
            0,
            node.querySelector('p').firstChild,
            7,
          );
          // Whoever takes the focus from the text, if only for a moment.
          window.left = [];
          node.addEventListener('blur', () =>
            setTimeout(() => {
              const { activeElement } = document;
              if (activeElement !== node) window.left.push(activeElement.outerHTML.slice(0, 90));
            }),
          );
        });
        const left = () => phone.evaluate(() => window.left);

        await cover(phone, 0, 420);
        await button.tap();
        await expect(menu).toBeVisible();
        await expect(text).toBeFocused();
        expect(await chosen()).toBe('Morning');
        // Above the keyboard, and it stays there when the keyboard moves the page.
        const inside = async (top, bottom) => {
          const box = await menu.boundingBox();
          expect(box.y).toBeGreaterThanOrEqual(top);
          expect(box.y + box.height).toBeLessThanOrEqual(bottom);
        };
        // A native popover is already visible before its toggle event. The dropdown
        // places it above the keyboard during that event, before the next measurement.
        await expect(menu).toHaveAttribute('data-placed', '');
        await inside(0, 420);
        await cover(phone, 60, 420);
        await inside(60, 420);
        await expect(menu).toBeVisible();
        await row('Heading 2').tap();
        await expect.poll(html).toBe('<h2>Morning light</h2>');
        await expect(menu).toBeHidden();
        await expect(text).toBeFocused();
        expect(await chosen()).toBe('Morning');

        // The same button closes it, and so do Escape and the next letter.
        for (const close of [
          () => button.tap(),
          () => phone.keyboard.press('Escape'),
          () => phone.keyboard.press('x'),
        ]) {
          await button.tap();
          await expect(menu).toBeVisible();
          await close();
          await expect(menu).toBeHidden();
          await expect(text).toBeFocused();
        }

        // A screen reader focuses what it presses, all in one go.
        const press = (locator) =>
          locator.evaluate((node) => {
            node.focus();
            node.click();
          });
        await press(button);
        await expect(menu).toBeVisible();
        await expect(text).toBeFocused();
        await press(row('Quote'));
        await expect.poll(html).toContain('<blockquote>');
        await expect(text).toBeFocused();
        expect(await left(), 'the text has kept the focus all the time').toEqual([]);

        // With the keys somebody has gone to the button before, and goes on in the menu.
        await button.focus();
        await phone.waitForFunction(() => window.left.length);
        await phone.keyboard.press('Enter');
        await expect(menu.locator(':focus')).toHaveCount(1);
      };
      const phone = { viewport: { width: 390, height: 780 }, hasTouch: true };
      const context = await page.context().browser().newContext(phone);
      try {
        await run(await context.newPage());
      } finally {
        await context.close();
      }
      await inWebKit(page, async (other) => {
        const context = await other.context().browser().newContext(phone);
        await run(await context.newPage());
      });
    },
    'its list of blocks opens above the keyboard': async ({ page, expect }) => {
      await page.setViewportSize({ width: 390, height: 780 });
      await plain(
        page,
        `<div style="padding-block:300px 900px">${editor
          .replace('data-fui="editor"', 'data-fui="editor" data-slash')
          .replace('Morning light', '')}</div>`,
      );
      await page.locator('[data-ready] [data-part="document"]').focus();
      await cover(page, 0, 480);
      await page.keyboard.type('/');
      const list = page.getByRole('listbox');
      await expect(list).toBeVisible();
      const { y, height } = await list.boundingBox();
      expect(y + height).toBeLessThanOrEqual(480);
    },
    'its bubble stays above the keyboard': async ({ page, expect }) => {
      await page.setViewportSize({ width: 390, height: 780 });
      const bubble = editor.replace('data-fui="editor"', 'data-fui="editor" data-toolbar="bubble"');
      await plain(page, `<div style="padding-block:380px 900px">${bubble}</div>`);
      await page.locator('[data-ready] [data-part="document"]').click();
      await page.keyboard.press('ControlOrMeta+a');
      const tools = page.getByRole('toolbar', { name: 'Tools' });
      await expect(tools).toBeVisible();
      await staysAbove(page, expect, tools, 380);
    },
  },
  autocomplete: {
    'its list stays above the keyboard': async ({ page, expect }) => {
      await page.setViewportSize({ width: 390, height: 780 });
      const names = ['Alfama', 'Belém', 'Chiado', 'Estrela', 'Graça', 'Lapa', 'Rato', 'Sé'];
      await plain(
        page,
        `<div style="padding-block:360px 900px"><div data-fui="autocomplete"><input aria-label="Area" list="areas">
        <datalist id="areas">${names.map((name) => `<option value="${name}"></option>`).join('')}</datalist></div></div>`,
      );
      await page.getByRole('combobox', { name: 'Area' }).click();
      const list = page.getByRole('listbox');
      await expect(list).toBeVisible();
      await staysAbove(page, expect, list, 450);
      // What somebody types into is never covered.
      const field = await page.getByRole('combobox').boundingBox();
      const { y, height } = await list.boundingBox();
      expect(y + height <= field.y || y >= field.y + field.height).toBe(true);
    },
  },
  'date-picker': {
    'its calendar stays above the keyboard': async ({ page, expect }) => {
      await page.setViewportSize({ width: 390, height: 940 });
      await plain(
        page,
        `<div style="padding-block:440px 900px"><div data-fui="date-picker" data-typed><div data-part="fields">
        <label>From <input type="date" value="2027-06-03"></label><label>To <input type="date" value="2027-06-10"></label></div></div></div>`,
      );
      await page.getByRole('button', { name: 'Choose date range' }).click();
      const calendar = page.locator('[data-part="date-surface"]:popover-open');
      await expect(calendar).toBeVisible();
      await staysAbove(page, expect, calendar, 520);
    },
  },
  toast: {
    'the first message is said, also when its region comes with it': async ({ page, expect }) => {
      const say = (tab, ...messages) =>
        tab.evaluate(async (messages) => {
          const { notify } = await import('/forma/src/index.js');
          for (const message of messages) notify(message, { duration: 0 });
          return document.querySelectorAll('[data-fui="toast"]').length;
        }, messages);
      const told = await page.context().browser().newPage();
      await hear(told);
      await plain(told, '', { origin: new URL(page.url()).origin });
      // It shows at once, and what is said waits for nobody.
      expect(await say(told, 'One', 'Two')).toBe(2);
      await expect.poll(() => heard(told)).toEqual(['One', 'Two']);
      // From now on the region is known, and speaks for itself.
      await expect(told.locator('[data-fui="toast-region"][data-new]')).toHaveCount(0);
      await say(told, 'Three');
      expect(await heard(told)).toEqual(['One', 'Two']);
      await expect(told.locator('[data-fui="toast"]').last()).not.toHaveAttribute('aria-live');

      // Without a direct notice a region has to be there before its words are.
      const live = await page.context().browser().newPage();
      await listen(live);
      await plain(live, '', { origin: new URL(page.url()).origin });
      expect(await say(live, 'One', 'Two')).toBe(2);
      await expect.poll(() => heard(live)).toEqual(['One', 'Two']);
      await expect(live.locator('[data-fui="toast-region"][data-new]')).toHaveCount(0);
      await say(live, 'Three');
      await expect.poll(() => heard(live)).toHaveLength(3);
      await told.close();
      await live.close();
    },
  },
};

const inReact = {
  popover: {
    'goes where React puts it': async ({ page, expect }) => {
      const scene = await mount(
        { page },
        `const [side, setSide] = useState('bottom');
         window.go = (next) => change(() => setSide(next));
         return <div style={{ padding: '220px 300px' }}><Popover position={side} trigger="Open">Words</Popover></div>;`,
      );
      await scene.getByRole('button', { name: 'Open' }).click();
      const surface = '#scene [data-part="surface"]';
      await expect(page.locator(surface)).toBeVisible();
      const place = async () =>
        (await placeOf(page, '#scene [popovertarget]', surface)).split(' ')[0];
      // It is open a moment before it has its place, and does not show until then.
      await expect.poll(place).toBe('bottom');
      await page.evaluate(async () => {
        window.go('top');
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      });
      expect(await place()).toBe('top');
    },
  },
  toast: {
    'takes over what the server has written into the region': async ({ page, expect }) => {
      const [server, client] = await Promise.all([
        bundle(`import { renderToString } from 'react-dom/server.browser';
          globalThis.drawn = (first) => renderToString(page(first));`),
        bundle(`import { createRoot, hydrateRoot } from 'react-dom/client';
          import { notify } from 'formafui/toast';
          window.faults = [];
          const { error } = console;
          console.error = (...all) => window.faults.push(all.join(' '));
          window.take = (first) => {
            const host = document.querySelector('#scene');
            const onRecoverableError = ({ message }) => window.faults.push(message);
            window.root = host.innerHTML ? hydrateRoot(host, page(first), { onRecoverableError }) : createRoot(host);
            if (!host.innerHTML) window.root.render(page(first));
          };
          window.say = (words) => notify(words, { duration: 0 });`),
      ]);
      const tab = await page.context().browser().newPage();
      await hear(tab);
      const texts = () => tab.locator(words).allTextContents();
      const faults = () => tab.evaluate(() => window.faults);
      const show = async (html, first) => {
        await plain(tab, `<div id="scene">${html}</div>`, { origin: new URL(page.url()).origin });
        await tab.addScriptTag({ content: client });
        await tab.evaluate((first) => {
          window.node = document.querySelector('[data-fui="toast"]');
          window.take(first);
        }, first);
        await expect(tab.locator('#region')).toBeVisible();
      };
      try {
        await plain(tab, '', { origin: new URL(page.url()).origin });
        // There is no document where React draws for the server.
        const html = await tab.evaluate((code) => {
          new Function('document', 'window', code)();
          return globalThis.drawn('Saved');
        }, server);
        expect(html, 'the page shows it without a script').toContain('Saved');

        const other = html.replace(/<div data-fui="toast".*Saved<\/div><\/div>/, (message) =>
          message.replace('Saved', 'From another server'),
        );
        for (const [markup, first, message] of [
          [html, 'Saved', 'Saved'],
          [other, null, 'From another server'],
          ['', 'Saved', 'Saved'],
        ]) {
          await show(markup, first);
          await expect.poll(texts).toEqual([message]);
          await expect.poll(() => heard(tab)).toEqual([message]);
          if (markup)
            expect(
              await tab.evaluate(
                () => window.node === document.querySelector('[data-fui="toast"]'),
              ),
              'the same message, so nothing jumps',
            ).toBe(true);
          // React draws again, and leaves it alone.
          await tab.evaluate(() => window.setTurn(5));
          await expect(tab.locator('#region')).toHaveAttribute('data-limit', '5');
          expect(await texts()).toEqual([message]);
          // The button that a script has given it works, and the focus goes back.
          await tab.locator('#before').focus();
          await tab.keyboard.press('F6');
          await expect(tab.getByRole('button', { name: 'Dismiss notification' })).toBeFocused();
          await tab.keyboard.press('Enter');
          await expect.poll(texts).toEqual([]);
          await expect(tab.locator('#before')).toBeFocused();
          // One that comes with the next page, and one of the page's own beside it.
          await tab.evaluate(() => {
            window.setMessage('Published');
            window.setTurn(6);
          });
          await expect.poll(texts).toEqual(['Published']);
          await tab.evaluate(() => window.say('Own'));
          await expect.poll(texts).toEqual(['Published', 'Own']);
          await tab.evaluate(() => window.root.unmount());
          await expect(tab.locator('[data-fui="toast"]')).toHaveCount(0);
          expect(await faults()).toEqual([]);
        }

        // It leaves by itself when its time is over.
        await show(html.replace('data-duration="0"', 'data-duration="1000"'), null);
        await expect.poll(texts).toEqual([]);
        expect(await faults()).toEqual([]);
      } finally {
        await tab.close();
      }
    },
  },
};

const both = (all) => async (tools) => {
  for (const run of Object.values(all ?? {})) await run(tools);
};
const inHtml = Object.entries(checks).map(([id, all]) => [id, only('HTML', both(all))]);
export const fixture = true;
export default Object.fromEntries([
  ...inHtml.filter(([id]) => !inReact[id]),
  ...Object.entries(inReact).map(([id, all]) => [
    id,
    (tools) => both(tools.mode === 'React' ? all : checks[id])(tools),
  ]),
]);
