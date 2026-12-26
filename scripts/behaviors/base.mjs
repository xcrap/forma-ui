import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { inChromium } from '../engine.mjs';
import { only } from '../catalog-browser.mjs';
import { patience } from '../patience.mjs';
import { plain, silent } from './standards.mjs';

/*
  What every component stands on: the start and the end of a behavior, messages, words and the text
  to search in. Each key is a catalog id, and the function gets a page of its own.
*/

const region = '<div data-fui="toast-region" id="region" role="status"></div>';
const toasts = (page) => page.locator('[data-fui="toast"]');
/** A message as a server writes it into the page. */
const written = (words, attributes = '', more = '') =>
  `<div data-fui="toast" ${attributes}><div data-part="content">${words}</div>${more}</div>`;
const holding = (messages, attributes = '') =>
  region.replace('></div>', ` ${attributes}>${messages}</div>`);
const wordsOf = (page) =>
  page.locator('[data-fui="toast"] [data-part="content"]').allTextContents();
/** Collects what a screen reader is told directly. */
const hear = (page) =>
  page.addInitScript(() => {
    window.heard = [];
    Element.prototype.ariaNotify = (words) => window.heard.push(words);
  });
const wait = (page, time) =>
  page.evaluate((time) => new Promise((resolve) => setTimeout(resolve, time)), time);

