/*
  The site and the showcase around the components: the head of every page, copying, and whether the
  texts of the docs are true.
*/
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { expect, patience, quietOf } from './patience.mjs';
import { addressOf, guideIds } from '../catalog/addresses.ts';
import { browsers } from './build-forma.mjs';
import { fitsViewport, selectLanguage, showExample, withCatalog } from './catalog-browser.mjs';
import { catalogData } from './catalog-data.mjs';
import { checkShowcase } from './showcase-checks.mjs';

/** Clicks on Copy write here in place of the clipboard. */
const keepCopies = () =>
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async (text) => void (window.copied = text) },
  });
async function codeOf(page, label) {
  const blocks = page
    .locator('.code-block:visible')
    .filter({ has: page.locator('.code-header > span', { hasText: label }) })
    .locator('pre code');
  // The page of a guide is a file of its own, which can take a while on a busy machine.
  await expect(blocks.first()).toBeVisible({ timeout: 20000 });
  return blocks.allTextContents();
}

async function checkNativeSetup(page, command) {
  assert.deepEqual((await codeOf(page, 'Terminal')).slice(0, 2), [
    'bunx formafui install',
    command,
  ]);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
    'Installation steps fit beside the preview',
  );
  const [head] = await codeOf(page, 'Page head');
  assert.equal(
    head,
    '<link rel="stylesheet" href="/forma.min.css">\n<script defer src="/forma.min.js"></script>',
  );
}

