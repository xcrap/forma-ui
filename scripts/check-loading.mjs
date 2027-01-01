import assert from 'node:assert/strict';
import { glob, readFile } from 'node:fs/promises';
import { expect, patience, quietOf, watch as watchPage } from './patience.mjs';
import { addressOf } from '../catalog/addresses.ts';
import { join } from 'node:path';
import {
  site,
  componentIds,
  openComponent,
  share,
  withCatalog,
  workers,
} from './catalog-browser.mjs';
import { catalogData } from './catalog-data.mjs';

/*
  How the site loads: the title is there with the first paint, nothing moves afterwards, an example
  is never empty, and a small change does not make the browser style the whole page again.
*/

/** The title of a page and the sentence below it: their words, places and letters. */
const title = (page) =>
  page.evaluate(() => {
    const heading = document.querySelector('#main-content h1');
    return [heading, heading?.nextElementSibling].map((part) => {
      if (!part) return 'missing';
      const { x, y, width, height } = part.getBoundingClientRect();
      const { font, color } = getComputedStyle(part);
      const place = [x, y, width, height].map((value) => Math.round(value * 10) / 10);
      return [part.innerHTML, ...place, font, color].join(' ');
    });
  });

/**
 * A component that asks `use` only when something is missing draws a page twice, with an error, when
 * the missing part arrives in between. It happens too rarely for a browser to show it here.
 */
