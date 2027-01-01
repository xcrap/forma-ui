/* The pages of the docs at work: the menu, the search, the way from page to page. */
import assert from 'node:assert/strict';
import { launchChrome } from '../engine.mjs';
import { expect, patience, quietOf } from '../patience.mjs';
import { addressOf, guideIds } from '../../catalog/addresses.ts';
import { selectLanguage, showExample } from '../catalog-browser.mjs';
import { read } from './files.mjs';

/** Check the live example too. Its iframe has a stylesheet and a font set of its own. */
async function checkCatalogFonts({ browser, origin }) {
  const page = await browser.newPage();
  page.setDefaultTimeout(patience);
  const external = [];
  const fonts = new Set();
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('.woff2')) fonts.add(pathname);
  });
  try {
    await page.route(
      (url) => /^https?:$/.test(url.protocol) && url.origin !== origin,
      (route) => {
        external.push(route.request().url());
        return route.abort();
      },
    );
    await page.goto(origin + addressOf('button'));
    const preview = page.frameLocator('.lab-stage .native-preview[data-drawn] iframe');
    for (const [where, text] of [
      ['Catalog', page.locator('#main-content:not(.still) h1').first()],
      ['HTML preview', preview.locator('[data-fui="button"]').first()],
    ]) {
      await expect(text).toBeVisible();
      const { stacks, loaded } = await text.evaluate(async (element) => {
        // Asking fonts.load() here could hide a page that never loads its own font.
        await document.fonts.ready;
        const style = getComputedStyle(element);
        const first = (value) =>
          value
            .split(',')[0]
            .trim()
            .replace(/^['"]|['"]$/g, '');
        return {
          stacks: ['font-family', '--fui-font', '--fui-font-numeric'].map((property) =>
            first(style.getPropertyValue(property)),
          ),
          loaded: [...document.fonts]
            .filter((face) => face.status === 'loaded')
            .map((face) => first(face.family)),
        };
      });
      assert.deepEqual(stacks, ['Waka Sans', 'Waka Sans', 'Waka Sans'], where);
      assert.ok(loaded.includes('Waka Sans'), where + ' loaded ' + loaded.join(', '));
    }
    assert.deepEqual(external, [], 'The catalog and preview load from this site alone');
    assert.deepEqual(
      [...fonts],
      ['/fonts/waka-sans-1.0.7/waka-sans-latin.woff2'],
      'The catalog and preview share the Latin font without downloading other cuts',
    );
    await page.evaluate(async () => {
      await document.fonts.load('1em "Waka Sans"', 'Ω');
      await document.fonts.load('italic 1em "Waka Sans"', 'Forma');
    });
    assert.ok(fonts.has('/fonts/waka-sans-1.0.7/waka-sans.woff2'));
    assert.ok(fonts.has('/fonts/waka-sans-1.0.7/waka-sans-italic.woff2'));
  } finally {
    await page.close();
  }
}

/** No guide is wider than the narrowest phone, whatever is chosen in it. */
async function checkGuideWidths(page, origin) {
  const guides = guideIds.map((id) => addressOf(id));
  const ways = ['html', 'tailwind', 'react'].map((id) => addressOf('installation') + '#' + id);
  const quiet = quietOf(page);
  for (const path of [...guides, ...ways]) {
    await page.goto('about:blank');
    await page.goto(origin + path);
    await quiet();
    const over = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    assert.ok(over <= 0, `${path} is ${over} px wider than a phone`);
  }
  await page.context().close();
}

/** A link to a section takes the keyboard along. */
async function checkSectionLinks(page) {
  const go = async (section) => {
    const link = page
      .getByRole('navigation', { name: 'On this page' })
      .getByRole('link', { name: section, exact: true });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: section })).toBeFocused();
    await expect(page.getByRole('heading', { level: 2, name: section })).toBeInViewport();
  };
  await go('Destructive action');
  await page.keyboard.press('Tab');
  assert.ok(
    await page.evaluate(() => document.activeElement.closest('#doc-destructive-action')),
    'Tab goes on in the section',
  );
  // On a slow machine the example above is drawn after the jump, and must not move the reader.
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.evaluate(() => location.assign('/guides/theming/'));
  await go('Density');
  await expect(page.locator('.guide .native-preview').first()).toHaveAttribute(
    'data-drawn',
    'true',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Density' })).toBeInViewport();
  await page.context().close();
}