/** A page made from the code of the installation steps works, and wears the theme. */
async function checkInstallation(page, origin) {
  await checkNativeSetup(page, 'fui build -i "./templates/**/*.html" -o ./public/');
  const [body] = await codeOf(page, 'Page body');
  // The address is that of the published package. The same files are on this site.
  const [paste] = await codeOf(page, 'index.html');
  const address = /https:\/\/cdn\.jsdelivr\.net\/npm\/formafui@\d+\.\d+\.\d+(?=\/forma\/)/g;
  assert.equal(paste.match(address)?.length, 2);
  const head = paste.replace(address, '');
  await page.evaluate(() => location.assign('/guides/control/#words'));
  const [words] = await codeOf(page, 'site.js');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/made.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        `<!doctype html><html lang="pt" data-fui="page" data-theme="dark"><head>${head}</head>` +
        `<body>${body}<script type="module">${words}</script>` +
        `<div data-fui="select-menu"><label for="a">A</label><select id="a" data-fui="select">` +
        `<option value="">–</option><option>B</option></select></div></body></html>`,
    }),
  );
  await page.goto(origin + '/made.html');
  await page.getByRole('button', { name: 'Review article' }).click();
  await expect(page.getByRole('dialog', { name: 'Article review' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const { font, size, ground, wanted } = await page.evaluate(() => {
    const { fontFamily, fontSize, backgroundColor } = getComputedStyle(document.body);
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = 'var(--fui-bg)';
    const wanted = getComputedStyle(probe).backgroundColor;
    return { font: fontFamily, size: fontSize, ground: backgroundColor, wanted };
  });
  assert.match(font, /DM Sans/);
  assert.equal(size, '14px');
  assert.equal(ground, wanted);
  assert.deepEqual(errors, [], 'The code of the guides runs in a plain page');

  // Separate files beside Tailwind: with this order its reset stays below ours and its classes
  // above, whichever stylesheet comes first.
  const forma = `<link rel="stylesheet" href="/forma/styles/index.css">`;
  const other = `<style>@layer theme, base, components, utilities;
    @layer base { *, ::before { margin: 0; padding: 0; border: 0 solid }
      button { background-color: transparent; border-radius: 0; font: inherit } }
    @layer utilities { .px-8 { padding-inline: 32px } }</style>`;
  const quiet = quietOf(page);
  const looks = async (sheets) => {
    await page.setContent(sheets + '<button data-fui="button">A</button>'.repeat(2));
    await quiet();
    const [plain, changed] = await page.locator('button').evaluateAll((buttons) => {
      buttons[1].className = 'px-8';
      return buttons.map((button) => {
        const { backgroundColor, borderRadius, paddingInline } = getComputedStyle(button);
        return { backgroundColor, borderRadius, paddingInline };
      });
    });
    return { plain, wide: changed.paddingInline };
  };
  const { plain } = await looks(forma);
  const line =
    '<style>@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;</style>';
  for (const sheets of [line + forma + other, line + other + forma])
    assert.deepEqual(await looks(sheets), { plain, wide: '32px' }, 'Tailwind beside Forma');
  await page.context().close();
}

/** Run copied examples together in one document, outside the preview's isolated frame. */
async function checkCopiedScripts(browser, origin) {
  const { components } = await (await fetch(origin + '/forma-ui-catalog.json')).json();
  const examples = [
    'editor/compact-toolbar',
    'dialog/opened-from-a-menu',
    'popover/filter-panel',
    'command/assign-reviewer',
    'command/nested-pages',
    'command/quick-actions',
    'composer/default',
    'composer/annotated-proof',
    'composer/internal-note',
    'composer/team-reply',
    'composer/inline-reply',
  ].map((path) => {
    const [id, slug] = path.split('/');
    return components.find((entry) => entry.id === id).examples.find((ex) => ex.id === slug);
  });
  for (const format of ['html', 'tailwind']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(patience);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/copied.html', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en" data-fui="page"><meta charset="utf-8">
        <link rel="stylesheet" href="/forma/styles/index.css">
        <body><header><form role="search"><input type="search" data-fui="input"></form>
        <strong>Independent heading</strong><p role="status" data-part="description">Idle</p></header>
        ${examples.map((ex) => ex[format]).join('\n')}
        <script type="module">import { enhance } from '/forma/src/index.js'; enhance();</script>`,
      }),
    );
    await page.goto(origin + '/copied.html');
    assert.deepEqual(errors, [], format);
    const submit = (selector) =>
      page
        .locator(selector)
        .evaluate((form) =>
          form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true })),
        );
    assert.equal(await submit('header form'), true, 'An unrelated search must still submit');
    assert.equal(await submit('#caption-form'), false);
    await expect(page.locator('#caption-form [role="status"]')).toContainText(
      'Caption saved · Pico',
    );
    await page.getByRole('button', { name: 'Story actions' }).click();
    await page.getByRole('menuitem', { name: 'Rename story' }).click();
    await page.getByLabel('Title', { exact: true }).fill('Morning light');
    await page.getByRole('button', { name: 'Rename', exact: true }).click();
    await expect(page.locator('#story-summary strong')).toHaveText('Morning light');
    await page.getByRole('button', { name: 'Filter editions' }).click();
    await page.getByLabel('Drafts only').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('#edition-filters [role="status"]')).toHaveText('Drafts only');
    await expect(page.locator('#edition-filters li')).toHaveCount(2);
    for (const [id, value, text] of [
      ['reviewer-card', 'Rui', 'Rui Melo'],
      ['story-commands', 'Tide tables', 'Tide tables'],
      ['issue-proof', 'Ready', 'Ready'],
    ]) {
      const root = page.locator('#' + id);
      const open = root.locator('[data-command-open]');
      if (await open.count()) await open.click();
      await root.locator('[data-command="' + value + '"]').click();
      await expect(root.getByRole('status')).toHaveText(text);
    }
    for (const id of [
      'editorial-notes',
      'annotated-proof',
      'internal-note',
      'team-reply',
      'inline-reply',
    ]) {
      const root = page.locator('#' + id);
      await root.locator('textarea').fill(id);
      await root.locator('button[type="submit"]').click();
      await expect(
        root.locator(':scope > [role="status"], :scope > [data-part="sent-messages"]'),
      ).toContainText(id);
    }
    await expect(page.locator('header strong')).toHaveText('Independent heading');
    await expect(page.locator('header [role="status"]')).toHaveText('Idle');
    assert.deepEqual(errors, [], format);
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

/** The Tailwind guide and the examples share a choice, but ordinary HTML stays class free. */
async function checkTailwind(page, origin) {
  await expect(page.getByRole('tab', { name: 'Tailwind' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const [command] = await codeOf(page, 'Terminal');
  assert.equal(command, 'bunx formafui init');
  // One line, the same for the Tailwind CLI and for a bundler.
  const [sheet] = await codeOf(page, 'src/site.css');
  assert.equal(sheet, "@import 'tailwindcss';\n@import 'formafui';");
  const [exampleMarkup] = await codeOf(page, 'templates/article.html');
  assert.match(exampleMarkup, /class="rounded-full" data-dialog-open="review"/);
  const [script] = await codeOf(page, 'src/site.js');
  assert.equal(script, "import { enhance } from 'formafui';\n\nenhance();");
  const trigger = page.getByRole('button', { name: 'Review article' });
  // rounded-full must win over the component's own radius.
  await expect
    .poll(() => trigger.evaluate((node) => parseFloat(getComputedStyle(node).borderRadius)))
    .toBeGreaterThan(100);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Article review' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();

  // The start page gives the command of the guide.
  await page.goto(origin);
  await expect(page.locator('#front-line')).toHaveText('bunx formafui init');
  await page.goto(origin + '/components/button/');
  // The setup is behind the link beside it. What a page is about is the name to write.
  await expect(page.locator('.doc-import')).toContainText('data-fui="button"');
  await showExample(page, 'overview');
  const example = page.locator('[data-doc-example="overview"]');
  const frame = example.frameLocator('iframe').locator('[data-preview-content]');
  await expect(frame).toHaveClass(/font-fui/);
  await fitsViewport(page, frame);
  await frame.getByRole('button', { name: 'Save draft' }).click();
  await expect(frame.getByRole('status')).toHaveText('Draft saved');
  await example.locator('.code-header').first().getByRole('button').click();
  const copy = await page.evaluate(() => window.copied);
  assert.ok(copy.includes('class="' + (await frame.getAttribute('class')) + '"'));
  assert.match(copy, /data-fui="button"/);
  await selectLanguage(page, 'React');
  await expect(example.locator('.react-example')).toBeVisible();
  await selectLanguage(page, 'HTML');
  await expect(frame).toBeVisible();
  await expect(frame).not.toHaveClass(/font-fui/);
  await page.context().close();
}

/** What Copy gives looks the same in an empty page, because it brings the rules it needs. */
async function checkCopiedStyles(page, origin) {
  await selectLanguage(page, 'HTML');
  await page.locator('.doc-example-frame .code-header').first().getByRole('button').click();
  const copied = await page.evaluate(() => window.copied);
  assert.match(copied, /^<style>\n[^]*<\/style>\n\n</);
  await page.setContent(`<link rel="stylesheet" href="${origin}/forma/styles/index.css">${copied}`);
  const picture = page.locator('[data-fui="carousel"] figure').first();
  await expect(picture).toBeVisible();
  const [figure, slide] = await picture.evaluate((node) =>
    [node, node.parentElement].map((part) => Math.round(part.getBoundingClientRect().width)),
  );
  assert.equal(figure, slide, 'The picture is as wide as its slide');
  await page.goto('about:blank');
  await page.goto(origin + '/components/carousel/');
  await selectLanguage(page, 'React');
  await expect(page.getByText('It also needs these layout styles').first()).toBeVisible();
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
  for (const [query, id] of [
    ['--fui-button-group-radius', 'button-group'],
    ['--fui-panel-width', 'card'],
  ]) {
    if (!(await field.isVisible())) await trigger.click();
    await field.fill(query);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new URL(addressOf(id), page.url()).href);
    await expect(page.locator(`.detail-stage[data-example="${id}"]`).first()).toBeAttached({
      timeout: 20000,
    });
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

/** The page for an unknown address belongs to no section, and looks like every other page. */
async function checkUnknownAddress(page, origin) {
  const top = () =>
    page
      .locator('#main-content:not(.still) h1')
      .evaluate((title) => title.getBoundingClientRect().top);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.locator('.top-links [aria-current]')).toHaveCount(0);
  const place = await top();
  await page.goto(origin + '/components/button/');
  await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
  assert.equal(await top(), place, 'The heading stands where it always does');
  await page.context().close();
}

/** Every page is a file with its own title, so a search engine and a plain browser find them all. */
async function checkFiles(browser, origin) {
  const { intros } = await catalogData();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const about = new Map();
  const linked = new Set();
  for (const route of ['overview', ...Object.keys(intros)]) {
    const answer = await page.goto(origin + addressOf(route));
    assert.equal(answer.status(), 200, route);
    const { title, description, headings, links, words } = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]').content,
      headings: Array.from(
        document.querySelectorAll('h1:not(.without-script-example h1)'),
        (node) => node.textContent,
      ),
      links: [...document.querySelectorAll('main a')].map((link) =>
        link.origin === location.origin ? link.pathname : link.href,
      ),
      words: document.querySelector('main').innerText.length,
    }));
    if (route !== 'overview') {
      assert.equal(title, intros[route].name + ' · Forma UI');
      assert.deepEqual(headings, [intros[route].name], 'The heading of ' + route);
    }
    assert.ok(description.length > 30 && !/[<>]/.test(description), route + ': ' + description);
    for (const text of [title, description]) {
      assert.ok(!about.has(text), `${route} and ${about.get(text)} are both "${text}"`);
      about.set(text, route);
    }
    assert.ok(words > 100, route + ' says something without JavaScript');
    for (const link of links) {
      if (link.startsWith('/')) linked.add(link);
      else
        assert.ok(
          ['https://github.com/xcrap/forma-ui/releases', 'https://www.cesarcouto.com/'].includes(
            link,
          ),
          'Unexpected external link ' + link,
        );
    }
  }
  // Without JavaScript too, every component can be reached.
  for (const route of Object.keys(intros))
    if (addressOf(route).startsWith('/components/'))
      assert.ok(linked.has(addressOf(route)), 'A plain link leads to ' + route);
  // Every other link that is written into a file leads somewhere as well.
  for (const link of linked)
    assert.equal((await page.request.get(origin + link)).status(), 200, 'A link leads to ' + link);
  assert.equal((await page.request.get(origin + '/nothing-here/')).status(), 404);
  await context.close();
}

/** Addresses that somebody saved or sent before every page had its own still lead to the page. */
async function checkOldAddresses(page, origin) {
  for (const [old, now] of [
    ['#/button', '/components/button/'],
    ['#/button?size=large&section=reference', '/components/button/?size=large#reference'],
    ['#/modal', '/components/dialog/'],
    ['#/phone', '/components/phone-input/'],
    ['#/theming?section=modes', '/guides/theming/#modes'],
    ['#/themes', '/themes/'],
    ['#/overview?section=components', '/components/'],
    ['#/overview', '/'],
  ]) {
    await page.goto('about:blank');
    await page.goto(origin + '/' + old);
    await expect(page).toHaveURL(origin + now);
    await expect(page.locator('#main-content:not(.still) h1').first()).toBeVisible();
    // Typed while the site is open, it is only another fragment for the browser.
    await page.goto(origin + '/tokens/');
    await page.evaluate((hash) => (location.hash = hash), old);
    await expect(page).toHaveURL(origin + now);
  }
  await page.context().close();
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
      await page.waitForFunction(() => window.wentBack, undefined, { timeout: 5000 });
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

/** With larger type set in the browser the header still fits its window. */
async function checkLargeType(origin) {
  for (const size of [20, 24, 32]) {
    const browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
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

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const files = (pattern) => globSync(pattern, { cwd: root }).sort();

// Tailwind directives belong to the compiler input, never to a browser stylesheet.
for (const file of files('dist/assets/*.css'))
  assert.doesNotMatch(await read(file), /@(?:theme|custom-variant|reference|source|apply)\b/, file);

// What only the examples of the docs use stays out of the library.
const partsOf = (css) => new Set(css.match(/(?<=\[data-part=')[\w-]+/g));
const ours = partsOf(
  (await Promise.all(files('packages/core/styles/**/*.css').map(read))).join('\n'),
);
for (const part of [
  ...['edition-list', 'facts', 'icon-samples', 'icon-size-list', 'locale-list', 'photo-proof'],
  ...['photograph', 'proof', 'sample', 'sent-messages', 'skeleton-article', 'skeleton-profile'],
  'slider-fields',
])
  assert.ok(!ours.has(part), part + ' belongs to the docs');

const { attributeOf, entries, everything, find, isPattern, reference, sections, styling } =
  await catalogData({ agent: true });

// The numbers and names in the texts are those of the files.
const readme = await read('README.md');
const families = entries.filter((entry) => !isPattern(entry));
const examples = files('catalog/{snippets,variants/*}/*.html').length;
assert.ok(
  readme.includes(`**${families.length} component families and two admin patterns**`),
  'README: there are ' + families.length + ' components',
);
assert.equal(entries.length - families.length, 2, 'README: two patterns');
assert.ok(readme.includes(`**${examples} examples**`), 'README: there are ' + examples);
assert.deepEqual(
  (await read('index.html')).match(/\d+(?= components)/g),
  [String(families.length), String(families.length)],
  'index.html: there are ' + families.length + ' components',
);
for (const [area, all] of Map.groupBy(families, ({ category }) => category)) {
  const names = all.map(({ name }) => name).sort((left, right) => left.localeCompare(right));
  const [, listed] = readme.match(new RegExp(`^\\| ${area} +\\| (.*?) *\\|$`, 'm')) ?? [];
  assert.equal(listed, names.join(', '), 'README: the components of ' + area);
}
const [chrome, edge, firefox, safari] = browsers.map((name) => name.replace(/^[a-z]+/, ''));
assert.equal(edge, chrome);
const supported = `Chrome and Edge ${chrome}, Firefox ${firefox}, Safari ${safari}`;
const installation = await read('catalog/components/Guides.tsx');
const packed = await Promise.all(files('packages/*/README.md').map(read));
for (const text of [readme, installation, ...packed])
  assert.ok(text.replace(/\s+/g, ' ').includes(supported), 'The browsers are ' + supported);
assert.ok(installation.includes(':dir(rtl)') && installation.includes('dir="rtl"'));

// Every event has a row. The three left out are how our own React components talk to the scripts.
const rows = entries.flatMap((entry) => entry.api ?? reference[entry.id]);
const told = rows.flatMap(({ html, react, detail }) => [html, react, detail]).join('\n');
const sources = files('packages/core/src/**/*.js').filter((file) => !/editor-engine/.test(file));
const events = new Set(
  (await Promise.all(sources.map(read))).join('\n').match(/(?<=')fui:[\w-]+(?=')/g),
);
assert.ok(events.size > 40, 'the events were found');
for (const name of events)
  if (!['fui:refresh', 'fui:set-open', 'fui:hydrated'].includes(name))
    assert.match(told, new RegExp(name + '(?![\\w-])'), name + ' is not in the reference');

// The line to copy on the page of a component is in its first example.
for (const entry of entries)
  assert.ok(
    (await read(`catalog/snippets/${entry.id}.html`)).includes(attributeOf(entry)),
    attributeOf(entry) + ' does not make the first example of ' + entry.id,
  );

// The search knows every name of the React package, and what people ask for in other words.
const answers = (query) => find([...everything, ...sections], query).map(({ item }) => item.id);
const exported = files('packages/react/src/**/*.tsx').map(read);
const components = (await Promise.all(exported))
  .join('\n')
  .matchAll(/^export (?:function|const) ([A-Z]\w+)/gm);
const published = await import('formafui/react');
for (const [, name] of components)
  if (name in published) assert.ok(answers(name).length, 'The search finds nothing for ' + name);
for (const [query, id] of Object.entries({
  typography: 'text',
  fonts: 'tokens',
  rtl: 'accessibility',
  translation: 'control?section=words',
  rust: 'installation',
  bun: 'installation',
  bunx: 'installation',
  'browser support': 'installation?section=browsers',
  tailwind: 'installation?section=tailwind',
  cli: 'installation',
  'fui build': 'installation',
  'coding agents': 'installation?section=agents',
  codex: 'installation?section=agents',
  'confirm delete': 'alert-dialog',
  'searchable select': 'select',
  'css reset': 'installation?section=reset',
  cluster: 'stack?section=cluster',
  datatable: 'table',
  title: 'heading',
  linen: 'themes',
  'data-density': 'theming?section=density',
  'data-fui="badge"': 'badge',
  '--fui-radius': 'tokens',
  '--fui-button-radius': 'button',
  '--fui-button-group-radius': 'button-group',
  '--fui-panel-width': 'card',
  '--fui-field-width': 'input',
  '--fui-term-text': 'description-list',
}))
  assert.equal(answers(query)[0], id, 'The search for ' + query);
const owners = new Map();
for (const [id, variables] of Object.entries(styling)) {
  for (const { name } of variables) {
    if (!owners.has(name)) owners.set(name, []);
    owners.get(name).push(id);
  }
}
for (const [name, ids] of owners) assert.deepEqual(answers(name), ids, name);
// A short word that nothing answers to is not taken for a slip of another one.
assert.deepEqual(answers('zone'), []);

await withCatalog(async (browser, origin) => {
  await checkCopiedScripts(browser, origin);
  const open = async (path, { now, ...options } = {}, prepare) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      ...options,
    });
    if (prepare) await context.addInitScript(...prepare);
    if (now) await context.clock.setFixedTime(now);
    const page = await context.newPage();
    page.setDefaultTimeout(patience);
    await page.goto(origin + '/' + path);
    return page;
  };

  // The browser draws the empty page and its own scrollbars in the mode the visitor chose.
  const pages = files('examples/html/**/*.html');
  assert.ok(pages.length > 20, 'the showcase has its pages');
  // Each has the script of the theming guide. Norte keeps a mode of its own under another name.
  const guide = await read('catalog/components/GuidesTheming.tsx');
  const [early] = guide.match(/^ {4}<script>\n {6}\/\/ Shows the saved mode[^]*?^ {4}<\/script>/m);
  for (const path of pages) {
    const [head] = (await read(path)).split('</head>');
    const own = path.includes('/norte/') ? early.replace('forma-theme', 'norte-theme') : early;
    assert.ok(head.includes(own), path + ': the script of the guide shows the saved mode');
  }
  for (const path of ['', ...pages]) {
    const page = await open(path, { colorScheme: 'light', reducedMotion: 'no-preference' }, [
      () => {
        for (const key of ['forma-theme', 'norte-theme']) localStorage.setItem(key, 'dark');
      },
    ]);
    const head = await page.evaluate(() => ({
      mode: document.documentElement.dataset.theme,
      scheme: document.querySelector('meta[name="color-scheme"]')?.content,
      rules: Array.from(document.querySelectorAll('script[type="speculationrules"]'), (script) =>
        JSON.parse(script.text),
      ),
      fades: Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .some(
          (rule) =>
            rule.conditionText === '(prefers-reduced-motion: no-preference)' &&
            Array.from(rule.cssRules).some((one) => one instanceof CSSViewTransitionRule),
        ),
      hints: Array.from(document.querySelectorAll('[title]:not(iframe)'), (one) => one.outerHTML),
    }));
    assert.deepEqual(head.hints, [], path + ': the browser draws no hint of its own');
    assert.equal(head.scheme, head.mode === 'dark' ? 'dark' : 'light', path + ': color-scheme');
    // The first page of the folder only leads to the others.
    if (path && path !== 'examples/html/index.html') {
      assert.ok(head.fades, path + ': the way to the next page fades');
      assert.equal(head.rules.length, 1, path + ': the next page is fetched ahead');
    }
    await page.context().close();
  }

  // Turno holds its place without a script and never waits for one.
  const plain = await open('examples/html/turno/', { javaScriptEnabled: false });
  assert.equal(await plain.locator('html.js').count(), 0);
  await plain.context().close();
  assert.ok(
    !/\.js\b(?!['"])/.test(await read('examples/html/turno/turno.css')),
    'no class for scripts',
  );

  // Copying says what happened, also when the browser did not allow it.
  // Without motion, because a click on a row of a menu that still grows can miss it.
  for (const allowed of [true, false]) {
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
    await page.locator('[data-copy]:visible').first().click();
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
    await says('button', page.locator('.doc-import').first());
    await says(
      'button',
      page.locator('.lab-code .code-header').getByRole('button').first(),
      'Selected for copying.',
    );
    await says('tokens', page.locator('.token').first());
    await says('themes', page.getByRole('button', { name: 'Copy link' }).first());
    await says(
      'themes',
      page.getByRole('button', { name: 'Copy CSS' }).first(),
      'The browser did not allow copying. The CSS is at the end of this page.',
    );
    await page.context().close();
  }

  await checkInstallation(
    await open('guides/installation/#html', { colorScheme: 'light' }),
    origin,
  );
  await checkTailwind(
    await open(
      'guides/installation/#tailwind',
      { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      [keepCopies],
    ),
    origin,
  );
  await checkGuideWidths(await open('', { viewport: { width: 320, height: 700 } }), origin);
  await checkCopiedStyles(await open('components/carousel/', {}, [keepCopies]), origin);
  await checkSectionLinks(await open('components/button/'));
  await checkModes(await open('guides/theming/#modes', { colorScheme: 'light' }));
  await checkNarrow(await open('components/dialog/', { viewport: { width: 390, height: 740 } }));
  await checkSearchSays(await open(''));
  await checkMenu(browser, origin);
  await checkUnknownAddress(await open('components/nothing-here/'), origin);
  await checkFiles(browser, origin);
  await checkOldAddresses(await open(''), origin);
  await checkMoving(browser, origin);
  await checkLargeType(origin);

  await checkShowcase(open);

  // Where a board does not fit, the lane that is cut off still shows where it begins.
  // With a finger every card has two arrows, so two lanes and a large piece of the third are enough.
  const boards = [
    [390, 844],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1180, 820],
  ].flatMap(([width, height]) => [false, true].map((touch) => [width, height, touch]));
  for (const [width, height, touch] of boards) {
    const page = await open('examples/html/norte/?show=board', {
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    await expect(page.locator('#board [data-card]').first()).toBeVisible();
    const board = await page.locator('#board').evaluate((element) => {
      const lanes = Array.from(element.querySelectorAll('[data-lane]'), (lane) =>
        lane.getBoundingClientRect(),
      );
      const { right } = element.querySelector('[data-part="lanes"]').getBoundingClientRect();
      const cut = lanes.find((lane) => lane.right > right + 1);
      return {
        lanes: lanes.length,
        whole: lanes.filter((lane) => lane.right <= right + 1).length,
        shows: cut ? right - cut.left : Infinity,
        wide: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.ok(board.lanes >= 4, 'the board has its lanes');
    assert.ok(board.shows >= 40, width + ' px: the next lane shows ' + board.shows + ' px');
    const least = width < 640 ? 0 : touch ? 2 : 3;
    assert.ok(board.whole >= least, width + ' px: ' + board.whole + ' lanes are whole');
    assert.ok(board.wide <= 0, width + ' px: the page is wider than the window');
    await page.context().close();
  }

  // The first screen of a phone ends between two payments, and the bar cuts none of them in half. The
  // next one waits behind the bar and does not hang out of it, where it would be too low to tap.
  // The payments are made for the day and the hour, so one, two or none can be of today.
  for (const [touch, now] of [
    [true, '2026-12-24T07:30:00'],
    [true, '2026-12-24T21:30:00'],
    [false, '2026-12-27T13:00:00'],
  ]) {
    // Without motion, because a click on a row of a menu that still grows can miss it.
    const page = await open('examples/html/saldo/', {
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: 'reduce',
      now,
    });
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [360, 740],
      [360, 780],
      [375, 667],
      [390, 844],
      [393, 659],
      [402, 874],
      [412, 823],
      [412, 915],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('#payments li').first()).toBeAttached();
      const cut = () =>
        page.evaluate(() => {
          const bar = document.querySelector('.dock').getBoundingClientRect();
          const parts = '#range, #payments-title, #payments li > * > *';
          const cut = Array.from(document.querySelectorAll(parts)).filter((part) => {
            const { top, bottom } = part.getBoundingClientRect();
            return top < bar.top && bottom > bar.top;
          });
          const low = Array.from(document.querySelectorAll('main a')).filter((link) => {
            const { top, bottom, height } = link.getBoundingClientRect();
            if (!height || top >= bar.bottom || bottom <= bar.top) return false;
            if (top >= bar.top && bottom <= bar.bottom) return false;
            return Math.max(bar.top - top, bottom - bar.bottom) < 24;
          });
          return [...cut, ...low].map((part) => part.textContent.trim().replace(/\s+/g, ' '));
        });
      const hand = (touch ? ' with a finger' : ' with a mouse') + ' at ' + now;
      await expect.poll(cut, width + ' × ' + height + hand + ': the bar cuts these').toEqual([]);
    }
    await page.context().close();
  }
});
console.log('Passed the checks of the site and the showcase.');
