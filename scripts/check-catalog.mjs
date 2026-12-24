import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import {
  catalogEntries,
  fitsViewport,
  languageButton,
  previewRoot,
  selectLanguage,
  snippets,
  variants,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

async function checkPreferences(root) {
  const group = root.getByRole('group', { name: 'Email notifications' });
  const all = group.getByRole('checkbox', { name: 'All optional updates' });
  const reviews = group.getByRole('checkbox', { name: 'Review requests' });
  const publication = group.getByRole('checkbox', { name: 'Publication updates' });
  const security = group.getByRole('checkbox', { name: 'Security notices' });
  await expect(all).toHaveJSProperty('indeterminate', true);
  await expect(reviews).toBeChecked();
  await expect(publication).not.toBeChecked();
  await expect(security).toBeDisabled();
  await all.check();
  await expect(publication).toBeChecked();
  await expect(all).toHaveJSProperty('indeterminate', false);
  await reviews.uncheck();
  await expect(all).toHaveJSProperty('indeterminate', true);
  await publication.uncheck();
  await expect(all).not.toBeChecked();
  await expect(all).toHaveJSProperty('indeterminate', false);
  await expect(security).toBeChecked();
}

async function checkAlternateBehavior(page, root, id, slug) {
  if (id === 'button' && slug === 'size-scale') {
    const heights = [];
    for (const size of ['Compact', 'Regular', 'Large']) {
      const button = root.getByRole('button', { name: size, exact: true });
      heights.push(await button.evaluate((element) => element.getBoundingClientRect().height));
      await button.click();
      await expect(root.getByRole('status')).toContainText(size + ' selected');
    }
    assert.ok(
      heights[0] < heights[1] && heights[1] < heights[2],
      'Expected increasing button heights: ' + heights,
    );
  }
  if (id === 'field' && slug === 'validation-message') {
    const email = root.getByRole('textbox', { name: 'Contact email' });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter the full email address.');
    await email.fill('desk@example.com');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Address is ready to use.');
    await email.fill('desk@');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter the full email address.');
  }
  if (id === 'toast' && slug === 'persistent-message') {
    const region = root.getByRole('status');
    const message = region.locator('[data-ui="toast"]');
    await root.getByRole('button', { name: 'Show notification' }).click();
    await expect(message).toHaveText('Proof ready for download.');
    // A regular notice expires after five seconds. This one requires dismissal.
    await page.clock.install();
    await page.clock.fastForward(6000);
    await expect(message).toBeVisible();
    await expect(message).not.toHaveAttribute('data-state', 'closing');
    await root.getByRole('button', { name: 'Dismiss', exact: true }).click();
    await expect(message).toHaveCount(0);
  }
}

async function checkSection(page, id, slug, mode) {
  const key = slug || 'introduction';
  const section = page.locator('[data-doc-section="' + key + '"]');
  const link = page
    .getByRole('navigation', { name: 'On this page' })
    .locator('a[href$="?section=' + key + '"]');
  const name = await link.innerText();
  await link.click();
  await expect(page).toHaveURL(new RegExp('section=' + key + '$'));
  await expect(section.getByRole('heading', { level: 2, name, exact: true })).toBeInViewport();
  const filename = (slug || id) + (mode === 'HTML' ? '.html' : '.tsx');
  const path = slug ? new URL(id + '/' + filename, variants) : new URL(filename, snippets);
  const source = (await readFile(path, 'utf8')).trim();
  // Beside its own styles, when it has any.
  const code = section.locator('.doc-example-frame > .code-block');
  await expect(code.locator('.code-header')).toContainText(filename);
  await expect.poll(() => code.locator('pre code').textContent()).toBe(source);
  const root = previewRoot(section, mode);
  await expect(root.locator('[data-ui]').first()).toBeAttached();
  if (mode === 'HTML') {
    const documentSource = await section.locator('iframe').getAttribute('srcdoc');
    assert.ok(documentSource.includes(source), 'HTML source differs from live example ' + filename);
  }
  for (const width of [320, 741, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await fitsViewport(page, root);
  }
  if (!slug && id === 'checkbox') await checkPreferences(root);
  if (!slug && id === 'tabs') {
    await root.getByRole('tab', { name: 'Details' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(root.getByRole('tabpanel', { name: 'History' })).toBeVisible();
  }
  if (!slug && id === 'toast') {
    await root.getByRole('button', { name: 'Preview notice' }).click();
    await expect(root.getByRole('status')).toContainText('Your draft');
  }
  await checkAlternateBehavior(page, root, id, slug);
}

/** From a wide screen down to a phone the headline only gets smaller and only gains lines. */
async function checkHeadline(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 900 } });
  await page.goto(origin);
  const headline = page.getByRole('heading', { level: 1 });
  await expect(page.locator('.front-stage')).toBeVisible();
  let last = { size: Infinity, lines: 1 };
  for (let width = 1920; width >= 320; width -= 32) {
    await page.setViewportSize({ width, height: 900 });
    const next = await headline.evaluate((element) => {
      const size = parseFloat(getComputedStyle(element).fontSize);
      const { height } = element.getBoundingClientRect();
      return { size, lines: Math.round(height / size) };
    });
    assert.ok(
      next.size <= last.size + 0.1 && next.lines >= last.lines,
      'Headline at ' + width + 'px: ' + JSON.stringify(next) + ' after ' + JSON.stringify(last),
    );
    last = next;
  }
  // The parts of the token guide's sample stay inside its card.
  await page.goto(origin + '/#/tokens');
  await expect(page.locator('.anatomy')).toBeVisible();
  for (let width = 1440; width >= 320; width -= 32) {
    await page.setViewportSize({ width, height: 900 });
    const outside = await page.locator('.anatomy').evaluate((sample) => {
      const card = sample.querySelector('.anatomy-paper').getBoundingClientRect();
      return [...sample.querySelectorAll(':scope > :not(.token), [data-ui="button"]')].some(
        (part) => {
          const { left, right } = part.getBoundingClientRect();
          return left < card.left - 1 || right > card.right + 1;
        },
      );
    });
    assert.ok(!outside, 'The sample of the token guide leaves its card at ' + width + 'px');
  }
  await page.close();
}

/** Back shows the page where it was left, and a link opens the next one at its top. */
async function checkReturn(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(origin + '/#/components');
  const specimen = page.locator('[data-catalog-entry="dialog"]');
  await specimen.scrollIntoViewIfNeeded();
  await expect(specimen.locator('[data-ui]').first()).toBeAttached();
  const place = () => specimen.evaluate((element) => element.getBoundingClientRect().top);
  const before = await place();
  assert.ok(await page.evaluate(() => window.scrollY > 800), 'Expected the gallery further down');
  await specimen.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Dialog' })).toBeVisible();
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await page.goBack();
  await expect(specimen).toBeInViewport();
  await expect.poll(async () => Math.abs((await place()) - before)).toBeLessThan(4);
  await page.close();
}

/** Search answers to a name, its id, the way it is written in React, other words and a slip. */
async function checkSearch(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(origin);
  await expect(page.locator('.front-stage')).toBeVisible();
  await page.keyboard.press('Control+k');
  const field = page.getByRole('textbox', { name: 'Search components and guides' });
  const first = page.locator('.search-results a').first();
  for (const [text, name] of [
    ['button', 'Button'],
    ['date-picker', 'Date picker'],
    ['DatePicker', 'Date picker'],
    ['otp-input', 'OTP input'],
    ['alertdialog', 'Alert dialog'],
    ['switches', 'Switch'],
    ['textfield', 'Input'],
    ['radio button', 'Radio'],
    ['number field', 'Number input'],
    ['buton', 'Button'],
    ['diaolg', 'Dialog'],
    ['accordian', 'Accordion'],
    ['toggel', 'Toggle'],
  ]) {
    await field.fill(text);
    await expect(first, text).toContainText(new RegExp('^' + name));
    await expect(first).toHaveAttribute('data-active', '');
  }
  await page.close();
}

/** A page file that does not arrive leaves the header and the navigation in place. */
async function checkMissingFile(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.route('**/assets/Guides-*.js', (route) => route.abort());
  await page.goto(origin);
  await page.locator('.front-stage').waitFor();
  await page.getByRole('link', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'This page did not load' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Library navigation' })).toBeVisible();
  await page.getByRole('link', { name: 'Forma UI home' }).click();
  await expect(page.getByRole('heading', { name: 'HTML, in its best form.' })).toBeVisible();
  await page.close();
}

/** index.html draws the header and the headline itself. The script puts the same in their place. */
async function checkFirstPaint(browser, origin) {
  const parts = () =>
    [
      ...document.querySelectorAll(
        '.masthead :is(a, .search-trigger, .theme-trigger), .front-headline :is(h1, p, a)',
      ),
    ]
      .filter((part) => part.checkVisibility())
      .map((part) => {
        const { x, y, width, height } = part.getBoundingClientRect();
        const words = part.textContent.replace(/\s+/g, '');
        return [words, ...[x, y, width, height].map(Math.round)].join(' ');
      });
  for (const width of [1280, 390]) {
    const plain = await browser.newContext({
      viewport: { width, height: 800 },
      javaScriptEnabled: false,
    });
    const still = await plain.newPage();
    await still.goto(origin);
    await expect(still.getByRole('heading', { name: 'HTML, in its best form.' })).toBeVisible();
    await expect(still.getByRole('link', { name: 'Island Journal' })).toBeVisible();
    await still.getByRole('link', { name: 'Get started' }).click();
    await expect(still.getByRole('heading', { name: 'Get started' })).toBeInViewport();
    await plain.close();

    const page = await browser.newPage({
      viewport: { width, height: 800 },
      reducedMotion: 'reduce',
    });
    const held = [];
    let release = false;
    await page.route('**/assets/main-*.js', (route) =>
      release ? route.continue() : held.push(route),
    );
    await page.goto(origin);
    await expect(page.locator('.front-headline h1')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const before = await page.evaluate(parts);
    release = true;
    await Promise.all(held.map((route) => route.continue()));
    await expect(page.locator('.front-stage')).toBeVisible();
    assert.deepEqual(await page.evaluate(parts), before, 'First paint and page at ' + width + 'px');
    await page.close();
  }
}

/** The start page: what it promises about the components has to be true of the ones on it. */
async function checkStart(browser, origin, components) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin);
  await expect(page.locator('.front-headline p')).toContainText(components + ' components');
  await expect(page.getByRole('region', { name: 'All of it.' }).getByRole('link')).toHaveCount(
    components,
  );

  // The large card shows the period that was chosen.
  const opening = page.getByRole('region', { name: 'HTML, in its best form.' });
  await expect(opening).toContainText('€48,210');
  await opening.getByRole('radio', { name: 'Year' }).check();
  await expect(opening).toContainText('€512,900');

  // Of the three pairs only the one in front can be reached, and it ends as the finished one.
  const forming = page.locator('.front-forming');
  for (const [index, name] of ['button', 'slider', 'switch'].entries()) {
    await forming.evaluate((section, step) => {
      const { top, height } = section.getBoundingClientRect();
      const way = height - innerHeight;
      scrollTo({ top: scrollY + top + way * ((step + 0.8) / 3), behavior: 'instant' });
    }, index);
    const pairs = forming.locator('.front-pair');
    await expect(pairs.nth(index)).toBeVisible();
    for (const other of [0, 1, 2].filter((other) => other !== index))
      await expect(pairs.nth(other)).toBeHidden();
    await expect(pairs.nth(index).locator('code')).toContainText('data-ui="' + name + '"');
    const cut = await pairs
      .nth(index)
      .locator('.front-plain')
      .evaluate((element) => getComputedStyle(element).clipPath);
    assert.match(cut, /100%\)?$/, 'The plain ' + name + ' is still there: ' + cut);
  }

  // The switch is the real one of the site.
  const light = page.locator('.front-night').getByRole('switch');
  await light.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Turn on the light.' })).toBeVisible();
  await light.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // One of the three stands in front, and the others cannot be reached.
  const closer = page.getByRole('region', { name: 'Take a closer look.' });
  await closer.getByRole('radio', { name: 'Table' }).check();
  await expect(closer.locator('[data-piece="table"]')).toBeVisible();
  await expect(closer.locator('[data-piece="calendar"]')).toBeHidden();

  // A look dresses its section and leaves the site alone.
  const lights = page.getByRole('region', { name: 'One family, four lights.' });
  const ground = () => lights.evaluate((section) => getComputedStyle(section).backgroundColor);
  const before = await ground();
  await lights.getByRole('radio', { name: 'Linen' }).check();
  await expect(lights).toHaveAttribute('data-look', 'linen');
  await expect.poll(ground).not.toBe(before);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.look ?? null), null);

  // Every finished site is there, with its picture.
  for (const link of await page
    .getByRole('region', { name: 'See what it makes.' })
    .getByRole('link')
    .all()) {
    const address = new URL(await link.getAttribute('href'), origin).href;
    const answer = await page.request.get(address);
    assert.equal(answer.status(), 200, address);
    assert.doesNotMatch(
      await answer.text(),
      /src="\/catalog\/start/,
      address + ' is the start page',
    );
    await link.scrollIntoViewIfNeeded();
    await expect
      .poll(() => link.locator('img').evaluate((image) => image.naturalWidth), { message: address })
      .toBeGreaterThan(300);
  }
  assert.deepEqual(errors, []);
  await page.close();
}