/** The switches of the theming guide turn the whole site, and each shows what the other did. */
async function checkModes(page) {
  const site = page.locator('html');
  for (const mode of ['HTML', 'React']) {
    await selectLanguage(page, mode);
    const place = (title) =>
      mode === 'HTML'
        ? page.frameLocator(`iframe[aria-label="${title}"]`)
        : page.locator('#doc-modes');
    await page.locator('#doc-modes .doc-example-frame').last().scrollIntoViewIfNeeded();
    const switched = place('Appearance among the settings');
    const menu = place('Appearance in a toolbar');
    const button = menu.getByRole('button', { name: 'Appearance', exact: true });
    const icon = button.locator('[data-icon]');
    const choose = async (name, current) => {
      await button.click();
      const row = menu.getByRole('menuitemradio', { name: current });
      await expect(row).toBeChecked();
      // Playwright scrolls the page when it tries again on a menu that still opens, and misses it.
      await row.evaluate((node) =>
        Promise.allSettled(
          node
            .closest('[popover]')
            .getAnimations()
            .map((move) => move.finished),
        ),
      );
      await menu.getByRole('menuitemradio', { name }).click();
    };
    await expect(switched.getByRole('radio', { name: 'Light' })).toBeChecked();
    await expect(icon).toHaveAttribute('data-icon', 'sun');
    await switched.getByRole('radio', { name: 'Dark' }).check();
    await expect(site).toHaveAttribute('data-theme', 'dark');
    await expect(icon).toHaveAttribute('data-icon', 'moon');
    await choose('System', 'Dark');
    await expect(site).toHaveAttribute('data-theme', 'system');
    await expect(switched.getByRole('radio', { name: 'System' })).toBeChecked();
    await expect(icon).toHaveAttribute('data-icon', 'sun');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(icon).toHaveAttribute('data-icon', 'moon');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(icon).toHaveAttribute('data-icon', 'sun');
    await choose('Light', 'System');
    await expect(site).toHaveAttribute('data-theme', 'light');
  }
  await page.context().close();
}

/** On a phone no control is behind the pinned example, and no code is cut off. */
async function checkNarrow(page) {
  await expect(page.locator('.lab-stage[data-pinned]')).toBeVisible();
  await page.locator('#doc-introduction h2 a').focus();
  const covered = [];
  const reached = new Set();
  for (let steps = 0; steps < 60; steps++) {
    await page.keyboard.press('Shift+Tab');
    const place = await page.evaluate(() => {
      const control = document.activeElement;
      if (!control.closest('.lab-room') || control.closest('.lab-stage')) return;
      const { bottom } = document.querySelector('.lab-stage').getBoundingClientRect();
      const box = control.getBoundingClientRect();
      return {
        name: control.getAttribute('aria-label') ?? control.name,
        row: control.closest('.lab-row')?.dataset.control,
        hidden: box.bottom < bottom,
      };
    });
    if (!place) {
      if (steps > 5) break;
      continue;
    }
    if (place.row) reached.add(place.row);
    if (place.hidden) covered.push(place.name);
  }
  const rows = await page
    .locator('.lab-fields > .lab-row')
    .evaluateAll((all) => all.map((row) => row.dataset.control));
  assert.ok(rows.length > 2, 'there are options to reach');
  assert.deepEqual([...reached].sort(), rows.sort(), 'the controls were reached');
  assert.deepEqual(covered, [], 'These are behind the example');

  await page.goto(new URL(addressOf('dialog'), page.url()).href);
  for (const slug of ['overview', 'confirm-discard']) {
    await showExample(page, slug);
    const cut = await page.locator('.code-block:visible').evaluateAll((blocks) =>
      blocks.flatMap((block) => {
        const edge = block.getBoundingClientRect().right;
        return [...block.querySelectorAll('.code-line')]
          .filter((line) => {
            const range = document.createRange();
            range.selectNodeContents(line);
            return [...range.getClientRects()].some(({ right }) => right > edge + 0.5);
          })
          .map((line) => line.textContent.trim());
      }),
    );
    assert.deepEqual(cut, [], 'These lines of code are cut off');
  }
  await page.context().close();
}