/** A server with a page that the browser may keep, and the files of the library. */
async function flashing() {
  const types = { '.js': 'text/javascript', '.css': 'text/css' };
  const core = new URL('../../packages/core/', import.meta.url);
  const server = createServer(async ({ url }, answer) => {
    if (url.startsWith('/forma/')) {
      const file = new URL(url.slice('/forma/'.length), core);
      const body = await readFile(file).catch(() => null);
      answer.writeHead(body ? 200 : 404, {
        'content-type': types[extname(url)] ?? 'image/svg+xml',
      });
      return answer.end(body);
    }
    answer.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'max-age=600' });
    const list = holding(written('Saved', 'data-duration="0"'));
    answer.end(
      `<!doctype html><title>${url}</title><link rel="icon" href="data:,">` +
        (url === '/list' ? list : '') +
        '<script type="module">import { enhance } from "/forma/src/index.js";' +
        'enhance(); document.documentElement.dataset.done = "";</script>',
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

const checks = {
  toast: {
    'takes over what the server has written, and nothing moves': async (tools) => {
      const { page, expect, assert } = tools;
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await hear(page);
      // The script of a slow connection, long after the message has come in.
      let go;
      const held = new Promise((resolve) => (go = resolve));
      await page.route('**/forma/src/index.js', async (route) => {
        await held;
        await route.continue();
      });
      const icon = '<span data-fui="icon" data-icon="circle-check" aria-hidden="true"></span>';
      const undo = '<button type="button" data-part="action">Undo</button>';
      const ready = plain(
        page,
        // Safari draws a page with hardly a word on it only when all of it is here.
        `<p>${'Words of a page. '.repeat(20)}</p>` +
          holding(
            written(
              'The first story is saved and will be online at nine',
              'data-tone="success" data-duration="0"',
            )
              .replace('><div', '>' + icon + '<div')
              .replace(/<.div>$/, undo + '</div>') +
              written('The second one waits for its pictures', 'data-duration="0"'),
          ),
      );
      // Or a check that fails before it would only say that the page was closed.
      ready.catch(() => {});
      await expect(toasts(page)).toHaveCount(2);
      await expect(page.locator('#region')).toHaveCSS('position', 'fixed');
      const look = () =>
        page.evaluate(async () => {
          // The letters of the page are a file of their own, and words are not as wide before it is
          // here. The layout asks for it. Not fonts.ready, which waits in Safari for the script too.
          document.body.getBoundingClientRect();
          const fonts = Array.from(document.fonts).filter(({ status }) => status === 'loading');
          await Promise.all(fonts.map((font) => font.loaded));
          return Array.from(document.querySelectorAll('[data-fui="toast"], [data-fui="toast"] > *'))
            .filter((part) => part.dataset.part !== 'dismiss')
            .map((part) => {
              const { x, y, width, height } = part.getBoundingClientRect();
              return [part.dataset.part ?? part.dataset.fui, x, y, width, height].join(' ');
            });
        });
      await expect
        .poll(() => page.evaluate(() => document.getAnimations().length), { timeout: patience })
        .toBe(0);
      const before = await look();
      await page.evaluate(() => {
        window.moved = [];
        document.addEventListener('transitionrun', ({ target, propertyName }) => {
          if (target.dataset?.fui === 'toast') window.moved.push(propertyName);
        });
      });
      go();
      await ready;
      await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(2);
      assert.deepEqual(await look(), before, 'it has moved');
      assert.deepEqual(await page.evaluate(() => window.moved), [], 'it has come in again');
      // Once each, and not a second time by the live region that they stand in.
      const words = [
        'The first story is saved and will be online at nine',
        'The second one waits for its pictures',
      ];
      await expect.poll(() => page.evaluate(() => window.heard)).toEqual(words);
      await expect(page.locator('[data-fui="toast"][aria-live="off"]')).toHaveCount(2);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect.poll(() => wordsOf(page)).toEqual(words.slice(1));
      await page.getByRole('button', { name: 'Dismiss notification' }).click();
      await expect(toasts(page)).toHaveCount(0);
    },
    'a message from the server has its time, and an error stays': async ({ page, expect }) => {
      await plain(
        page,
        holding(
          written('Saved', 'data-duration="1000"') +
            written('Not sent', 'data-tone="danger" data-duration="0"'),
        ),
      );
      await expect.poll(() => wordsOf(page)).toEqual(['Not sent']);
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        for (const words of ['One', 'Two', 'Three'])
          notify(document.querySelector('#region'), words, { duration: 0 });
      });
      await expect.poll(() => wordsOf(page)).toEqual(['Not sent', 'One', 'Two', 'Three']);
    },
    'takes what comes later, and not what comes again': async ({ page, expect, assert }) => {
      await hear(page);
      // They stay, however long the machine takes.
      const staying = (words) => written(words, 'data-duration="0"');
      await plain(page, holding(staying('Two') + staying('One'), 'data-position="top"'));
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        notify(document.querySelector('#region'), 'Three', { duration: 0 });
      });
      assert.deepEqual(await wordsOf(page), ['Three', 'Two', 'One'], 'the newest is at the edge');
      const heard = () => page.evaluate(() => window.heard);
      await expect.poll(heard).toEqual(['Two', 'One']);
      // The page that Turbo keeps, and the one that comes back with it.
      await page.evaluate(() => {
        window.kept = document.body.cloneNode(true);
        document.body.replaceWith(document.createElement('body'));
      });
      await page.evaluate(() => document.body.replaceWith(window.kept));
      await expect(toasts(page)).toHaveCount(0);
      await page.evaluate(
        (html) => document.body.insertAdjacentHTML('beforeend', html),
        `<div>${holding(staying('A new region')).replace('id="region"', '')}</div>`,
      );
      // The first one is gone again before it could be said.
      await page.evaluate(
        async ([gone, html]) => {
          const region = document.querySelector('#region');
          region.insertAdjacentHTML('beforeend', gone);
          await new Promise((resolve) => setTimeout(resolve));
          region.lastElementChild.remove();
          region.insertAdjacentHTML('beforeend', html);
        },
        [staying('Gone at once'), staying('In the old one')],
      );
      await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(2);
      await expect.poll(heard).toEqual(['Two', 'One', 'A new region', 'In the old one']);
      await page.evaluate(() => dispatchEvent(new Event('pagehide')));
      await expect(toasts(page), 'the page is kept for Back').toHaveCount(0);
    },
    'a message that the page takes out is gone for the others too': async (tools) => {
      const { page, expect } = tools;
      const long = 'A message that needs more than one line, because it says a good deal. '.repeat(
        3,
      );
      const staying = (words) => written(words, 'data-duration="0"');
      await plain(
        page,
        '<button id="before">Before</button>' + holding(staying('One') + staying(long)),
      );
      await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(2);
      const front = () =>
        page.evaluate(() => {
          const last = [...document.querySelectorAll('[data-fui="toast"]')].at(-1);
          const said = document.querySelector('#region').style.getPropertyValue('--_front');
          return parseFloat(said) - last.offsetHeight;
        });
      await expect.poll(front).toBe(0);
      const { width, height } = page.viewportSize();
      const tall = () =>
        toasts(page)
          .last()
          .evaluate((toast) => toast.offsetHeight);
      const wide = await tall();
      await page.setViewportSize({ width: 320, height });
      await expect.poll(tall).toBeGreaterThan(wide);
      await expect.poll(front, 'after a phone was turned').toBe(0);
      await page.setViewportSize({ width, height });
      await page.locator('#before').focus();
      await page.getByRole('button', { name: 'Dismiss notification' }).last().focus();
      await toasts(page)
        .last()
        .evaluate((toast) => toast.remove());
      await expect.poll(front, 'the height of the pile').toBe(0);
      await expect(page.locator('#before'), 'the focus goes back').toBeFocused();
      // One of the script says that it has gone, and the last one leaves nothing on top of the page.
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        const onDismiss = (reason) => (window.reason = reason);
        notify(document.querySelector('#region'), 'Two', { duration: 0, onDismiss });
      });
      await expect(page.locator('#region:popover-open')).toHaveCount(1);
      await page.evaluate(() => document.querySelector('#region').replaceChildren());
      await expect.poll(() => page.evaluate(() => window.reason)).toBe('program');
      await expect(page.locator('#region:popover-open')).toHaveCount(0);
    },
    'does not say it again after Back': async ({ page, expect, assert }) => {
      const { server, origin } = await flashing();
      // A page whose requests a check has answered itself no longer uses the cache of the browser.
      const tab = await page.context().browser().newPage();
      tab.setDefaultTimeout(patience);
      try {
        await tab.goto(origin + '/list');
        await expect(tab.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(1);
        await tab.goto(origin + '/next');
        await tab.goBack();
        await tab.locator('html[data-done]').waitFor({ state: 'attached' });
        const kept = await tab.evaluate(() => {
          const [{ type, transferSize }] = performance.getEntriesByType('navigation');
          return type === 'back_forward' && !transferSize;
        });
        assert.ok(kept, 'the browser has not kept the page, so this proves nothing');
        await expect(toasts(tab)).toHaveCount(0);
      } finally {
        await tab.close();
        server.closeAllConnections();
        server.close();
      }
    },
    'without a script it is a message like any other': async ({ page, expect }) => {
      await silent(page, holding(written('Saved', 'data-tone="success"')), async (tab) => {
        await expect(toasts(tab)).toBeVisible();
        const room = await toasts(tab).evaluate((toast) => {
          const style = getComputedStyle(toast);
          const inside = toast.clientWidth - 2 * parseFloat(style.paddingInlineEnd);
          return inside - toast.firstElementChild.offsetWidth;
        });
        expect(Math.round(room), 'room for a button that never comes').toBe(0);
      });
    },
    'its time waits until somebody looks at the page': async ({ page, expect }) => {
      await plain(page, region);
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        window.away = true;
        Object.defineProperty(document, 'hidden', { get: () => window.away });
        notify(document.querySelector('#region'), 'Export ready', { duration: 1000 });
      });
      await wait(page, 1500);
      await expect(toasts(page), 'it has gone while nobody was there').toHaveCount(1);
      await page.evaluate(() => {
        window.away = false;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await expect(toasts(page)).toHaveCount(0);
    },
    'stays with a time that has no end': async ({ page, expect }) => {
      await plain(page, region);
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        for (const duration of [Infinity, 30 * 24 * 3_600_000])
          notify(document.querySelector('#region'), 'For ' + duration, { duration });
      });
      await wait(page, 1000);
      await expect(toasts(page)).toHaveCount(2);
    },
    'says the outcome on the page that is there by then': async ({ page, expect }) => {
      await plain(page, '<p>First</p>');
      await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        const work = new Promise((resolve) => (window.done = resolve));
        notify.promise(work, { loading: 'Saving…', success: 'Saved', error: 'Not saved' });
      });
      await expect(toasts(page)).toContainText('Saving…');
      await page.evaluate(() => {
        document.body.replaceWith(document.createElement('body'));
        window.done();
      });
      await expect(toasts(page)).toContainText('Saved');
    },
    'a mistake of the page does not keep it': async ({ page, expect }) => {
      await plain(page, region);
      const heard = await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        const heard = [];
        addEventListener('error', (event) => {
          event.preventDefault();
          heard.push(event.message);
        });
        const show = (options) => notify(document.querySelector('#region'), 'Upload', options);
        // An empty file: nothing of nothing.
        show({ progress: 0 }).update('Upload', { progress: 0 / 0 });
        show({
          onDismiss() {
            throw new Error('Mistake');
          },
        })();
        return heard;
      });
      expect(heard.join()).toContain('Mistake');
      await expect(toasts(page)).toHaveCount(0);
    },
    'many at once do not stop the page': async ({ page, expect, assert }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await plain(page, region);
      const alive = await page.evaluate(async () => {
        const { notify } = await import('/forma/src/index.js');
        const { animate } = Element.prototype;
        let count = 0;
        Element.prototype.animate = function (...given) {
          count++;
          return animate.apply(this, given);
        };
        for (let index = 0; index < 60; index++)
          notify(document.querySelector('#region'), 'File ' + index);
        Element.prototype.animate = animate;
        return [count, document.querySelectorAll('[data-fui="toast"]').length];
      });
      // Three that stay and three on their way out, however many there were.
      assert.ok(alive[1] <= 7, alive[1] + ' messages in the page');
      assert.ok(alive[0] < 60 * 14, alive[0] + ' movements for 60 messages');
      await expect(toasts(page)).toHaveCount(3);
    },
  },
  tabs: {
    'starts when the server turns something else into it': async ({ page, expect, assert }) => {
      await plain(
        page,
        `<div id="place"></div>
         <template id="menu"><div data-fui="dropdown"><button type="button" popovertarget="panel">Menu</button>
           <div data-part="panel" popover id="panel"><a href="#x">One</a></div></div></template>
         <template id="tabs"><div data-fui="tabs"><div role="tablist">
           <button type="button" role="tab" aria-controls="a" aria-selected="true">A</button>
           <button type="button" role="tab" aria-controls="b">B</button></div>
           <div role="tabpanel" id="a">First</div><div role="tabpanel" id="b">Second</div></div></template>
         <template id="copy"><button type="button" data-fui="button" data-copy="x">Copy</button></template>
         <template id="open"><button type="button" data-fui="button" data-dialog-open="more">Open</button></template>
         <dialog data-fui="dialog" id="more">More</dialog>`,
      );
      // As Turbo and idiomorph do: an element stays when the name of its tag is the same.
      const morph = (id) =>
        page.evaluate((id) => {
          function change(from, to) {
            for (const name of from.getAttributeNames())
              if (!to.hasAttribute(name)) from.removeAttribute(name);
            for (const { name, value } of to.attributes) from.setAttribute(name, value);
            from.replaceChildren(...to.cloneNode(true).childNodes);
          }
          const place = document.querySelector('#place');
          const wanted = document.querySelector('#' + id).content.firstElementChild;
          const now = place.firstElementChild;
          if (now?.localName === wanted.localName) change(now, wanted);
          else place.replaceChildren(wanted.cloneNode(true));
        }, id);
      await morph('menu');
      await expect(page.locator('[data-fui="dropdown"]')).toHaveAttribute('data-mounted');
      await morph('tabs');
      await page.getByRole('tab', { name: 'B' }).click();
      await expect(page.getByRole('tabpanel')).toHaveText('Second');
      await morph('copy');
      await expect(page.locator('#place button')).toHaveAttribute('data-mounted');
      await morph('open');
      await page.getByRole('button', { name: 'Open' }).click();
      await expect(page.locator('#more')).toBeVisible();
      assert.equal(await page.locator('#place > [data-mounted]').count(), 1);
    },
    'starts and stops as its parts come and go': async ({ page, expect, assert }) => {
      const picture =
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/%3E";
      await plain(
        page,
        `<div data-fui="checkbox-group" role="group" aria-label="Rows">
           ${['all', 'a', 'b'].map((id) => `<label><input type="checkbox" data-fui="checkbox" id="${id}" />${id}</label>`).join('')}</div>
         <div data-fui="callout" id="note"><p>Hello</p><button type="button" id="close">Close</button></div>
         <span id="person"><img src="${picture}" alt="Ada" /></span>
         <div data-fui="gallery" id="photos"><ul data-part="items"><li>
           <a data-part="picture" href="${picture}"><img src="${picture}" alt="Sky" /></a></li></ul></div>
         <div id="many">${'<p>Row</p>'.repeat(3000)}</div>`,
      );
      // Morphing changes attributes and children in place, and the elements stay.
      const set = (id, name, value) =>
        page.evaluate(
          ([id, name, value]) => {
            const node = document.getElementById(id);
            if (value === null) node.removeAttribute(name);
            else node.setAttribute(name, value);
            return new Promise((resolve) => setTimeout(resolve, 50));
          },
          [id, name, value],
        );
      await set('all', 'data-select-all', '');
      await page.locator('#all').click();
      await expect(page.locator('#b'), 'a box became the one for all').toBeChecked();
      await set('all', 'data-select-all', null);
      await page.locator('#all').click();
      await expect(page.locator('#b'), 'and is a plain one again').toBeChecked();

      const note = page.locator('#note');
      await set('close', 'data-part', 'dismiss');
      await expect(note, 'its button has come').toHaveAttribute('data-mounted');
      await set('close', 'data-part', null);
      await expect(note, 'and it has gone').not.toHaveAttribute('data-mounted');
      await page.locator('#close').click();
      await expect(note).toBeVisible();
      await set('close', 'data-part', 'dismiss');
      await page.locator('#close').click();
      await expect(note).toBeHidden();

      const image = page.locator('#person img');
      await set('person', 'data-fui', 'avatar');
      await expect(image, 'what is around it counts too').toHaveAttribute('data-mounted');
      await set('person', 'data-fui', null);
      await expect(image).not.toHaveAttribute('data-mounted');

      await set('photos', 'data-viewer', '');
      const opens = async () => {
        await page.locator('#photos a').click();
        await expect(page.locator('dialog[open]')).toBeVisible();
      };
      await opens();

      // One change in a long list asks what is around it, and never the whole page.
      const looks = await page.evaluate(async () => {
        const { matches } = Element.prototype;
        let count = 0;
        Element.prototype.matches = function (selector) {
          count++;
          return matches.call(this, selector);
        };
        document.querySelector('#many').children[1500].append(document.createElement('b'));
        await new Promise((resolve) => setTimeout(resolve, 50));
        Element.prototype.matches = matches;
        return count;
      });
      assert.ok(looks < 60, looks + ' looks for one change among 3000 rows');
    },
    'one that cannot let go does not keep the others': async ({ page, assert }) => {
      await plain(page, '');
      const live = await page.evaluate(async () => {
        const { enhanceWith } = await import('/forma/src/behaviors.js');
        addEventListener('error', (event) => event.preventDefault());
        let live = 0;
        const fails = () => () => {
          throw new Error('Mistake');
        };
        const counts = () => {
          live++;
          return () => live--;
        };
        document.body.innerHTML = '<div><i></i><b></b><b></b></div>';
        enhanceWith([
          ['i', fails],
          ['b', counts],
        ]);
        document.body.replaceChildren();
        await new Promise((resolve) => setTimeout(resolve, 50));
        return live;
      });
      assert.equal(live, 0);
    },
  },
  select: {
    'finds a word in a Turkish browser': async ({ page, expect }) => {
      const context = await page.context().browser().newContext({ locale: 'tr-TR' });
      const turkish = await context.newPage();
      try {
        await plain(
          turkish,
          `<label for="city">City</label><div data-fui="select-menu" data-search><select id="city">
             <option>Ankara</option><option>&#304;stanbul</option><option>Isparta</option></select></div>`,
          { origin: new URL(page.url()).origin },
        );
        await turkish.getByRole('button', { name: 'City' }).click();
        for (const [typed, found] of [
          ['istan', 'İstanbul'],
          ['ıspar', 'Isparta'],
          ['ispar', 'Isparta'],
        ]) {
          await turkish.getByRole('combobox').fill(typed);
          await expect(turkish.getByRole('option'), typed).toHaveText([found]);
        }
      } finally {
        await context.close();
      }
    },
  },
  button: {
    'is free again when somebody else sends its form after all': async ({ page, expect }) => {
      await plain(
        page,
        '<form data-busy="auto" action="/answer"><button data-fui="button">Save</button></form>',
      );
      await page.evaluate(() => {
        window.sent = 0;
        // After ours, and on the window like ours.
        addEventListener('submit', (event) => {
          event.preventDefault();
          window.sent++;
        });
      });
      const button = page.getByRole('button', { name: 'Save' });
      for (const time of [1, 2]) {
        await button.click();
        await expect(button).not.toHaveAttribute('aria-busy');
        expect(await page.evaluate(() => window.sent)).toBe(time);
      }
    },
  },
  resizable: {
    'keeps nothing of the buttons beside a handle': async ({ page, expect, assert }) => {
      if (!inChromium) return;
      await plain(
        page,
        `<div data-fui="resizable" style="inline-size: 60rem; block-size: 10rem">
           <div data-part="panel">One</div><div data-part="handle" role="separator" tabindex="0" aria-label="Size"></div>
           <div data-part="panel">Two</div></div>`,
      );
      const session = await page.context().newCDPSession(page);
      const count = async () => {
        await session.send('HeapProfiler.collectGarbage');
        return (await session.send('Memory.getDOMCounters')).nodes;
      };
      const steps = page.locator('[data-part="steps"]');
      const press = async () => {
        await page.getByRole('separator').click();
        await expect(steps).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(steps).toHaveCount(0);
      };
      await press();
      const before = await count();
      for (let round = 0; round < 6; round++) await press();
      const more = (await count()) - before;
      assert.ok(more < 10, more + ' more nodes after six clicks');
    },
  },
  navbar: {
    'Escape closes an unfolded menu in a shadow root': async ({ page, expect }) => {
      await page.setViewportSize({ width: 380, height: 700 });
      await plain(page, '<div id="host"></div>');
      await page.evaluate(async () => {
        const { enhance } = await import('/forma/src/index.js');
        const root = document.querySelector('#host').attachShadow({ mode: 'open' });
        root.innerHTML = `<link rel="stylesheet" href="/forma/styles/index.css">
          <nav data-fui="navbar" aria-label="Main"><button data-part="trigger" type="button" aria-expanded="false" aria-controls="links">Menu</button>
          <div data-part="links" id="links"><div data-fui="dropdown"><button type="button" popovertarget="panel">More</button>
          <div data-part="panel" popover id="panel"><a href="#x">One</a></div></div></div></nav>`;
        enhance(root);
      });
      await page.getByRole('button', { name: 'Menu' }).click();
      const more = page.getByRole('button', { name: 'More' });
      await more.click();
      await expect(more).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(more).toHaveAttribute('aria-expanded', 'false');
    },
  },
  calendar: {
    'has the language of the page around a shadow root': async ({ page, assert }) => {
      await plain(page, '');
      const said = await page.evaluate(async () => {
        const { localeOf } = await import('/forma/src/locale.js');
        const { setWords, word } = await import('/forma/src/words.js');
        setWords('pt', { doneLabel: 'Pronto' });
        setWords('zh', { doneLabel: '完成' });
        setWords('zh-Hant', { doneLabel: '完成了' });
        const host = document.body.appendChild(document.createElement('div'));
        const inner = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('p'));
        const ask = (lang) => {
          document.documentElement.lang = lang;
          return [localeOf(inner), word(inner, 'doneLabel')].join(' ');
        };
        const link = document.createElement('a');
        link.href = 'https://example.com/';
        return [...['pt', 'zh-Hant-TW', 'zh-CN', 'de'].map(ask), word(link, 'doneLabel')];
      });
      assert.deepEqual(said, ['pt Pronto', 'zh-Hant-TW 完成了', 'zh-CN 完成', 'de Done', 'Done']);
    },
  },
};

export const fixture = true;

/** They are about the behaviors on the page, which are the same in React. */
export default Object.fromEntries(
  Object.entries(checks).map(([id, all]) => [
    id,
    only('HTML', async (tools) => {
      for (const [name, run] of Object.entries(all))
        await run(tools).catch((error) => {
          throw new Error(name + ': ' + error.message);
        });
    }),
  ]),
);