const entries = await catalogEntries();
const visited = new WeakSet();
await withCatalog(async (browser, origin) => {
  await visitEntries(browser, origin, entries, async (page, { id, variants: slugs }) => {
    // A first visit opens on HTML. After that every page keeps the language that was left behind.
    const kept = visited.has(page) ? 'React' : 'HTML';
    visited.add(page);
    await expect(languageButton(page, kept)).toHaveAttribute('aria-pressed', 'true');
    const sections = await page
      .locator('[data-doc-section]')
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.docSection));
    assert.deepEqual(
      sections,
      ['playground', 'introduction', ...slugs, 'reference'],
      'Documentation sections for ' + id,
    );
    await expect(
      page.getByRole('columnheader', { name: 'HTML', exact: true }).first(),
    ).toBeAttached();
    for (const [index, mode] of ['HTML', 'React'].entries()) {
      await page.setViewportSize({ width: index === 0 ? 320 : 1366, height: 900 });
      await selectLanguage(page, mode);
      for (const slug of ['', ...slugs]) await checkSection(page, id, slug, mode);
      const duplicateIds = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
        return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      });
      assert.deepEqual(duplicateIds, [], id + '/' + mode + ' has conflicting document IDs');
      const overlappingGroups = await page.evaluate(() => {
        const owners = new Map();
        const repeated = new Set();
        for (const radio of document.querySelectorAll(
          '[data-preview-content] input[type=radio][name]',
        )) {
          if (radio.form) continue;
          const example = radio.closest('[data-preview-content]');
          if (owners.has(radio.name) && owners.get(radio.name) !== example)
            repeated.add(radio.name);
          owners.set(radio.name, example);
        }
        return [...repeated];
      });
      assert.deepEqual(
        overlappingGroups,
        [],
        id + '/' + mode + ' radio selection leaks between examples',
      );
    }
  });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  // The address that the gallery had on the overview leads to its own page.
  await page.goto(origin + '/#/overview?section=components');
  await expect(page).toHaveURL(origin + '/#/components');
  await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible();
  const collection = page.getByRole('region', { name: 'Components' });
  if (!process.argv.slice(2).length)
    await expect(collection.locator('[data-catalog-entry]')).toHaveCount(entries.length - 2);
  await collection.getByRole('button', { name: 'Forms', exact: true }).click();
  await expect(collection.getByRole('heading', { name: 'Input', exact: true })).toBeVisible();
  await expect(collection.getByRole('heading', { name: 'Button', exact: true })).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox', { name: 'Search components and guides' }).fill('badge');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Badge', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'HTML, in its best form.' })).toBeVisible();
  // A shared link opens the list as it was filtered.
  await page.goto(origin + '/examples/html/journal/issues/?author=leonor');
  await expect(page.getByRole('heading', { name: 'All issues' })).toBeVisible();
  const stories = page.locator('#stories tbody tr:visible');
  await expect(stories.first()).toBeVisible();
  await expect(stories.filter({ hasNotText: 'Leonor Melo' })).toHaveCount(0);
  await page.close();
  await checkHeadline(browser, origin);
  await checkReturn(browser, origin);
  await checkSearch(browser, origin);
  await checkMissingFile(browser, origin);
  await checkFirstPaint(browser, origin);
  const patterns = 2;
  if (!process.argv.slice(2).length) await checkStart(browser, origin, entries.length - patterns);
});
const count = entries.reduce((sum, entry) => sum + entry.variants.length + 1, 0);
console.log(
  'Verified ' +
    count +
    ' authored examples across ' +
    entries.length +
    ' families, in HTML and React.',
);