/** The number of results is said once the typing stops, also when there are none. */
async function checkSearchSays(page) {
  const trigger = page.getByRole('button', { name: /^Search library/ });
  await expect(trigger).toHaveText(/^Search library (Ctrl|⌘) K$/);
  await trigger.click();
  const field = page.getByRole('textbox', { name: 'Search components and guides' });
  const says = page.getByRole('dialog').getByRole('status').filter({ hasText: 'for “' });
  await field.fill('date');
  await expect(says).toHaveText(/^\d+ results for “date”$/);
  await field.fill('zzzz');
  await expect(says).toHaveText('No results for “zzzz”');
  await page.keyboard.press('Escape');
  for (const [query, id] of [
    ['--fui-button-group-radius', 'button-group'],
    ['--fui-panel-width', 'card'],
  ]) {
    await expect(field).toBeHidden();
    await trigger.click();
    await field.fill(query);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new URL(addressOf(id), page.url()).href);
    await expect(page.locator(`.detail-stage[data-example="${id}"]`).first()).toBeAttached();
  }
  await page.context().close();
}

/** Enter in the search opens the page and closes the search, which the same key can open again. */
async function checkSearchLeaves(open) {
  const page = await open('components/button/');
  const trigger = page.getByRole('button', { name: /^Search library/ });
  const field = page.getByRole('textbox', { name: 'Search components and guides' });
  // The keys are written on it once the page works.
  await expect(trigger).toHaveText(/K$/);
  for (const [query, id] of [
    ['kanban', 'kanban'],
    ['tooltip', 'tooltip'],
  ]) {
    await trigger.click();
    await field.fill(query);
    await page
      .locator('.search-results a[data-active]', { hasText: new RegExp(query, 'i') })
      .waitFor();
    await field.press('Enter');
    await expect(page).toHaveURL(new URL(addressOf(id), page.url()).href);
    await expect(page.locator(`.detail-stage[data-example="${id}"]`).first()).toBeAttached();
    await expect(field).toBeHidden();
    await expect(page.locator('main')).toBeFocused();
  }
  await page.context().close();
}

/** The menu at the top marks the section of a page in its file already, not only with the script. */
async function checkMenu(browser, origin) {
  const page = await browser.newPage({ javaScriptEnabled: false });
  for (const [address, name] of [
    ['/guides/installation/', 'Install'],
    ['/components/button/', 'Components'],
    ['/guides/validation/', 'Guides'],
    ['/guides/', 'Guides'],
    ['/patterns/', 'Guides'],
    ['/themes/', 'Themes'],
  ]) {
    await page.goto(origin + address);
    await expect(page.locator('.top-links [aria-current]'), address).toHaveText([name]);
  }
  await page.close();
  const drawn = await browser.newPage();
  const links = () =>
    drawn
      .locator('.top-links a')
      .evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.ariaCurrent].join(' ')));
  await drawn.goto(origin + '/guides/installation/', { waitUntil: 'commit' });
  await drawn.locator('.top-links a').last().waitFor();
  const before = await links();
  await expect(drawn.locator('#main-content:not(.still) h1').first()).toBeVisible();
  assert.deepEqual(await links(), before, 'The menu stays the same when the script draws it');
  await drawn.close();
}

/** An address cut down to /guides/ shows every guide, with and without JavaScript. */
async function checkGuideList(browser, origin) {
  const wanted = [...guideIds, 'tokens', 'patterns'].map(addressOf).sort();
  for (const javaScriptEnabled of [true, false]) {
    const page = await browser.newPage({ javaScriptEnabled });
    assert.equal((await page.goto(origin + '/guides/')).status(), 200);
    await expect(page.getByRole('heading', { level: 1, name: 'All guides' })).toBeVisible();
    const list = page.locator('main nav[aria-label="All guides"] a');
    await expect(list.first()).toBeVisible();
    const places = await list.evaluateAll((links) => links.map((link) => link.pathname));
    assert.equal(places[0], addressOf('installation'), 'The first step comes first');
    assert.deepEqual(places.sort(), wanted);
    if (javaScriptEnabled) {
      await list.filter({ hasText: 'Theming' }).click();
      await expect(page).toHaveURL(origin + '/guides/theming/');
    }
    await page.close();
  }
}