async function checkUse() {
  const sometimes = /(\?\?|\|\||&&|\?|:)\s*use\(/;
  assert.match('here.get(id) ?? use(request)', sometimes);
  // Asks for the kind of a child, and that is the same in every drawing with this child.
  const allowed = 'packages/react/src/awaited-child.ts';
  const found = [];
  let files = 0;
  for await (const file of glob(['catalog/**/*.{ts,tsx}', 'packages/react/src/**/*.{ts,tsx}'])) {
    files++;
    if (file !== allowed && sometimes.test(await readFile(file, 'utf8'))) found.push(file);
  }
  assert.ok(files > 200, 'The sources were read');
  assert.deepEqual(found, [], 'A component has to ask `use` every time');
}

/** The file of a page draws its title. The page puts the same in its place. */
async function checkTitles(browser, origin, size) {
  const routes = Object.keys((await catalogData()).intros);
  assert.ok(routes.length > 80, 'Every page has its title');
  const faults = [];
  async function worker() {
    // A held request in one worker must not block the others.
    const page = await browser.newPage({ viewport: size, reducedMotion: 'reduce' });
    page.setDefaultTimeout(patience);
    let held;
    let client;
    // Keep every navigation cold. Only pause the main script instead of routing
    // every stylesheet, font and module through Playwright.
    if (browser.browserType().name() === 'chromium') {
      client = await page.context().newCDPSession(page);
      await client.send('Network.setCacheDisabled', { cacheDisabled: true });
    } else {
      await page.route('**/assets/main-*.js', async (route) => {
        await held.promise;
        await route.continue();
      });
    }
    while (routes.length) {
      const route = routes.shift();
      await page.goto('about:blank');
      if (client)
        await client.send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/main-*.js' }] });
      else held = Promise.withResolvers();
      await page.goto(origin + addressOf(route), { waitUntil: 'commit' });
      // Wait in the page for the first paint. The script stays on hold until we read the title.
      await page.waitForFunction(() => performance.getEntriesByName('first-paint').length);
      await expect(page.locator('.still h1')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const early = await title(page);
      // What is there for a browser without JavaScript never shows in one that has it.
      await expect(page.locator('[class^="without-script"]'), route).toHaveCount(0);
      // Disabling interception releases pending requests in this page, with no detached
      // callback to mask an assertion in another worker when the browser closes.
      if (client) await client.send('Fetch.disable');
      else held.resolve();
      await expect(
        page.locator('#main-content:not(.still) h1').first(),
        route + ' at ' + size.width + 'px',
      ).toBeVisible();
      const drawn = await title(page);
      if (early.join() !== drawn.join())
        faults.push(
          `${route} at ${size.width}px\n  ${early.join('\n  ')}\n  ${drawn.join('\n  ')}`,
        );
    }
    await page.close();
  }
  await Promise.all(Array.from({ length: workers }, worker));
  assert.deepEqual(faults, [], 'A title moves or changes when its page is drawn');
}

/** Watches a page from its first frame: what moves, what is empty, and when the title is gone. */
function watch() {
  if (window !== top) return;
  const seen = (window.seen = { moved: [], empty: 0, untitled: 0, heights: {} });
  const name = (node) =>
    node?.nodeType === 1
      ? node.localName + (node.className ? '.' + String(node.className).split(' ')[0] : '')
      : '?';
  new PerformanceObserver((list) => {
    for (const { value, hadRecentInput, sources } of list.getEntries())
      if (!hadRecentInput)
        seen.moved.push(value.toFixed(4) + ' ' + sources.map((s) => name(s.node)));
  }).observe({ type: 'layout-shift', buffered: true });
  let titled = false;
  const look = () => {
    const shown = Boolean(document.querySelector('#main-content h1')?.checkVisibility());
    if (shown) titled = true;
    else if (titled) seen.untitled++;
    const stage = document.querySelector('.lab-stage');
    if (stage) {
      const preview = stage.querySelector('.native-preview, .react-example');
      const drawn = preview?.matches('[data-drawn], .react-example');
      const still = preview?.querySelector('.native-still [data-fui]');
      if (!drawn && !still?.checkVisibility()) seen.empty++;
      // By title, because the page before stays for a frame after its address has gone.
      const page = document.querySelector('#main-content h1').textContent;
      (seen.heights[page] ??= []).push(Math.round(stage.getBoundingClientRect().height));
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** A component page on a line on which each file takes its time, and then a click to the next. */
async function checkPage(browser, origin, id, next, size) {
  const page = await browser.newPage({ viewport: size });
  await page.addInitScript(watch);
  // Longer than the header waits for the page, so the title has to stay on its own for a while.
  await page.route('**/assets/Detail-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  await page.route('**/forma/src/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  const where = `${id} at ${size.width}px`;
  const settled = async () => {
    await expect(page.locator('.lab-stage .native-preview')).toHaveAttribute('data-drawn', 'true');
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    return page.evaluate(() => {
      const title = document.querySelector('#main-content h1').textContent;
      return { ...window.seen, heights: [...new Set(window.seen.heights[title])] };
    });
  };
  const verify = ({ moved, empty, untitled, heights }, what) => {
    assert.deepEqual(moved, [], what + ' moves while it loads');
    assert.equal(untitled, 0, what + ' loses its title for a while');
    assert.equal(empty, 0, what + ' shows an empty stage');
    assert.equal(heights.length, 1, `${what}: the stage is ${heights.join(', then ')} px high`);
  };
  await page.goto(origin + addressOf(id));
  verify(await settled(), where);
  await page.evaluate(() => {
    window.seen.moved.length = 0;
  });
  // The menu of a phone would have to be opened first. The address leads the same way.
  await page.evaluate((address) => location.assign(address), addressOf(next));
  await expect(page.locator('.detail-stage').first()).toHaveAttribute('data-example', next);
  await expect(page.locator('.doc-import')).toContainText(`data-fui="${next}"`);
  verify(await settled(), `${next} after ${where}`);
  await page.close();
}

/** Opens the page of a component, and gives its examples once all of them are there. */
async function allExamples(page, origin, id) {
  await page.goto(origin + addressOf(id));
  // Let the browser signal the last section on the frame it arrives, before checking the page.
  await page.waitForFunction(() => !!document.querySelector('[data-doc-section="reference"]'));
  await expect(page.locator(`.detail-stage[data-example="${id}"]`).first()).toBeAttached();
  await expect(page.locator('[data-doc-section="reference"]')).toBeAttached();
  await expect(
    page.locator('[data-doc-example]:not(:has(.native-preview))'),
    id + ' has all of its examples',
  ).toHaveCount(0);
  return page.locator('.native-preview');
}

/** On a busy page the browser tells of several changes at once: still far away, and then in view. */
function tellTogether() {
  const Native = window.IntersectionObserver;
  window.IntersectionObserver = class extends Native {
    constructor(tell, options) {
      const far = ({ target }) => ({ target, isIntersecting: false });
      super((all, observer) => tell([...all.map(far), ...all], observer), options);
    }
  };
}

/** What waits for the reader to come near starts then, however busy the page is. */
async function checkBusy(browser, origin) {
  const context = await browser.newContext({ viewport: wide, reducedMotion: 'reduce' });
  await context.addInitScript(tellTogether);
  const page = await context.newPage();
  const example = (await allExamples(page, origin, 'button')).last();
  await example.scrollIntoViewIfNeeded();
  await expect(example, 'The last example starts').toHaveAttribute('data-drawn', 'true');
  await page.goto(origin + addressOf('showcase'));
  const site = page.locator('.show-frame').last();
  await site.scrollIntoViewIfNeeded();
  await expect(site.locator('iframe[data-ready]'), 'The last site is shown').toBeAttached();
  await context.close();
}

/** Somebody changes an option and is already on the way to another page, on a slow line. */
async function checkLeaving(browser, origin) {
  const page = await browser.newPage({ viewport: wide });
  await openComponent(page, origin, 'card');
  await page.route('**/assets/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.evaluate(() => {
    document.querySelector('.lab-fields [role="menuitemradio"][aria-checked="false"]').click();
    location.assign('/components/tooltip/');
  });
  await expect(page.locator('.detail-stage').first()).toHaveAttribute('data-example', 'tooltip');
  assert.equal(
    await page.evaluate(() => location.pathname),
    '/components/tooltip/',
    'The address stays',
  );
  await page.close();
}

/** Compares the last frame of the picture of each example with the first of the live one. */
function compare() {
  if (window !== top) {
    // An example can be ready before its picture has been seen, so it waits for that.
    const wait = new Promise((resolve) => {
      const ask = () => (top.pictured.has(frameElement) ? resolve() : setTimeout(ask, 10));
      ask();
    });
    let ready;
    Object.defineProperty(window, 'drawn', {
      get: () => ready,
      set: (drawn) => void (ready = Promise.all([drawn, wait])),
    });
    return;
  }
  const found = (window.swaps = { faults: [], done: 0 });
  const pictures = new Map();
  const pictured = (window.pictured = new WeakSet());
  /**
   * Every component in the example: where it is, how large it is, and all of the words. Not those of a
   * clock that runs, which says something else a second later.
   */
  const shape = (content, { left, top }) => ({
    words: [...content.querySelectorAll('[data-fui="timer"][data-running] time')]
      .reduce((words, { innerText }) => words.replace(innerText, ''), content.innerText)
      .replace(/\s+/g, ' ')
      .trim(),
    boxes: [...content.querySelectorAll('[data-fui]')]
      .filter(
        (element) =>
          element.checkVisibility({ visibilityProperty: true }) &&
          element.offsetWidth * element.offsetHeight,
      )
      .map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { name: element.dataset.fui, place: [x + left, y + top, width, height] };
      }),
  });
  const look = () => {
    for (const preview of document.querySelectorAll('.native-preview')) {
      const box = preview.getBoundingClientRect();
      const edge = { left: -box.left, top: -box.top };
      const still = preview.querySelector('.native-still > *');
      if (still) {
        // The components in the picture start when the frame is made.
        const frame = preview.querySelector('iframe');
        if (frame) {
          pictures.set(preview, { ...shape(still, edge), height: box.height });
          pictured.add(frame);
        }
        continue;
      }
      const before = pictures.get(preview);
      if (!before) continue;
      pictures.delete(preview);
      const frame = preview.querySelector('iframe');
      const { left, top } = frame.getBoundingClientRect();
      const after = shape(frame.contentDocument.querySelector('main'), {
        left: left + edge.left,
        top: top + edge.top,
      });
      const where = frame.getAttribute('aria-label') + ': ';
      const tell = (place) => place.map(Math.round).join(' ');
      found.done++;
      if (Math.abs(before.height - box.height) > 1)
        found.faults.push(`${where}the height goes from ${before.height} to ${box.height}`);
      if (before.words !== after.words)
        found.faults.push(`${where}"${before.words}" becomes "${after.words}"`);
      const moved = after.boxes.find(({ name, place }, index) => {
        const old = before.boxes[index];
        return name !== old?.name || place.some((value, at) => Math.abs(value - old.place[at]) > 1);
      });
      if (moved) {
        const old = before.boxes[after.boxes.indexOf(moved)];
        found.faults.push(
          `${where}${moved.name} goes from ${old ? tell(old.place) : 'nowhere'} to ${tell(moved.place)}`,
        );
      }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** The picture that holds the place of an example is the example, down to the pixel. */
async function checkExamples(browser, origin, size) {
  const ids = await componentIds();
  const context = await browser.newContext({ viewport: size, reducedMotion: 'reduce' });
  await context.addInitScript(compare);
  const faults = [];
  let all = 0;
  async function worker() {
    const page = await context.newPage();
    page.setDefaultTimeout(patience);
    const watched = await watchPage(page);
    while (ids.length) {
      const id = ids.shift();
      await page.goto('about:blank');
      const previews = await allExamples(page, origin, id);
      const count = await previews.count();
      for (let at = 0; at < count; at++)
        try {
          // A preview often finishes as soon as it scrolls into view. Test it immediately
          // and on each subsequent frame without scrolling again on every retry.
          await page.waitForFunction((index) => {
            const node = document.querySelectorAll('.native-preview')[index];
            if (!node) return false;
            if (window.swaps.at !== index) {
              node.scrollIntoView({ block: 'center', behavior: 'instant' });
              window.swaps.at = index;
            }
            return node.dataset.drawn === 'true';
          }, at);
        } catch (error) {
          const frozen = await watched.frozen();
          const what = frozen ? 'the page ' + frozen : error.message;
          throw new Error(`${id}, example ${at + 1}: ${what}`, { cause: error });
        }
      const { swaps, drawn } = await page.evaluate(async () => {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        return { swaps: window.swaps, drawn: document.querySelectorAll('.native-preview').length };
      });
      all += drawn;
      if (swaps.done !== drawn) faults.push(`${id}: ${swaps.done} pictures for ${drawn} examples`);
      faults.push(...swaps.faults);
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  assert.deepEqual(faults, [], `Examples that change when they start, at ${size.width}px`);
  assert.ok(all > 400, all + ' examples were compared');
  await context.close();
}

/**
 * The pages of the showcase on the line of a slow phone. A script fills their lists, and their letters
 * and icons are files of their own, so each of these could push the others around.
 */
async function checkShowcase(browser, origin, size) {
  const files = await Array.fromAsync(
    glob('examples/{html/{admin,cms,norte,saldo,turno},react/promptdeck}/**/index.html'),
  );
  assert.ok(files.length > 20, files.length + ' pages were found');
  const left = files.map((file) => '/' + file.replace('index.html', '')).sort();
  const faults = [];
  const isMobile = size.width < 500;
  async function worker() {
    while (left.length) {
      const path = left.shift();
      const context = await browser.newContext({ viewport: size, isMobile, hasTouch: isMobile });
      const page = await context.newPage();
      const quiet = quietOf(page);
      const client = await context.newCDPSession(page);
      await client.send('Network.enable');
      await client.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 506,
        downloadThroughput: 180_000,
        uploadThroughput: 84_375,
      });
      await page.addInitScript(() => {
        window.moved = [];
        new PerformanceObserver((list) => {
          for (const { value, sources } of list.getEntries())
            for (const { node, previousRect: from, currentRect: to } of sources)
              window.moved.push(
                [
                  value.toFixed(4),
                  node?.outerHTML?.replace(/\s+/g, ' ').slice(0, 90) ?? node?.data,
                  `from ${from.x},${from.y} ${from.width}×${from.height}`,
                  `to ${to.x},${to.y} ${to.width}×${to.height}`,
                ].join(' '),
              );
        }).observe({ type: 'layout-shift', buffered: true });
        // Chrome can look at a form before the styles are here. Its controls then fade in from the
        // look of the browser.
        window.faded = 0;
        const controls = '[data-fui="button"], [data-fui="input"], [data-fui="select"]';
        addEventListener(
          'transitionrun',
          ({ target, propertyName }) => {
            if (propertyName === 'background-color' && target.matches(controls)) window.faded++;
          },
          true,
        );
      });
      await page.goto(origin + path, { waitUntil: 'load' });
      await expect(page.locator('h1').first(), path + ' shows its content').toBeVisible();
      // What comes later than the page itself: a chart, and letters that nobody asked for early.
      await quiet();
      const { moved, faded, described, waits } = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => setTimeout(resolve, 500));
        return {
          moved: window.moved,
          faded: window.faded,
          described: !!document.querySelector('meta[name="description"]')?.content,
          // Chrome can paint a page that is still arriving, and half a button grows with the rest.
          waits: !!document.querySelector('link[rel="expect"][href="#main"][blocking="render"]'),
        };
      });
      // A response can pause between the account name and the role. Compare both layouts
      // in one frame so the check doesn't depend on where the network happens to pause.
      if (path === '/examples/html/admin/' && !isMobile) {
        const steady = await page.locator('#account > button').evaluate((button) => {
          const name = button.querySelector('strong');
          const role = button.querySelector('small');
          const icon = button.querySelector('[data-icon="chevrons-up-down"]');
          const positions = () => {
            const { top, height } = button.getBoundingClientRect();
            const arrow = getComputedStyle(button, '::after').content;
            return [top, height, name.getBoundingClientRect().top, arrow];
          };
          const complete = positions();
          icon.remove();
          role.remove();
          const partial = positions();
          name.after(role);
          button.append(icon);
          return { complete, partial };
        });
        assert.deepEqual(
          steady.partial,
          steady.complete,
          'The account stays put as its role arrives',
        );
      }
      faults.push(...moved.map((what) => `${path}: ${what}`));
      if (faded) faults.push(`${path}: ${faded} controls fade in from the look of the browser`);
      if (!described) faults.push(path + ' has no description');
      if (!waits) faults.push(path + ' can be painted before all of it is here');
      await context.close();
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  assert.deepEqual(faults, [], `Showcase pages that move while they load, at ${size.width}px`);
}

/** Charts that start together measure together, and none is drawn again for nothing. */
async function checkCharts(browser, origin) {
  const chart = `<figure data-fui="chart" data-variant="bar"><figcaption>Visits</figcaption><div data-part="plot"></div><table>
    <thead><tr><th>Day</th><th>Visits</th></tr></thead><tbody><tr><th>Mon</th><td>12</td></tr><tr><th>Tue</th><td>30</td></tr></tbody></table></figure>`;
  const page = await browser.newPage();
  await page.route('**/charts.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" data-fui="page" data-theme="light">
        <link rel="stylesheet" href="/forma/styles/index.css"><main>${chart.repeat(12)}</main>`,
    }),
  );
  await page.goto(origin + '/charts.html');
  const reads = await page.evaluate(async () => {
    // Each turn from changing the page to measuring it lays the page out again.
    let changed = false;
    let turns = 0;
    const measure = SVGTextContentElement.prototype.getComputedTextLength;
    SVGTextContentElement.prototype.getComputedTextLength = function (...all) {
      if (changed) turns++;
      changed = false;
      return measure.apply(this, all);
    };
    for (const name of ['append', 'prepend', 'setAttribute']) {
      const usual = Element.prototype[name];
      Element.prototype[name] = function (...all) {
        if (this.isConnected) changed = true;
        return usual.apply(this, all);
      };
    }
    const { enhance, whenReady } = await import('/forma/src/index.js');
    enhance();
    await whenReady();
    await document.fonts.ready;
    return turns;
  });
  const drawings = page.locator('[data-fui="chart"] svg');
  await expect(drawings).toHaveCount(12);
  assert.ok(reads < 12, `12 charts lay the page out ${reads} times when they start`);
  const again = (theme) =>
    page.evaluate(async (value) => {
      const before = document.querySelector('[data-fui="chart"] svg');
      document.documentElement.dataset.theme = value;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return before !== document.querySelector('[data-fui="chart"] svg');
    }, theme);
  assert.equal(await again('light'), false, 'The theme that is there already draws no chart again');
  assert.equal(await again('dark'), true, 'Another theme draws the charts again');
  await page.close();
}

/** How many elements the browser styles while something happens, and how often a script waits for a layout. */
async function traced(page, act) {
  const client = await page.context().newCDPSession(page);
  const events = [];
  client.on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await client.send('Tracing.start', {
    transferMode: 'ReportEvents',
    categories: 'devtools.timeline,disabled-by-default-devtools.timeline.stack',
  });
  await act();
  const complete = new Promise((resolve) => client.once('Tracing.tracingComplete', resolve));
  await client.send('Tracing.end');
  await complete;
  await client.detach();
  return {
    styled: events
      .filter(({ name }) => name === 'UpdateLayoutTree')
      // One that was still going on when the recording ended has no number. It belongs to a later
      // frame, because the change itself has been measured by then.
      .reduce((sum, { args }) => sum + (args.elementCount ?? 0), 0),
    forced: events
      .filter(({ name, args }) => name === 'Layout' && args.beginData?.stackTrace)
      .map(({ args }) => args.beginData.stackTrace[0]),
  };
}

/** How many elements the browser styles again for a change. */
const restyled = async (page, change) => {
  const { styled } = await traced(page, async () => {
    await page.evaluate(change);
    await page.evaluate(() => document.body.offsetHeight);
  });
  return styled;
};

/**
 * A rule such as `:has(> [data-fui='x']) button` can begin at any element, so Chrome styles most of
 * the page again for each small change. The element with `:has()` hands a variable on instead.
 */
async function checkRestyling(browser, origin) {
  const page = await browser.newPage();
  await page.route('**/restyling.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" data-fui="page">
        <link rel="stylesheet" href="/forma/styles/index.css">
        <main><section><div><p id="word">0</p></div></section></main>
        <main>${'<div><button data-fui="button">Edit</button><input type="checkbox" data-fui="checkbox"></div>'.repeat(200)}</main>`,
    }),
  );
  await page.goto(origin + '/restyling.html');
  const changes = {
    'one word': () => (document.getElementById('word').textContent = '1'),
    'one new element': () => document.getElementById('word').append(document.createElement('i')),
  };
  for (const [name, change] of Object.entries(changes)) {
    const count = await restyled(page, change);
    assert.ok(count < 60, `${name} restyles ${count} elements of a page with 200 rows`);
  }
  // A color for selected or found text on <html> or on every element is a style more for each.
  const all = await page.evaluate(() => document.getElementsByTagName('*').length);
  const count = await restyled(page, () => (document.documentElement.style.fontSize = '18px'));
  assert.ok(count > all && count < all * 3, `All ${all} elements are styled ${count} times`);
  await page.close();
}

/**
 * The same inside our own components. After `:has()`, a last part without a name (`~ *`, `+ *`) or a
 * bar that follows the state of all rows made Chrome style every cell again for one checked box.
 */
async function checkRestylingInside(browser, origin) {
  const page = await browser.newPage();
  const rows = Array.from(
    { length: 300 },
    (_, index) => `<tr>
      <td><input type="checkbox" data-fui="checkbox" aria-label="Select ${index}"></td>
      <th scope="row"><a href="#${index}" data-part="row-link">Order ${index}</a></th>
      <td><span data-fui="badge">Paid</span></td>
      <td data-part="actions"><div data-fui="dropdown">
        <button type="button" data-fui="button" popovertarget="menu-${index}">More</button>
        <div id="menu-${index}" popover data-part="panel" role="menu">
          <button type="button" role="menuitem">Open</button></div></div></td>
    </tr>`,
  ).join('');
  const fields = Array.from(
    { length: 200 },
    (_, index) => `<div data-fui="field"><label for="field-${index}">Name</label>
      <input id="field-${index}" data-fui="input" value="a"><small data-part="hint">Hint</small></div>`,
  ).join('');
  await page.route('**/restyling-inside.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en"><link rel="stylesheet" href="/forma/styles/index.css">
        <div data-fui="table-frame"><div data-part="scroll" data-sticky="both">
          <table data-fui="table"><thead><tr><td></td><th>Order</th><th>State</th><td></td></tr></thead>
          <tbody>${rows}</tbody></table></div>
          <div data-fui="action-bar" data-part="selection"><p data-part="message">1 selected</p></div>
        </div><form>${fields}</form>`,
    }),
  );
  await page.goto(origin + '/restyling-inside.html');
  const bar = page.locator('[data-fui="action-bar"]');
  assert.equal(await bar.isVisible(), false, 'The bar waits for a checked row');
  const changes = {
    'one checked row': () => (document.querySelector('tbody input').checked = true),
    'one more checked row': () => (document.querySelectorAll('tbody input')[4].checked = true),
    'one open menu': () => document.querySelector('#menu-3').showPopover(),
    'one letter in a field': () => document.querySelector('#field-3').setAttribute('value', 'ab'),
  };
  for (const [name, change] of Object.entries(changes)) {
    const count = await restyled(page, change);
    assert.ok(count > 0 && count < 150, `${name} restyles ${count} elements`);
  }
  assert.ok(await bar.isVisible(), 'The bar comes without a script');
  await page.close();
}

/** A small edit should cost the same on a long form as on a short one. */
async function checkEdits(browser, origin) {
  const page = await browser.newPage();
  const group = `<fieldset data-fui="checkbox-group" data-required>
    <legend>Newsletters</legend><label><input data-fui="checkbox" type="checkbox" checked>News</label>
  </fieldset>`;
  await page.route('**/edits.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><main><p>Old</p><input data-fui="input" aria-label="Search">
        <form><div data-fui="field">${group}</div>${group.repeat(99)}</form></main>`,
    }),
  );
  await page.goto(origin + '/edits.html');
  const result = await page.evaluate(async () => {
    const { enhance } = await import('/forma/src/index.js');
    const main = document.querySelector('main');
    const form = main.querySelector('form');
    const groups = [...form.querySelectorAll('fieldset')];
    const first = groups[0].querySelector('input');
    const stop = enhance(main);
    let visits = 0;
    const contains = main.contains.bind(main);
    main.contains = (node) => {
      visits++;
      return contains(node);
    };
    main.querySelector('p').textContent = 'New';
    await Promise.resolve();
    const text = visits;
    let queries = 0;
    for (const group of groups) {
      const read = group.querySelectorAll.bind(group);
      group.querySelectorAll = (selector) => {
        queries++;
        return read(selector);
      };
    }
    // Controlled React fields request a refresh after rendering.
    for (const group of groups) group.dispatchEvent(new Event('fui:refresh'));
    const refresh = queries;
    queries = 0;
    main.querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
    const unrelated = queries;
    first.checked = false;
    form.firstElementChild.dispatchEvent(new Event('fui:refresh'));
    const missing = !first.validity.valid;
    first.checked = true;
    first.dispatchEvent(new Event('input', { bubbles: true }));
    const fixed = first.validity.valid;
    // The form still needs to notice changes that sent no event.
    first.checked = false;
    const blocked = !form.reportValidity();
    form.reset();
    await new Promise((resolve) => setTimeout(resolve));
    const reset = first.validity.valid;
    form.firstElementChild.remove();
    await Promise.resolve();
    const detached = !groups[0].hasAttribute('data-mounted');
    stop();
    return { text, refresh, unrelated, missing, fixed, blocked, reset, detached };
  });
  assert.ok(result.text < 5, `Changing one word visits ${result.text} nodes`);
  assert.ok(result.refresh <= 400, `Refreshing 100 groups makes ${result.refresh} queries`);
  assert.equal(result.unrelated, 0, 'Typing in the search field checks no groups');
  for (const key of ['missing', 'fixed', 'blocked', 'reset', 'detached'])
    assert.ok(result[key], 'The first group should be ' + key);
  await page.close();
}

/**
 * The first picture of a page does not wait for the code of what is closed. That comes when it is
 * opened, or after the page.
 */
async function checkClosed(browser, origin) {
  const context = await browser.newContext();
  await context.route('**/closed.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="en" data-fui="page"><link rel="stylesheet" href="/forma/styles/index.css">
        <header><div data-fui="command" id="find" data-label="Find"><button type="button" data-fui="button" data-command-open>Find</button>
          <dialog aria-label="Find"><input type="search" aria-label="Find"><div data-part="results"><button type="button" data-command>Orders</button></div></dialog></div></header>
        <main><div data-fui="calendar" id="seen"></div><div hidden><div data-fui="kanban" aria-label="Work" role="region"><div data-part="lanes"></div></div></div></main>
        <dialog data-fui="dialog" id="pick" aria-label="Color"><div data-fui="color-picker" id="color"><input type="color" value="#336699" aria-label="Color"></div></dialog>
        <img src="/slow.png" alt=""><script type="module" src="/closed.js"></script>`,
    }),
  );
  await context.route('**/closed.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `import { enhance, whenReady } from '/forma/src/index.js';
        enhance(); window.ready = whenReady; whenReady(document.querySelector('main')).then(() => { window.shown = true; });`,
    }),
  );
  const open = async () => {
    const page = await context.newPage();
    const loaded = Promise.withResolvers();
    const asked = new Set();
    page.on('request', (request) => {
      const name = request.url().match(/\/(command|dates|color-picker|kanban)-[^/]+$/)?.[1];
      if (name) asked.add(name);
    });
    await page.route('**/slow.png', async (route) => {
      await loaded.promise;
      await route.fulfill({ status: 404 });
    });
    await page.goto(origin + '/closed.html', { waitUntil: 'commit' });
    await page.waitForFunction(() => window.shown);
    return { page, load: loaded.resolve, asked: () => Array.from(asked).sort().join() };
  };
  const all = 'color-picker,command,dates,kanban';
  // Read the role immediately when the promise resolves. A later frame can start the tree itself.
  const readyTree = (page, reveal) =>
    page.evaluate(async (reveal) => {
      const main = document.querySelector('main');
      const panel = document.createElement('section');
      panel.hidden = true;
      panel.innerHTML = `<ul data-fui="tree" aria-label="Files">
        <li data-value="a"><div data-part="item">Notes</div></li></ul>`;
      main.append(panel);
      const tree = panel.firstElementChild;
      if (reveal) {
        await window.ready(main);
        if (tree.hasAttribute('role'))
          throw new Error('A hidden tree started with the main content');
        panel.hidden = false;
      }
      await window.ready(reveal ? main : undefined);
      return tree.getAttribute('role');
    }, reveal);
  const early = await open();
  assert.equal(early.asked(), 'dates', 'Only the code of what is seen comes with the page');
  await early.page.locator('#pick').evaluate((dialog) => dialog.showModal());
  await expect.poll(early.asked, 'So does that of a dialog that opens').toBe('color-picker,dates');
  await early.page.locator('#pick').evaluate((dialog) => dialog.close());
  await early.page.locator('[data-command-open]').click();
  await expect.poll(early.asked, 'And of a palette').toBe('color-picker,command,dates');
  assert.equal(await readyTree(early.page, false), 'tree', 'A newly inserted hidden tree is ready');
  assert.equal(early.asked(), all, 'whenReady() waits for everything on the page');
  early.load();
  const later = await open();
  assert.equal(await readyTree(later.page, true), 'tree', 'A tree just made visible is ready');
  later.load();
  await expect.poll(later.asked, 'The rest comes after the page').toBe(all);
  await context.close();
}

/**
 * The list of Norte is long. A slow phone styles the rows that are close, and it does so once: no
 * script waits for a layout, and nothing that is closed comes before the first picture.
 */
async function checkList(browser, origin) {
  const context = await browser.newContext({ viewport: phone, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const quiet = quietOf(page);
  const { styled, forced } = await traced(page, async () => {
    await page.goto(origin + '/examples/html/norte/');
    await page.waitForSelector('html[data-filled]');
    await quiet();
  });
  const all = await page.evaluate(() => document.getElementsByTagName('*').length);
  assert.ok(all > 1000 && styled < all, `${styled} styles for the ${all} elements of a long list`);
  assert.deepEqual(forced, [], 'A script lays the page out before its first picture');
  await context.close();
}

/** A menu in a row of that list is no reason to style the page again. */
async function checkRowMenu(browser, origin) {
  const page = await browser.newPage({ viewport: wide });
  const quiet = quietOf(page);
  await page.goto(origin + '/examples/html/norte/');
  await page.waitForSelector('html[data-filled]');
  await quiet();
  const menu = page.locator('#tasks [popover]').nth(12);
  const { styled } = await traced(page, () => menu.evaluate((element) => element.showPopover()));
  assert.ok(styled > 0 && styled < 600, `A menu in a row styles ${styled} elements`);
  await page.close();
}

/** Cuts a selector where `ends` says so, but never inside brackets. */
function cut(selector, ends) {
  const found = [''];
  let depth = 0;
  for (const letter of selector.trim()) {
    if ('(['.includes(letter)) depth++;
    if (')]'.includes(letter)) depth--;
    if (depth || !ends.test(letter)) found[found.length - 1] += letter;
    else if (found.at(-1)) found.push('');
  }
  return found;
}
/** The same in the files, for a rule that no element of the pages above matches. */
async function checkSelectors(browser, origin) {
  const page = await browser.newPage();
  await page.goto(origin);
  const css = await readFile(join(site, 'forma/styles/index.css'), 'utf8');
  const selectors = await page.evaluate(async (css) => {
    const sheet = await new CSSStyleSheet().replace(css);
    const found = [];
    const walk = (rules, above) => {
      for (const rule of rules) {
        // Without scripts nothing changes later, and in every other page these rules are not there.
        if (rule.conditionText === '(scripting: none)') continue;
        const own = rule.selectorText?.replaceAll('&', above);
        if (own) found.push(own);
        if (rule.cssRules) walk(rule.cssRules, own ? `:is(${own})` : above);
      }
    };
    walk(sheet.cssRules, '');
    return found;
  }, css);
  assert.ok(selectors.length > 2000, 'The rules of the stylesheet were read');
  const faults = selectors
    .flatMap((list) => cut(list, /,/))
    .filter((selector) => {
      const parts = cut(selector, /[\s>+~]/);
      // Below a named element, a type, an attribute, a class or an id, only a few can be meant.
      const limited = (part) =>
        /\[|[.#][a-z]|^(?!html|body)[a-z]/i.test(part.replace(/:(has|not)\(.*/s, ''));
      const start = parts.findIndex(limited);
      const open = parts.slice(0, start < 0 ? undefined : start);
      return open.some((part, index) => part.includes(':has(') && index < parts.length - 1);
    });
  assert.deepEqual(faults, [], 'Rules that begin at any element with :has()');
  await page.close();
}

/** A component page asks for the library once, and for nothing that only another page shows. */
async function checkWeight(browser, origin) {
  const page = await browser.newPage();
  const files = new Map();
  page.on('response', (response) => {
    // The second answer for a file, to a frame, only says that it is here.
    if (response.status() === 200) files.set(response.url(), response);
  });
  await page.goto(origin + addressOf('button'));
  await expect(page.locator('.lab-stage .native-preview')).toHaveAttribute('data-drawn', 'true');
  const texts = new Map();
  for (const [url, response] of files)
    if (/\.(js|css)$/.test(url)) texts.set(url.slice(origin.length), await response.text());
  const having = (words) =>
    [...texts].filter(([, text]) => text.includes(words)).map(([url]) => url);
  assert.equal(having('[data-fui=button][data-icon-only]').length, 1, 'The library, once');
  const { keyboard, styling } = await catalogData({ agent: true });
  const words = (id) => [styling[id][0].detail, keyboard[id][0][1]];
  assert.ok(words('button').every((text) => having(text).length === 1));
  for (const id of ['calendar', 'chart', 'tabs'])
    for (const text of words(id))
      assert.deepEqual(having(text), [], `The page of the button loads “${text}” of ${id}`);
  await page.close();
}

const wide = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
/** Each part can also run alone: `node scripts/check-loading.mjs titles-phone`. */
const parts = {
  async rules(browser, origin) {
    await checkUse();
    await checkRestyling(browser, origin);
    await checkRestylingInside(browser, origin);
    await checkEdits(browser, origin);
    await checkSelectors(browser, origin);
    await checkCharts(browser, origin);
    await checkClosed(browser, origin);
  },
  async pages(browser, origin) {
    await Promise.all([
      checkPage(browser, origin, 'button', 'chart', wide),
      checkPage(browser, origin, 'date-picker', 'calendar', phone),
    ]);
    await Promise.all([
      checkPage(browser, origin, 'calendar', 'tabs', wide),
      checkPage(browser, origin, 'carousel', 'button', phone),
    ]);
    await checkLeaving(browser, origin);
    await checkBusy(browser, origin);
    await checkWeight(browser, origin);
  },
  'examples-wide': (browser, origin) => checkExamples(browser, origin, wide),
  'examples-phone': (browser, origin) => checkExamples(browser, origin, phone),
  'showcase-wide': (browser, origin) => checkShowcase(browser, origin, wide),
  'showcase-phone': (browser, origin) => checkShowcase(browser, origin, phone),
  'titles-wide': (browser, origin) => checkTitles(browser, origin, wide),
  'titles-phone': (browser, origin) => checkTitles(browser, origin, phone),
};
const asked = process.argv.slice(2);
const names = asked.length ? asked : share(Object.keys(parts));
assert.ok(
  names.every((name) => name in parts),
  'The parts are ' + Object.keys(parts).join(', '),
);
await withCatalog(
  async (browser, origin) => {
    // Style traces count the entire browser. Finish them before any other pages open.
    for (const name of names) {
      if (name === 'rules') await parts.rules(browser, origin);
      if (name === 'showcase-phone') {
        await checkList(browser, origin);
        await checkRowMenu(browser, origin);
      }
    }
    // The slow connections spend most of their time waiting for files. Keep the rendering
    // checks moving alongside them, with just one group of each kind open at a time.
    const slow = (name) => name === 'pages' || name.startsWith('showcase-');
    async function run(group) {
      for (const name of group) await parts[name](browser, origin);
    }
    const rest = names.filter((name) => name !== 'rules');
    if (workers === 1) await run(rest);
    else await Promise.all([run(rest.filter(slow)), run(rest.filter((name) => !slow(name)))]);
    console.log('Passed: ' + names.join(', '));
  },
  { assets: false },
);