/** /changelog/ has every version and every change of CHANGELOG.md, which is written as AGENTS.md says. */
async function checkChangelog(browser, origin) {
  const [text] = (await read('CHANGELOG.md')).split('## Before npm');
  const versions = [...text.matchAll(/^## (.+)$/gm)].map(([, name]) => name);
  assert.ok(versions.length > 1, 'The changelog has its versions');
  for (const [index, name] of versions.entries())
    assert.match(name, index ? /^\d+\.\d+\.\d+ \(\d{4}-\d\d-\d\d\)$/ : /^(Next|\d.+\))$/, name);
  const order = [
    'Look at these when you update',
    'New components',
    'New in components',
    'Tailwind and the fui command',
    'Fixed in components',
    'Fixed in React',
  ];
  for (const part of text.split(/^## /m).slice(1)) {
    const groups = [...part.matchAll(/^### (.+)$/gm)].map(([, name]) => name);
    const known = order.filter((name) => groups.includes(name));
    assert.deepEqual(groups, known, 'The groups of ' + part.split('\n')[0]);
  }
  const changes = text.match(/^\d+\. /gm).length;
  // The text version has them all. The file for no JavaScript has the newest version, and a link.
  const markdown = await (await fetch(origin + '/changelog.md')).text();
  assert.equal(markdown.match(/^(?:\d+\.|-) /gm).length, changes, 'changes in changelog.md');
  const file = await (await fetch(origin + '/changelog/')).text();
  assert.ok(file.includes('href="/changelog.md"'), 'The plain page leads to the text version');
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(origin + '/components/');
  await page.getByRole('link', { name: /^v[\d.]+, what is new$/ }).click();
  await expect(page).toHaveURL(origin + '/changelog/');
  await expect(page.getByRole('heading', { level: 1, name: 'Changelog' })).toBeVisible();
  const names = page.locator('.release > header h2');
  await expect(names).toHaveText(versions.map((name) => name.split(' ')[0]));
  await expect(page.locator('.release li')).toHaveCount(changes);
  const marks = await page
    .locator('.release li')
    .evaluateAll((all) =>
      all.map((item) => item.textContent).filter((words) => /`|\*\*|\]\(/.test(words)),
    );
  assert.deepEqual(marks, [], 'no Markdown is left in the text');
  const more = page.locator('.release-more details').first();
  await more.locator('summary').click();
  await expect(more.locator('li').first()).toBeVisible();
  await page.goto(origin + '/changelog/#0.1.0');
  await expect(names.filter({ hasText: '0.1.0' })).toBeInViewport();
  // The rail beside them leads to a version, and Back to where somebody was.
  await page.evaluate(() => {
    scrollBy({ top: -200, behavior: 'instant' });
    addEventListener('click', () => (window.left = scrollY), { capture: true, once: true });
  });
  const rail = page.getByRole('navigation', { name: 'Versions' });
  await expect(rail.getByRole('link')).toHaveCount(versions.length);
  await rail.getByRole('link').nth(1).press('Enter');
  await expect(names.nth(1)).toBeInViewport();
  await expect(page).toHaveURL(origin + '/changelog/#' + versions[1].split(' ')[0]);
  await page.evaluate(() => history.back());
  await expect.poll(() => page.evaluate(() => scrollY - left)).toBe(0);
  await page.close();
}

/** A click draws the next page in place, and a browser that cannot do that loads its file. */
async function checkMoving(browser, origin) {
  for (const native of [true, false]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    if (!native) await context.addInitScript(() => delete window.navigation);
    const page = await context.newPage();
    const loaded = [];
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame())
        loaded.push(new URL(request.url()).pathname);
    });
    await page.goto(origin + '/components/button/');
    const rail = page.getByRole('navigation', { name: 'Library navigation' });
    const title = (name) => page.getByRole('heading', { level: 1, name, exact: true });
    await rail.getByRole('link', { name: 'Badge', exact: true }).click();
    await expect(title('Badge')).toBeVisible();
    await expect(page).toHaveURL(origin + '/components/badge/');
    await expect(page).toHaveTitle('Badge · Forma UI');
    await page.getByRole('link', { name: 'Themes', exact: true }).first().click();
    await expect(title('Themes')).toBeVisible();
    await page.goBack();
    await expect(title('Badge')).toBeVisible();
    if (native) {
      // Go back as soon as the new heading is drawn, before React's passive
      // effects necessarily run. Wait for the history traversal, so the
      // heading on the starting page cannot satisfy the assertion.
      await page.evaluate(() => {
        const main = document.querySelector('main');
        const observer = new MutationObserver(() => {
          if (main.querySelector('h1')?.textContent.trim() !== 'Themes') return;
          observer.disconnect();
          window.addEventListener('popstate', () => (window.wentBack = true), { once: true });
          history.back();
        });
        observer.observe(main, { childList: true, subtree: true });
      });
      await page.getByRole('link', { name: 'Themes', exact: true }).first().click();
      await page.waitForFunction(() => window.wentBack, undefined, { timeout: patience });
      await expect(title('Badge')).toBeVisible();
    }
    await page.goBack();
    await expect(title('Button')).toBeVisible();
    await expect(page).toHaveTitle('Button · Forma UI');
    if (native) assert.deepEqual(loaded, ['/components/button/'], 'Only the first page is loaded');
    else assert.ok(loaded.length > 2, 'Without the Navigation API every page is loaded');
    await context.close();
  }
}

/** A picture of a finished site has two pixels for each one that it is shown at. */
async function checkTiles(open) {
  for (const width of [390, 768, 1024, 1055, 1056, 1440]) {
    const page = await open('', { viewport: { width, height: 900 } });
    const pictures = page.locator('.front-site picture img');
    await expect(pictures).toHaveCount(4);
    const shown = await pictures.evaluateAll((all) =>
      Promise.all(
        all.map(async (image) => {
          image.loading = 'eager';
          await image.decode();
          return [image.currentSrc.split('/').at(-1), image.clientWidth, image.naturalWidth];
        }),
      ),
    );
    for (const [file, has, own] of shown)
      assert.ok(has * 2 <= own, `${width} px: ${file} is ${own} px wide and shown at ${has}`);
    await page.context().close();
  }
}

/** The chart in the small screen of each look is as wide as its card. */
async function checkThemeTiles(open) {
  for (const width of [768, 1024, 1440]) {
    const page = await open('themes/', { viewport: { width, height: 1100 } });
    const charts = page.locator('.tile-screen .screen-sheet [data-fui="chart"]');
    await expect(charts.locator('svg').first()).toBeVisible();
    const left = await charts.evaluateAll((all) =>
      all.map((chart) => {
        const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(chart.parentElement);
        const room = chart.parentElement.clientWidth;
        return (
          room - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd) - chart.offsetWidth
        );
      }),
    );
    assert.ok(left.length > 0);
    assert.ok(Math.max(...left) < 2, `${width} px: ${left.join(', ')} px beside the charts`);
    await page.context().close();
  }
}

/** On a phone no pattern is cut off, and a slider on the start page is as wide as its card. */
async function checkSamples(open) {
  const patterns = await open('patterns/', { viewport: { width: 390, height: 844 } });
  await expect(patterns.locator('.recipe-stage table').first()).toBeVisible();
  const cut = await patterns.locator('.recipe-stage, .recipe-stage *').evaluateAll((all) =>
    all
      .filter((node) => /auto|scroll/.test(getComputedStyle(node).overflowX))
      .filter((node) => node.scrollWidth > node.clientWidth + 1)
      .map(
        (node) => `${node.dataset.fui ?? node.localName} ${node.scrollWidth}/${node.clientWidth}`,
      ),
  );
  assert.deepEqual(cut, [], 'Patterns on a phone: cut off');
  await patterns.context().close();
  const tablet = await open('', { viewport: { width: 768, height: 1024 } });
  const [slider, field] = await tablet
    .locator('.front-lights .front-card :is([data-fui="slider"], [data-fui="field"])')
    .evaluateAll((all) => all.map((node) => node.offsetWidth).reverse());
  assert.equal(slider, field, 'Start page: the slider is as wide as the field above it');
  await tablet.context().close();
}

/** A button that goes away when it is pressed hands the focus on. */
async function checkHandedOn(open) {
  const tokens = await open('tokens/');
  const names = tokens.locator('.token-list li');
  await expect(names.first()).toBeVisible();
  const before = await names.count();
  await tokens.getByRole('button', { name: /^Show all \d+ variables/ }).press('Enter');
  await expect(names.nth(before).getByRole('button').first()).toBeFocused();
  await tokens.context().close();
  const patterns = await open('patterns/');
  // The selection bar also counts rows on another page. Clear returns to this page's checkbox.
  const stories = patterns.locator('#pattern-story-table [data-fui="table-frame"][data-mounted]');
  const count = stories.locator('[data-part="selection"] [data-part="count"]');
  const first = stories.locator('tbody input[type="checkbox"]').first();
  await first.press('Space');
  await expect(count).toHaveText('1');
  await stories.locator('a[data-page="2"]').filter({ hasText: '2' }).first().press('Enter');
  await expect(stories).toContainText('6 to 10 of 12');
  await expect(count).toBeVisible();
  await expect(first).not.toBeChecked();
  await first.press('Space');
  await expect(count).toHaveText('2');
  await stories.getByRole('button', { name: 'Clear', exact: true }).press('Enter');
  await expect(stories.getByLabel('Select all on this page')).toBeFocused();
  await expect(count).toBeHidden();
  const list = patterns.getByRole('list', { name: 'Tasks for the winter issue' });
  const finish = list.getByRole('button', { name: 'Finish' });
  await expect(finish.first()).toBeVisible();
  for (let left = await finish.count(); left > 0; left--) {
    await finish.last().press('Enter');
    await expect(finish).toHaveCount(left - 1);
    await expect(left > 1 ? finish.last() : list).toBeFocused();
  }
  await patterns.context().close();
}

/** With larger type set in the browser the header still fits its window. */
async function checkLargeType(origin) {
  for (const size of [20, 24, 32]) {
    const browser = await launchChrome({
      args: ['--blink-settings=defaultFontSize=' + size],
    });
    try {
      const page = await browser.newPage();
      await page.goto(origin + '/components/button/');
      await expect(page.locator('.masthead')).toBeVisible();
      for (const width of [390, 720, 940, 1100, 1280, 1440, 1728]) {
        // Twice the size on a phone leaves no room for four controls and the name.
        if (width < size * 16) continue;
        await page.setViewportSize({ width, height: 900 });
        const outside = await page
          .locator('.masthead :is(a, button):visible')
          .evaluateAll((all) =>
            all
              .filter((part) => part.getBoundingClientRect().right > innerWidth + 1)
              .map((part) => part.getAttribute('aria-label') ?? part.textContent),
          );
        assert.deepEqual(outside, [], `Outside at ${width} px with type of ${size} px`);
      }
    } finally {
      await browser.close();
    }
  }
}

/** Copying says what happened, also when the browser did not allow it. */
async function checkCopying(open, origin, allowed) {
  // Without motion, because a click on a row of a menu that still grows can miss it.
  const page = await open('examples/html/admin/promotions/', { reducedMotion: 'reduce' }, [
    (allowed) =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          async writeText() {
            if (!allowed) throw new DOMException('Not allowed', 'NotAllowedError');
          },
        },
      }),
    allowed,
  ]);
  await page.locator('#promotions tr button[aria-haspopup]').first().click();
  await page.getByRole('menuitem', { name: 'Copy the code' }).click();
  await expect(page.locator('#messages')).toContainText(
    allowed ? 'Copied ' : 'The browser did not allow copying',
  );

  await page.goto(origin + '/examples/html/norte/work/?id=298');
  const link = page.locator('[data-copy]').first();
  await link.click();
  await expect(page.locator('#messages')).toContainText(
    allowed ? 'Link copied' : 'The browser did not allow copying.',
  );

  // By its role, because a status that a style takes away is never read out.
  const says = async (
    path,
    button,
    refused = 'The browser did not allow copying.',
    copied = 'Copied to the clipboard.',
  ) => {
    // A page of its own, because the last sentence stays for two seconds.
    await page.goto('about:blank');
    await page.goto(origin + addressOf(path));
    await button.click();
    const said = allowed ? copied : refused;
    await expect(
      page.getByRole('status').getByText(said, { exact: true }),
      path + ': ' + button,
    ).toHaveCount(1);
  };
  // This one is a Button that copies by itself, in the words of the library.
  await says(
    '',
    page.locator('.front-begin').getByRole('button').first(),
    'Not copied. The text is selected.',
    'Copied',
  );
  // In the menu of the playground, which has to be open to be read.
  await says('button', {
    click: async () => {
      await page.getByRole('button', { name: 'More preview settings' }).click();
      await page.getByRole('menuitem', { name: 'Copy link' }).click();
    },
    toString: () => 'the menu of the playground',
  });
  // The others are Buttons too.
  const own = 'The browser did not allow copying.';
  await says('button', page.locator('.doc-import').first(), own, 'Copied');
  await says(
    'button',
    page.locator('.lab-code .code-header').getByRole('button').first(),
    'Not copied. The text is selected.',
    'Copied',
  );
  await says('tokens', page.locator('.token').first());
  await says('themes', page.getByRole('button', { name: 'Copy link' }).first(), own, 'Copied');
  await says(
    'themes',
    page.getByRole('button', { name: 'Copy CSS' }).first(),
    'The browser did not allow copying. The CSS is at the end of this page.',
    'Copied',
  );
  await page.context().close();
}

/** Crossing the rail should not request each example along the way. */
async function checkPrefetch(open) {
  const page = await open('components/button/');
  await expect(page.locator('[data-playground="button"]')).toBeVisible();
  const fetched = new Set();
  page.on('request', (request) => {
    const name = new URL(request.url()).pathname.match(
      /\/(badge|calendar|autocomplete)-facts-/,
    )?.[1];
    if (name) fetched.add(name);
  });
  const link = (name) => page.locator('.sidebar a[href="/components/' + name + '/"]').first();
  // Deliver the entire sweep in one browser turn even on a busy machine.
  await link('calendar').evaluate((node) => {
    node.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    node.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
  });
  await link('badge').hover();
  await expect.poll(() => fetched.has('badge')).toBe(true);
  await link('autocomplete').focus();
  await expect.poll(() => fetched.has('autocomplete')).toBe(true);
  assert.ok(!fetched.has('calendar'), 'A passing pointer fetched Calendar');
  await link('calendar').click();
  await expect(page.locator('[data-playground="calendar"]')).toBeVisible();
}

/** Covers follow the display width. Opening the picture still shows the original file. */
async function checkCovers(open) {
  for (const [width, scale] of [
    [1440, 1],
    [390, 2],
  ]) {
    const page = await open('examples/react/promptdeck/', {
      viewport: { width, height: 900 },
      deviceScaleFactor: scale,
    });
    const cover = page.locator('.card .preview img').first();
    await expect(cover).toBeVisible();
    await cover.evaluate((image) => image.decode());
    const { current, original, loaded } = await cover.evaluate((image) => ({
      current: image.currentSrc,
      original: image.src,
      loaded: performance.getEntriesByName(image.src).length,
    }));
    assert.match(current, /alpine-(400|800)-.*\.webp$/);
    assert.equal(loaded, 0, 'The grid loaded the original image');
    await page.getByRole('button', { name: 'Alpine Dreamscape', exact: true }).click();
    const photo = page.getByRole('dialog').locator('.expand:not([hidden]) img');
    await expect(photo).toBeVisible();
    assert.equal(await photo.evaluate((image) => image.src), original);
    await photo.evaluate((image) => image.decode());
  }
}

export const pages = {
  'catalog-fonts': checkCatalogFonts,
  prefetch: ({ open }) => checkPrefetch(open),
  'showcase-covers': ({ open }) => checkCovers(open),
  'copying-allowed': ({ open, origin }) => checkCopying(open, origin, true),
  'copying-refused': ({ open, origin }) => checkCopying(open, origin, false),
  'guide-widths': async ({ open, origin }) =>
    checkGuideWidths(await open('', { viewport: { width: 320, height: 700 } }), origin),
  'section-links': async ({ open }) => checkSectionLinks(await open('components/button/')),
  modes: async ({ open }) =>
    checkModes(await open('guides/theming/#modes', { colorScheme: 'light' })),
  narrow: async ({ open }) =>
    checkNarrow(await open('components/button/', { viewport: { width: 390, height: 740 } })),
  'search-says': async ({ open }) => checkSearchSays(await open('')),
  'search-leaves': ({ open }) => checkSearchLeaves(open),
  menu: ({ browser, origin }) => checkMenu(browser, origin),
  'guide-list': ({ browser, origin }) => checkGuideList(browser, origin),
  changelog: ({ browser, origin }) => checkChangelog(browser, origin),
  moving: ({ browser, origin }) => checkMoving(browser, origin),
  tiles: ({ open }) => checkTiles(open),
  'theme-tiles': ({ open }) => checkThemeTiles(open),
  samples: ({ open }) => checkSamples(open),
  'handed-on': ({ open }) => checkHandedOn(open),
  'large-type': ({ origin }) => checkLargeType(origin),
};
