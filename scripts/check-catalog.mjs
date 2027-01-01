import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expect, patience, watch } from './patience.mjs';
import { added } from '../catalog/additions.ts';
import { addressOf } from '../catalog/addresses.ts';
import { catalogData } from './catalog-data.mjs';
import {
  catalogEntries,
  languageOption,
  openComponent,
  previewRoot,
  selectLanguage,
  showExample,
  snippets,
  variants,
  visitEntries,
  share,
  withCatalog,
  workers,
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
    const message = region.locator('[data-fui="toast"]');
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
    .locator('a[href$="#' + key + '"]');
  const name = await link.innerText();
  // The list glides along with the section being read, so on a busy machine the link can move away
  // between the look and the click. A key always meets it.
  await link.press('Enter');
  const filename = (slug || id) + (mode === 'React' ? '.tsx' : '.html');
  const path = slug ? new URL(id + '/' + filename, variants) : new URL(filename, snippets);
  // Beside its own styles, when it has any.
  const code = section.locator('.doc-example-frame > .code-block');
  const [file] = await Promise.all([
    readFile(path, 'utf8'),
    expect(page).toHaveURL(new RegExp('/#' + key + '$')),
    expect(section.getByRole('heading', { level: 2, name, exact: true })).toBeInViewport(),
    expect(code.locator('.code-header')).toContainText(filename),
  ]);
  const source = file.trim();
  // Both native modes use the same filename. Wait for the selected preview to
  // replace the previous frame before entering its document.
  if (mode !== 'React') {
    // The link already brought us here. Only move a stage that is still out of view.
    await section.locator('.detail-stage').evaluate((stage) => {
      const { top, bottom } = stage.getBoundingClientRect();
      if (top < 0 || bottom > innerHeight)
        stage.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await expect(
      section.locator(`.native-preview[data-drawn] iframe[aria-label$=" ${mode} example"]`),
    ).toBeAttached();
  }
  const root = previewRoot(section, mode);
  await expect(root.locator('[data-fui]').first()).toBeAttached();
  if (mode === 'Tailwind') {
    const classes = await root.getAttribute('class');
    assert.match(classes, /font-fui/);
    const markup = await code.locator('pre code').textContent();
    assert.ok(markup.startsWith(`<div class="${classes}">`), 'Missing Tailwind frame ' + filename);
    assert.ok(!markup.includes("from '/forma/src/"), 'Standalone import in ' + filename);
    const documentSource = await section.locator('iframe').getAttribute('srcdoc');
    assert.ok(documentSource.includes(source), 'Unexpected Tailwind preview ' + filename);
  } else {
    await expect.poll(() => code.locator('pre code').textContent()).toBe(source);
  }
  if (mode === 'HTML') {
    const documentSource = await section.locator('iframe').getAttribute('srcdoc');
    assert.ok(documentSource.includes(source), 'HTML source differs from live example ' + filename);
  }
  return root;
}

// The mounted previews share an origin. Measure the page and every frame in the
// same layout pass, retrying the whole set while WebKit catches up with the resize.
async function checkWidths(page, slugs, mode) {
  await expect
    .poll(
      () =>
        page.evaluate(
          ({ keys, mode }) => {
            const fits = (view) => view.document.documentElement.scrollWidth - view.innerWidth <= 1;
            const faults = fits(window) ? [] : ['catalog'];
            for (const key of keys) {
              const sections = document.querySelectorAll(`[data-doc-section="${key}"]`);
              if (sections.length !== 1) {
                faults.push(key);
                continue;
              }
              const [section] = sections;
              const frames = section.querySelectorAll('iframe');
              const roots =
                mode === 'React'
                  ? section.querySelectorAll('.react-example [data-preview-content]')
                  : frames.length === 1 &&
                    frames[0].contentDocument?.querySelectorAll('[data-preview-content]');
              if (
                roots?.length !== 1 ||
                !roots[0].isConnected ||
                !fits(roots[0].ownerDocument.defaultView)
              )
                faults.push(key);
            }
            return faults;
          },
          { keys: ['introduction', ...slugs], mode },
        ),
      'Previews and catalog fit ' + page.url() + ' in ' + mode,
    )
    .toEqual([]);
}

async function checkInteraction(page, root, id, slug) {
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
  await page.goto(origin + '/tokens/');
  await expect(page.locator('.anatomy')).toBeVisible();
  for (let width = 1440; width >= 320; width -= 32) {
    await page.setViewportSize({ width, height: 900 });
    const outside = await page.locator('.anatomy').evaluate((sample) => {
      const card = sample.querySelector('.anatomy-paper').getBoundingClientRect();
      return [
        ...sample.querySelectorAll(':scope > :not(.token), [data-fui="button"]:not(.token)'),
      ].some((part) => {
        const { left, right } = part.getBoundingClientRect();
        return left < card.left - 1 || right > card.right + 1;
      });
    });
    assert.ok(!outside, 'The sample of the token guide leaves its card at ' + width + 'px');
  }
  await page.close();
}

/** An even grid in the order of the sidebar, in which every tile is one link and nothing else. */
async function checkGallery(page, origin, collection) {
  const rail = page.locator('nav[aria-label="Library navigation"]:visible');
  await expect(rail.locator('[aria-current="page"]')).toHaveText('Components');
  const names = (root) =>
    root.evaluate((element) =>
      [...element.querySelectorAll('section:has(> h2)')].map((section) => [
        section.querySelector('h2').textContent,
        // In the sidebar a new component has a mark after its name.
        ...[...section.querySelectorAll('li > a > span:first-child, li > h3 > a')].map(
          (name) => name.textContent,
        ),
      ]),
    );
  const groups = await names(collection);
  const listed = await names(rail);
  assert.deepEqual(groups, listed.slice(1, 1 + groups.length), 'The order of the sidebar');
  const tiles = collection.locator('[data-catalog-entry]');
  const drawn = await tiles.evaluateAll((all) =>
    all.map((tile) => {
      const { width, height } = tile.getBoundingClientRect();
      return {
        id: tile.dataset.catalogEntry,
        size: Math.round(width) + ' x ' + Math.round(height),
        links: [...tile.querySelectorAll('a, button, input, select, textarea, [tabindex]')]
          .filter((part) => !part.closest('[inert]'))
          .map((part) => part.getAttribute('href')),
      };
    }),
  );
  assert.equal(new Set(drawn.map(({ size }) => size)).size, 1, 'Every tile has the same size');
  for (const { id, links } of drawn)
    assert.deepEqual(links, [addressOf(id)], 'The one link of ' + id);
  // The stage belongs to the link as well as the name does.
  const covered = await tiles.first().evaluate((tile) => {
    const { left, top } = tile.getBoundingClientRect();
    return document.elementFromPoint(left + 24, top + 24) === tile.querySelector('h3 a');
  });
  assert.ok(covered, 'The link covers its tile');
  // A group has an address, and what it shows is drawn by the time it is in view.
  await page.goto(origin + '/components/#data-display');
  await expect(collection.getByRole('heading', { name: 'Data display' })).toBeInViewport();
  await expect(
    tiles.and(page.locator('[data-catalog-entry="chart"]')).locator('svg').first(),
  ).toBeInViewport();
}

/** Back shows the page where it was left, and a link opens the next one at its top. */
async function checkReturn(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(origin + '/components/');
  const specimen = page.locator('[data-catalog-entry="dialog"]');
  await specimen.scrollIntoViewIfNeeded();
  await expect(specimen.locator('[data-fui]').first()).toBeAttached();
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

/** The Enter that ends a word of an input method. Safari marks it only with the old key code. */
async function writeWord(field, key = 'Enter') {
  for (const mark of [{ isComposing: true }, { keyCode: 229 }]) {
    await field.dispatchEvent('keydown', { key, ...mark });
    await expect(field, key + ' belongs to the input method').toBeFocused();
  }
}

/** The list at the side opens its first match with Enter, but not while a word is written. */
async function checkRail(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(origin + '/components/button/');
  const field = page.getByRole('searchbox', { name: 'Filter this list' });
  await field.fill('badge');
  for (const key of ['Enter', 'ArrowDown', 'Escape']) await writeWord(field, key);
  await expect(page).toHaveURL(origin + '/components/button/');
  await expect(field).toHaveValue('badge');
  await field.press('Enter');
  await expect(page).toHaveURL(origin + '/components/badge/');
  await page.close();
}

/** The finished sites leave an input method alone, and focus goes on where a person does. */
/** A component has a mark in its first month, wherever its name leads to it. */
async function checkNew(browser, origin) {
  const { entries } = await catalogData();
  // The components of 0.1.0. A later one needs its day in catalog/additions.ts.
  const first = `accordion action-bar alert-dialog autocomplete avatar badge banner brand breadcrumbs
    button button-group calendar callout card carousel chart checkbox color-picker
    command compare composer context date-picker datetime-picker description-list dialog
    dropdown editor empty-state field file-picker file-upload filter-bar flag heading
    heatmap hover-card icon input item kanban kbd meter navbar number-input otp-input
    pagination password-input phone-input pillbox popover profile progress radio rating
    resizable segmented select separator sidebar skeleton slider stat stepper switch
    table tabs text textarea time-picker timeline toast toggle tooltip tree`;
  const known = new Set(first.split(/\s+/));
  const later = entries.map(({ id }) => id).filter((id) => !known.has(id));
  assert.deepEqual(Object.keys(added).sort(), later.sort(), 'catalog/additions.ts knows the day');
  const last = Object.values(added).sort().at(-1);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const marked = async (day) => {
    await page.clock.setFixedTime(new Date(day));
    await page.goto(origin + '/components/');
    const tiles = page
      .locator('.gallery-tile')
      .filter({ has: page.getByText('New', { exact: true }) });
    await expect(page.locator('.gallery-tile').first()).toBeVisible();
    const ids = await tiles.evaluateAll((all) => all.map((tile) => tile.dataset.catalogEntry));
    const rail = page
      .locator('.sidebar .rail-scroll a')
      .filter({ has: page.locator('[data-fui="badge"]') });
    assert.equal(await rail.count(), ids.length, 'the same marks in the side menu, ' + day);
    return ids.sort();
  };
  const young = later.filter((id) => added[id] === last);
  const seen = await marked(last + 'T12:00:00Z');
  assert.deepEqual(
    young.filter((id) => !seen.includes(id)),
    [],
    'New on its first day',
  );
  await page
    .getByRole('button', { name: /^Search/ })
    .first()
    .click();
  const name = entries.find(({ id }) => id === young[0]).name;
  await page.keyboard.type(name);
  const found = page.locator('.search-results a').filter({ hasText: name }).first();
  await expect(found.locator('[data-fui="badge"]')).toHaveText('New');
  const [year, month, day] = last.split('-').map(Number);
  assert.deepEqual(await marked(new Date(Date.UTC(year, month, day, 1)).toISOString()), []);
  await page.close();
}

async function checkSites(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const site = origin + '/examples/html/';
  await page.goto(site + 'norte/');
  const task = page.locator('main tbody tr[data-id]:visible').first();
  const id = await task.getAttribute('data-id');
  const search = page.getByRole('searchbox', { name: 'Search the tasks' });
  await search.fill('a');
  await writeWord(search);
  await search.press('Enter');
  await expect(search, 'Enter goes to the first task').not.toBeFocused();
  await page.goto(site + 'norte/work/?id=' + id);
  const title = page.getByRole('textbox', { name: 'Title' });
  await title.focus();
  await writeWord(title);
  await title.press('Enter');
  await expect(title, 'Enter keeps the title').not.toBeFocused();

  // A payment can be sent with the keyboard alone.
  await page.goto(site + 'saldo/send/?to=marta');
  await page.getByRole('textbox', { name: 'How much?' }).fill('5');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: 'Today' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Check before it goes' })).toBeFocused();
  await page.goto(site + 'saldo/payments/');
  await page
    .getByRole('link', { name: /Groenhof Market/ })
    .first()
    .click();
  const split = page.getByRole('button', { name: 'Split' });
  await split.press('Enter');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^Jonas was asked for/).first()).toBeVisible();
  await expect(split, 'back at the button that began it').toBeFocused();
  await checkUndo(page);
  await page.close();
}

/** Undo takes its own button away, and the focus still goes where a person goes on. */
async function checkUndo(page) {
  const sheet = page.getByRole('dialog');
  const split = sheet.getByRole('button', { name: 'Split' });
  const category = sheet.locator('[data-part="trigger"]');
  const memo = sheet.getByRole('textbox', { name: 'Note' });
  const row = page.getByRole('link', { name: /Groenhof Market/ }).first();
  const close = () => sheet.locator('[data-dialog-close]').click();
  const undo = () => page.getByRole('button', { name: 'Undo' }).last().press('Enter');
  const ask = async () => {
    await split.press('Enter');
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
  };
  const move = async () => {
    await category.click();
    await page.getByRole('option', { name: 'Home' }).click();
  };
  // Without the messages of what came before.
  const start = async (address) => {
    await page.goto('about:blank');
    await page.goto(address);
  };
  const address = page.url();

  // The same payment is still open, so the control that the change belongs to has the focus.
  await start(address);
  await ask();
  await undo();
  await expect(split, 'Undo of a split').toBeFocused();
  await start(address);
  await move();
  await undo();
  await expect(category, 'Undo of a category').toBeFocused();
  await start(address);
  await sheet
    .locator('#payment-receipt')
    .setInputFiles({ name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('1') });
  await undo();
  const receipt = sheet.locator('#payment-receipt, [data-remove-receipt]');
  await expect(receipt, 'Undo of a receipt').toBeFocused();

  // Another one is open. It is not drawn again, and what had the focus gets it back.
  await start(address);
  await ask();
  await close();
  await page
    .getByRole('link', { name: /Osteria Lume/ })
    .first()
    .click();
  await memo.fill('With Marta');
  await undo();
  await expect(memo, 'Undo beside another payment').toBeFocused();
  await expect(memo).toHaveValue('With Marta');

  // None is open: its row has the focus, or the heading of a list that is without it again.
  await start(address);
  await move();
  await close();
  await undo();
  await expect(row, 'Undo in the list').toBeFocused();
  await start(address.replace('?', '?category=home&'));
  await move();
  await close();
  await undo();
  await expect(page.getByRole('heading', { level: 1 }), 'Undo out of the list').toBeFocused();
  await expect(row).toHaveCount(0);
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

/**
 * The start page opens without a jump, and its components show themselves only once they work: at
 * no moment is one of them visible without what its script draws.
 */
async function checkOpening(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    window.seen = { shift: 0, empty: 0 };
    new PerformanceObserver((list) => {
      for (const { value } of list.getEntries()) window.seen.shift += value;
    }).observe({ type: 'layout-shift', buffered: true });
    const look = () => {
      const stage = document.querySelector('.front-stage');
      if (stage && Number(getComputedStyle(stage).opacity) > 0)
        for (const [root, part] of [
          ['chart', 'svg'],
          ['calendar', '[data-date]'],
        ])
          if (!stage.querySelector(`[data-fui="${root}"] ${part}`)) window.seen.empty++;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(origin);
  await expect(page.locator('.front-stage')).toHaveCSS('opacity', '1');
  await expect(page.getByRole('heading', { name: 'All of it.' })).toBeAttached();
  const { shift, empty } = await page.evaluate(() => window.seen);
  assert.ok(shift < 0.005, 'The start page moves while it opens: ' + shift);
  assert.equal(empty, 0, 'A component shows before its script has drawn it');
  await page.close();
}

/** The looks stand side by side on the page of the themes, so it waits for all of their files. */
async function checkThemesOpening(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let held = 0;
  await page.route(/(mist|linen|dusk)[^/]*$/, async (route) => {
    held++;
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.addInitScript(() => {
    window.emptyFrames = 0;
    const look = () => {
      for (const screen of document.querySelectorAll('.tile-screen > .proof'))
        if (getComputedStyle(screen).visibility === 'hidden') window.emptyFrames++;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(origin + '/themes/');
  await expect(page.locator('.tile-screen [data-fui="chart"] svg').first()).toBeVisible();
  assert.ok(held >= 3, 'The files of the looks were not found: ' + held);
  assert.equal(await page.evaluate(() => window.emptyFrames), 0, 'Themes opens with empty frames');
  await page.close();
}

/** A preview is a small window low on the page. What opens in it still ends inside the real one. */
async function checkLowDialog(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
    reducedMotion: 'reduce',
  });
  await page.goto(origin + '/components/alert-dialog/');
  await selectLanguage(page, 'HTML');
  await showExample(page, 'overview', 'HTML');
  const frame = page.locator('[data-doc-example="overview"] iframe');
  const trigger = frame.contentFrame().getByRole('button', { name: 'Delete', exact: true });
  await expect(trigger).toBeVisible();
  await expect
    .poll(async () => {
      await trigger.evaluate((node) => node.ownerDocument.querySelector('dialog').close());
      // The trigger is in view and the last button of its dialog would not be.
      await frame.evaluate((node) =>
        scrollBy({
          top: node.getBoundingClientRect().top - innerHeight + 215,
          behavior: 'instant',
        }),
      );
      await trigger.evaluate((node) => {
        node.focus({ preventScroll: true });
        node.click();
      });
      await page.waitForTimeout(100);
      return frame.evaluate((node) => {
        const box = node.contentDocument.querySelector('dialog').getBoundingClientRect();
        const { top } = node.getBoundingClientRect();
        return box.height > 0 && top + box.top >= 0 && top + box.bottom <= innerHeight;
      });
    })
    .toBe(true);
  await page.close();
}

/** The panel of a picker opens over the page: neither its field nor anything around it moves. */
async function checkPanels(browser, origin) {
  const checkOne = async (id, width) => {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    });
    await openComponent(page, origin, id);
    await selectLanguage(page, 'HTML');
    // The checked radio can still be above a Tailwind frame that React is replacing.
    await showExample(page, 'overview', 'HTML');
    const frame = page.locator('[data-doc-example="overview"] iframe');
    await frame.scrollIntoViewIfNeeded();
    const trigger = frame
      .contentFrame()
      .locator('[data-part="calendar-trigger"], [data-part="mixer-trigger"]')
      .first();
    await expect(trigger).toBeVisible();
    // The example after this one is drawn when it comes near, and may take its height then.
    await page.waitForTimeout(500);
    /** Where the field is on the page, and where this example and the one after it begin. */
    const places = () =>
      frame.evaluate((node) => {
        const button = node.contentDocument.querySelector(
          '[data-part="calendar-trigger"], [data-part="mixer-trigger"]',
        );
        const [outer, inner] = [node, button].map((part) => part.getBoundingClientRect());
        const examples = [...document.querySelectorAll('[data-doc-example]')];
        const own = examples.indexOf(node.closest('[data-doc-example]'));
        return [
          outer.left + inner.left,
          outer.top + inner.top + scrollY,
          ...examples.slice(own, own + 2).map((part) => part.getBoundingClientRect().top + scrollY),
        ].map(Math.round);
      });
    const before = await places();
    await trigger.click();
    const panel = frame.contentFrame().locator('[data-placement]');
    await expect(panel).toHaveAttribute('data-placement', 'floating');
    await page.waitForTimeout(300);
    assert.deepEqual(await places(), before, id + ' moves the page at ' + width + ' px');
    const covers = await frame.evaluate((node) => {
      const [box, button] = ['[data-placement]', '[aria-expanded="true"]'].map((name) =>
        node.contentDocument.querySelector(name).getBoundingClientRect(),
      );
      return box.top < button.bottom && box.bottom > button.top;
    });
    assert.ok(!covers, id + ' covers its field at ' + width + ' px');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    assert.deepEqual(await places(), before, id + ' leaves the page moved at ' + width + ' px');
    await page.close();
  };
  const pickers = ['color-picker', 'date-picker', 'datetime-picker', 'time-picker'];
  for (const { id } of all)
    if (pickers.includes(id)) await Promise.all([checkOne(id, 1440), checkOne(id, 390)]);
}

/** A long menu hangs over the example after it, and all of it can be seen and pressed. */
async function checkLongMenu(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  await openComponent(page, origin, 'dropdown');
  await selectLanguage(page, 'HTML');
  await showExample(page, 'filter-a-long-list', 'HTML');
  const example = page.locator('[data-doc-example="filter-a-long-list"]');
  await example.scrollIntoViewIfNeeded();
  // The next one covers it only once it is drawn.
  await expect(page.locator('[data-doc-example="icon-trigger"] [data-drawn]')).toBeAttached();
  const frame = example.locator('iframe');
  await frame.contentFrame().getByRole('button', { name: 'Choose an island' }).click();
  await expect
    .poll(() =>
      frame.evaluate((node) => {
        const edge = node.getBoundingClientRect();
        const next = document.querySelector('[data-doc-example="icon-trigger"] iframe');
        const last = [...node.contentDocument.querySelectorAll(':popover-open button')].at(-1);
        const { left, bottom } = last.getBoundingClientRect();
        const reaches = edge.top + bottom > next.getBoundingClientRect().top;
        return (
          reaches &&
          document.elementFromPoint(edge.left + left + 20, edge.top + bottom - 4) === node
        );
      }),
    )
    .toBe(true);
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
        const words = part.innerText.replace(/\s+/g, '');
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
    await expect(still.getByRole('link', { name: 'Tidewheel' })).toBeVisible();
    await still.getByRole('link', { name: 'Get started' }).click();
    await expect(still).toHaveURL(origin + '/guides/installation/');
    await expect(still.getByRole('heading', { level: 1 })).toBeInViewport();
    const snippets = still.locator('.without-script pre');
    await expect(snippets.first()).toContainText('/forma/styles/index.css');
    for (const command of [
      'bunx formafui init',
      'bunx formafui install',
      'bun add formafui',
      'fui build -i "./templates/**/*.html" -o ./public/',
      '/forma/src/index.js',
      'cp -R node_modules/formafui/forma public/',
      "from 'formafui/react'",
    ])
      await expect(snippets.filter({ hasText: command }).first()).toBeVisible();
    // Every component is reached from there, with an example that works.
    await still.goto(origin + '/components/');
    await still.getByRole('link', { name: 'Accordion' }).click();
    await expect(still).toHaveURL(origin + '/components/accordion/');
    await expect(still.locator('.without-script-example details').first()).toBeVisible();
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
    // Safari counts neither the page nor its fonts as ready while a script is held back.
    await page.goto(origin, { waitUntil: 'commit' });
    await expect(page.locator('.front-headline h1')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const states = Array.from(document.fonts, (font) => font.status);
          return states.includes('loaded') && !states.includes('loading');
        }),
      )
      .toBe(true);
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

  // A word that is changed in the source changes the form beside it, and nothing else in it.
  const change = page.getByRole('region', { name: 'Change one word.' });
  const form = change.getByRole('form', { name: 'Table for two' });
  const name = form.getByRole('textbox', { name: 'Name' });
  // Clicking while a panel moves can miss the row. The subsequent scroll closes the menu.
  async function choose(label, value) {
    await change.getByRole('button', { name: label }).click();
    const menu = page.getByRole('menu', { name: label });
    await expect(menu).toBeVisible();
    await menu.evaluate((panel) =>
      Promise.all(panel.getAnimations({ subtree: true }).map((move) => move.finished)),
    );
    await menu.getByRole('menuitemradio', { name: value, exact: true }).click();
  }
  await name.fill('Rui Melo');
  for (const [label, target, attribute] of [
    ['Density of the card', form, 'data-density'],
    ['Appearance of the name field', name, 'data-appearance'],
    ['Appearance of the button', form.getByRole('button'), 'data-appearance'],
  ]) {
    const word = change.getByRole('button', { name: label });
    const menu = page.getByRole('menu', { name: label });
    const rows = menu.getByRole('menuitemradio');
    const looks = new Set();
    await word.click();
    const values = await rows.allTextContents();
    await page.keyboard.press('Escape');
    for (const value of values) {
      await choose(label, value);
      await expect(word).toBeFocused();
      await expect(target).toHaveAttribute(attribute, value);
      looks.add(
        await target.evaluate(async (element) => {
          await Promise.all(element.getAnimations().map((move) => move.finished));
          const { height } = element.getBoundingClientRect();
          const { backgroundColor, borderTopColor, borderRadius } = getComputedStyle(element);
          return [height, backgroundColor, borderTopColor, borderRadius].join();
        }),
      );
    }
    assert.equal(looks.size, values.length, label + ': two words look the same');
  }
  await expect(form.getByRole('switch', { name: 'By the window' })).toBeChecked();
  const ends = await form.evaluate((element) =>
    ['input[data-fui="input"]', '[data-fui="switch"]', 'button'].map((part) =>
      Math.round(element.querySelector(part).getBoundingClientRect().right),
    ),
  );
  assert.equal(new Set(ends).size, 1, 'the switch ends where the field and the button do');
  await choose('Kind of the choice', 'checkbox');
  await expect(form.getByRole('checkbox', { name: 'By the window' })).toBeChecked();
  await expect(name).toHaveValue('Rui Melo');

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
  const made = page.getByRole('region', { name: 'See what it makes.' }).getByRole('listitem');
  assert.ok((await made.count()) > 1);
  for (const site of await made.all()) {
    const address = new URL(await site.getByRole('link').getAttribute('href'), origin).href;
    const answer = await page.request.get(address);
    assert.equal(answer.status(), 200, address);
    assert.doesNotMatch(
      await answer.text(),
      /src="\/catalog\/start/,
      address + ' is the start page',
    );
    await site.scrollIntoViewIfNeeded();
    await expect
      .poll(() => site.locator('img').evaluate((image) => image.naturalWidth), { message: address })
      .toBeGreaterThan(300);
    // All of the panel leads there, also where the picture is.
    assert.ok(
      await site.evaluate((panel) => {
        const { left, top, width, height } = panel.getBoundingClientRect();
        const [x, y] = [left + width / 2, Math.min(top + height - 40, innerHeight - 10)];
        return Boolean(document.elementFromPoint(x, y)?.closest('a'));
      }),
      address + ' does not open from its picture',
    );
  }
  assert.deepEqual(errors, []);
  await page.close();
}

/** The native Select may stand only where it is the subject: in its own card, and on its own page. */
const selectSamples = '[data-catalog-entry="select"]';
/** What only holds other things, so being inside it says nothing about who drew a control. */
const holders =
  'page theme card sidebar dialog dialog-group popover field cluster stack grid section navbar'.split(
    ' ',
  );

/**
 * The site is made of its own library: no control that the page or the browser draws, no list that
 * the system opens, and no hint from a `title`.
 */
async function checkOwnControls(browser, origin) {
  const found = [];
  const scan = async (page, where) => {
    const read = () =>
      page.evaluate(
        ([holders, samples]) => {
          const component =
            '[data-fui]' + holders.map((name) => `:not([data-fui="${name}"])`).join('');
          const name = (element) =>
            element.localName +
            Array.from(element.classList, (one) => '.' + one).join('') +
            ' "' +
            (element.getAttribute('aria-label') ?? element.textContent).trim().slice(0, 32) +
            '"';
          // A hidden radio over a label is a control too, so only what takes no room is left out.
          const shown = (element) =>
            element.checkVisibility({ visibilityProperty: true }) &&
            element.getBoundingClientRect().width >= 4 &&
            !element.closest('[inert]');
          const all = (selector) => [...document.querySelectorAll(selector)].filter(shown);
          const controls =
            'button, input:not([type="hidden"]), select, textarea, details > summary, progress, meter';
          return [
            ...all('[title]').map((element) => 'title on ' + name(element)),
            ...all('select')
              .filter((element) => !element.closest(samples))
              .map((element) => 'the list of the system in ' + name(element)),
            ...all(controls)
              .filter((element) => !element.closest(component))
              .map((element) => 'not a component: ' + name(element)),
          ];
        },
        [holders, selectSamples],
      );
    // What opens starts later too, so only what stays is a fault.
    const end = Date.now() + patience;
    let faults = await read();
    while (faults.length && Date.now() < end) {
      await page.waitForTimeout(100);
      faults = await read();
    }
    found.push(...new Set(faults.map((fault) => where + ' has ' + fault)));
  };
  const visit = async (page, address, sign) => {
    await page.goto(origin + addressOf(address));
    await expect(page.locator('#main-content').locator(sign).first()).toBeVisible();
    // The page is drawn before its components start. Until then a select is the one of the system.
    await expect(
      page.locator('[data-fui="select-menu"]:not([data-mounted], [inert] *)'),
    ).toHaveCount(0);
  };
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    for (const [address, sign] of [
      ['', 'h1'],
      ['components', 'h1'],
      ['patterns', '[data-fui="select-menu"]'],
      ['showcase', 'h1'],
      ['installation', '.steps:visible'],
      ['theming', '.guide-looks'],
      ['tokens', '.token-more'],
      ['themes', '.tile-screen'],
      ['button', '.lab-fields .lab-row'],
      ['filter-bar', '.lab-fields .lab-row'],
    ]) {
      await visit(page, address, sign);
      await scan(page, address || 'the start page');
      if (address === 'button') {
        await page.getByRole('tab', { name: 'Style', exact: true }).click();
        await expect(page.locator('.lab-style .knob').first()).toBeVisible();
        await scan(page, 'the style of a button');
      }
      if (address === 'installation') {
        for (const name of ['HTML', 'React', 'Tailwind']) {
          const tab = page.getByRole('tab', { name, exact: true });
          await tab.click();
          await expect(tab).toHaveAttribute('aria-selected', 'true');
          await scan(page, 'installation ' + name);
        }
      }
    }
    // One look in the workshop, with its settings.
    await visit(page, 'themes', '.tile-screen');
    await page.locator('.workshop-bar').getByRole('radio', { name: 'Today' }).click();
    await expect(page.locator('.workshop-panel')).toBeVisible();
    await scan(page, 'the workshop');
    // What opens over the page.
    await page.getByRole('button', { name: 'Theme', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Theme editor' });
    await editor.getByRole('button', { name: 'Any color' }).click();
    await scan(page, 'the theme editor');
    await editor.getByRole('button', { name: 'Close theme editor' }).click();
    await page.getByRole('button', { name: /^Search library/ }).click();
    await expect(page.getByRole('dialog', { name: 'Search the library' })).toBeVisible();
    await scan(page, 'the search');
    await page.close();
  }
  assert.deepEqual([...new Set(found)], [], 'The site uses its own components');
}

/** Check the visible native controls and, on a phone, the area that answers a finger. */
function inspectControls(root, { id, touch }) {
  const lists = id === 'select' ? 'select:is([multiple], [size])' : 'select';
  const faults = [...root.querySelectorAll('[title], ' + lists)]
    .filter((node) => node.checkVisibility({ visibilityProperty: true }))
    // A hidden list stays in the page for the form.
    .filter((node) => node.title || node.getBoundingClientRect().width >= 4)
    .map((node) => `the browser draws the hint or the list of a ${node.localName}`);
  if (!touch) return faults;
  const inside = root.ownerDocument;
  const controls =
    'button, a[href], input, select, textarea, summary, [role="button"], [data-part="item"]';
  // A plain link is as tall as its line, and a press beside the draft of a tags input arrives in it.
  const exempt = 'a:not([data-fui], [data-part], nav a), [data-part="draft"]';
  const fields =
    'select, textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"])';
  const styleOf = (node) => inside.defaultView.getComputedStyle(node);
  const small = [];
  for (const node of root.querySelectorAll(controls)) {
    if (node.matches(':disabled, ' + exempt) || !node.checkVisibility({ opacityProperty: true }))
      continue;
    node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const { left, top, width, height } = node.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const answers = (away) => {
      const hit = inside.elementFromPoint(x, y + away);
      return node.contains(hit) || hit?.closest('label')?.control === node;
    };
    // One that lies under something else, such as the field behind a button, is not pressed there.
    if (width < 2 || height < 2 || !answers(0)) continue;
    let tall = 1;
    for (const way of [-1, 1]) for (let away = 1; away < 44 && answers(way * away); away++) tall++;
    const name = node.dataset.part ?? node.dataset.fui ?? node.localName;
    // It is 44 px. Two that stand under one another share the room between them.
    if (tall < 40) small.push(`${name} answers a finger in ${tall} px`);
    // An iPhone zooms in on a field with smaller letters, and stays there.
    const letters = parseFloat(styleOf(node).fontSize);
    if (node.matches(fields) && letters < 16) small.push(`${name} has letters of ${letters} px`);
  }
  return [...faults, ...new Set(small)];
}

/** Opens all that a click opens in an example, one after another, and tells what of it is covered. */
async function openAll(section) {
  const frame = section.querySelector('iframe');
  const root = (frame?.contentDocument ?? section).querySelector('[data-preview-content]');
  const page = document;
  const inside = root.ownerDocument;
  const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
  const painted = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const opened = () => [...inside.querySelectorAll(':popover-open, dialog[open]')];
  /** Its corners and its middle: what is there on the page, and what is there in the example. */
  function hidden(surface) {
    const { left, top, right, bottom } = surface.getBoundingClientRect();
    const { x = 0, y = 0 } = frame?.getBoundingClientRect() ?? {};
    const inset = 10;
    return [
      [left + inset, top + inset],
      [right - inset, top + inset],
      [(left + right) / 2, (top + bottom) / 2],
      [left + inset, bottom - inset],
      [right - inset, bottom - inset],
    ]
      .map(([across, down]) => {
        const above = page.elementFromPoint(x + across, y + down);
        if (!above) return 'outside the window';
        if (frame && above !== frame) return 'below ' + (above.className || above.localName);
        const own = inside.elementFromPoint(across, down);
        if (own && (surface.contains(own) || own.contains(surface))) return '';
        return own ? 'below ' + (own.dataset.fui ?? own.dataset.part ?? own.localName) : 'cut off';
      })
      .filter(Boolean);
  }
  /** The buttons of a dialog whose words take two lines. */
  const broken = (surface) =>
    [...surface.querySelectorAll('[data-fui="button"]')].filter((button) => {
      const words = inside.createRange();
      words.selectNodeContents(button);
      const { height } = words.getBoundingClientRect();
      const size = parseFloat(inside.defaultView.getComputedStyle(button).fontSize);
      return button.textContent.trim() && height > size * 2.2;
    });
  const nameOf = (trigger) => (trigger.getAttribute('aria-label') ?? trigger.textContent).trim();
  const faults = [];
  let count = 0;
  // A command with two dashes is one of our own, and opens nothing.
  const commands = '[commandfor]:not([command^="--"])';
  const triggers = [
    ...root.querySelectorAll(
      `:is([popovertarget], ${commands}, [data-dialog-open], [aria-haspopup], [aria-expanded]):not(:disabled)`,
    ),
  ].filter(
    (trigger) =>
      trigger.checkVisibility({ visibilityProperty: true }) &&
      // The button of a live activity stands in what it opens.
      !trigger.closest('[popover]:not([data-part="activity"]), dialog, a') &&
      !trigger.closest('[data-part="activity"] > [data-part="panel"]'),
  );
  for (const trigger of triggers) {
    trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
    const before = opened();
    const another = () => opened().find((one) => !before.includes(one));
    trigger.focus({ preventScroll: true });
    // Some open as soon as they have the focus, and a click would close them again.
    if (!another()) trigger.click();
    // Under reduced motion, a synchronous open needs a layout and a paint.
    // Keep the full observation window for anything that has yet to open.
    if (another()) await painted();
    else await wait(60);
    // Only a button that shows or hides something in the page itself opens nothing.
    const opens = trigger.matches(
      `[popovertarget], ${commands}, [data-dialog-open], [aria-haspopup]`,
    );
    for (let turn = 0; opens && !another() && turn < 100; turn++) await wait(50);
    const surface = another();
    if (!surface) {
      if (opens) faults.push(`“${nameOf(trigger)}” opens nothing`);
      continue;
    }
    count++;
    // A frame grows, moves or scrolls when something opens in it.
    let left = hidden(surface);
    for (let turn = 0; left.length && turn < 60; turn++) {
      await wait(50);
      left = hidden(surface);
    }
    if (left.length) faults.push(`“${nameOf(trigger)}” opens ${[...new Set(left)].join(', ')}`);
    for (const button of surface.localName === 'dialog' ? broken(surface) : [])
      faults.push(`“${button.textContent.trim()}” takes two lines`);
    for (const one of opened().reverse())
      if (one.localName === 'dialog') one.close();
      else one.hidePopover();
    await painted();
  }
  return { count, faults };
}

/** What opens in an example lies above the examples after it, and all of it can be seen. */
async function checkOpens(browser, origin, ids) {
  // Keep the warm browser cache but reset preferences on each visit. Start a fresh
  // context when switching from a mouse to a touchscreen.
  const left = [1440, 390].flatMap((width) => ids.map((id) => ({ id, width })));
  const faults = [];
  let all = 0;
  async function worker() {
    let page;
    let watched;
    try {
      for (let next; (next = left.shift());) {
        const { id, width } = next;
        const touch = width < 500;
        if (page?.viewportSize().width !== width) {
          await page?.close();
          page = await browser.newPage({
            viewport: { width, height: touch ? 844 : 900 },
            hasTouch: touch,
            isMobile: touch,
            reducedMotion: 'reduce',
          });
          page.setDefaultTimeout(patience);
          watched = await watch(page);
          await page.addInitScript(() => {
            if (window !== window.top) return;
            localStorage.clear();
            sessionStorage.clear();
            // The first pass already exercised Tailwind and persistence. Start this pass
            // in HTML so the browser doesn't mount a set of throwaway Tailwind iframes.
            localStorage.setItem('forma-docs-language', 'html');
          });
        }
        await openComponent(page, origin, id);
        for (const mode of ['HTML', 'React']) {
          if (mode === 'React')
            await page.evaluate(() => {
              localStorage.clear();
              sessionStorage.clear();
            });
          await selectLanguage(page, mode);
          const slugs = await page
            .locator('[data-doc-example]')
            .evaluateAll((sections) => sections.map((section) => section.dataset.docExample));
          for (const slug of slugs) {
            const section = page.locator(`[data-doc-example="${slug}"]`);
            const root = previewRoot(section, mode);
            try {
              await showExample(page, slug, mode);
            } catch (error) {
              const frozen = await watched.frozen();
              if (!frozen) throw error;
              throw new Error(`${error.message}: the page ${frozen}`, { cause: error });
            }
            await expect(root).toBeVisible();
            const own = await root.evaluate(inspectControls, { id, touch });
            const { count, faults: found } = await section.evaluate(openAll);
            all += count;
            faults.push(
              ...[...own, ...found].map((fault) => `${id}/${slug} ${mode} at ${width}px: ${fault}`),
            );
          }
        }
      }
    } finally {
      await page?.close();
    }
  }
  await Promise.all(Array.from({ length: Math.min(left.length, workers) }, worker));
  assert.deepEqual(faults, [], 'What opens in an example cannot be seen');
  return all;
}

/** Two examples whose dialog is a sheet, and one whose stage would lose its round corners. */
async function checkStages(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const whole = async (stage, name) => {
    await stage.scrollIntoViewIfNeeded();
    const root = stage.locator('iframe').contentFrame().locator('body');
    await root.locator('[data-dialog-open], [commandfor]').first().click();
    await expect(root.locator('dialog[open]')).toBeVisible();
    const cut = () =>
      root.evaluate(({ ownerDocument: { scrollingElement } }) => {
        const dialog = scrollingElement.ownerDocument.querySelector('dialog[open]');
        const parts = [dialog, ...dialog.querySelectorAll('[data-part="body"], form')];
        const { top, bottom } = dialog.getBoundingClientRect();
        return Math.max(
          -top,
          bottom - dialog.ownerDocument.defaultView.innerHeight,
          ...parts.map((part) => part.scrollHeight - part.clientHeight),
        );
      });
    await expect.poll(cut, name + ' shows all of its dialog').toBeLessThan(2);
    const corners = await stage.evaluate((element) => {
      const { left, top } = element.getBoundingClientRect();
      const corner = document.elementFromPoint(left + 1, top + 1);
      return corner?.localName !== 'iframe';
    });
    assert.ok(corners, name + ' keeps its round corners');
    await page.keyboard.press('Escape');
  };
  for (const address of [
    'dialog',
    'dialog?placement=bottom-sheet',
    'dialog?placement=side-sheet',
    'alert-dialog?confirm=type-the-name&icon=visible',
  ]) {
    await page.goto(origin + addressOf(address));
    await selectLanguage(page, 'HTML');
    await expect(
      page.locator('.lab-stage [data-drawn] iframe[aria-label$=" HTML example"]'),
    ).toBeVisible();
    await whole(page.locator('.lab-stage'), address);
  }
  await page.close();
}

/** Fields under one another are as wide as one alone, so a phone number is never cut. */
async function checkFieldWidths(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const mode of ['HTML', 'React'])
    for (const [id, slug] of [
      ['phone-input', 'office-extension'],
      ['field', 'checked-before-sending'],
    ]) {
      await openComponent(page, origin, id);
      await selectLanguage(page, mode);
      await showExample(page, slug, mode);
      const root = previewRoot(page.locator(`[data-doc-example="${slug}"]`), mode);
      await expect(root).toBeVisible();
      for (const input of await root.locator('input[data-fui="input"]:visible').all()) {
        const [has, needs] = await input.evaluate((field) => [
          field.clientWidth,
          field.scrollWidth,
        ]);
        assert.ok(has >= needs && has > 160, `${id}/${slug} ${mode}: ${has} of ${needs} px`);
      }
    }
  await page.close();
}

const all = await catalogEntries();
const entries = share(all);
const lastLanguage = new WeakMap();
await withCatalog(async (browser, origin) => {
  await visitEntries(browser, origin, entries, async (page, { id, variants: slugs }) => {
    // A first visit opens on Tailwind. After that every page keeps the language that was left behind.
    const kept = lastLanguage.get(page) ?? 'Tailwind';
    await expect(languageOption(page, kept)).toBeChecked();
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
    for (const [index, mode] of ['Tailwind', 'HTML', 'React'].entries()) {
      // Every mode ends at 1366 px, where the following mode starts.
      if (index === 0) await page.setViewportSize({ width: 320, height: 900 });
      await selectLanguage(page, mode);
      // The radio updates immediately. Detail swaps the examples and restores the
      // scroll position later. Wait for that render before clicking the first link.
      if (mode === 'React')
        await expect(page.locator('.doc-setup .doc-import code')).toContainText('formafui/react');
      else
        await expect(page.locator('.doc-setup [aria-label="Tailwind setup"]')).toHaveCount(
          mode === 'Tailwind' ? 1 : 0,
        );
      lastLanguage.set(page, mode);
      // A revealed example stays mounted. Resize the page once per width, checking every
      // preview at every width before interacting with anything that changes its contents.
      const examples = [];
      for (const slug of ['', ...slugs]) {
        examples.push({ slug, root: await checkSection(page, id, slug, mode) });
        // Only the first link of the first language is followed on the phone.
        if (!slug && index === 0) await page.setViewportSize({ width: 1366, height: 900 });
      }
      for (const width of [320, 741, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        await checkWidths(page, slugs, mode);
      }
      for (const { slug, root } of examples) await checkInteraction(page, root, id, slug);
      const duplicateIds = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
        return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      });
      assert.deepEqual(duplicateIds, [], id + '/' + mode + ' has conflicting document IDs');
      // The browser goes to an element of that name before the page can go to the section.
      const taken = await page
        .locator('[data-doc-section]')
        .evaluateAll((nodes) =>
          nodes
            .map((node) => node.dataset.docSection)
            .filter((name) => document.getElementById(name)),
        );
      assert.deepEqual(taken, [], id + '/' + mode + ' has an id with the name of a section');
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
  const opened = await checkOpens(
    browser,
    origin,
    entries.map(({ id }) => id),
  );
  console.log(opened + ' menus, dialogs and panels of the examples were opened');
  // What is not about one component is checked once, by the first part.
  if (!share([true]).length || (process.env.FUI_COMPONENT_EDIT === '1' && process.argv.length > 2))
    return;
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  // The address that the gallery had on the overview leads to its own page.
  await page.goto(origin + '/#/overview?section=components');
  await expect(page).toHaveURL(origin + '/components/');
  await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible();
  // Looked up by their names, the Firefox of Playwright crashes further down.
  const collection = page.locator('section.gallery');
  await expect(collection).toHaveRole('region');
  await expect(collection).toHaveAccessibleName('Components');
  if (!process.argv.slice(2).length)
    await expect(collection.locator('[data-catalog-entry]')).toHaveCount(all.length - 2);
  await checkGallery(page, origin, collection);
  await page.keyboard.press('Control+k');
  const words = page.getByRole('textbox', { name: 'Search components and guides' });
  await words.fill('badge');
  await writeWord(words);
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
  await page.goto(origin + '/examples/html/norte/?label=bug');
  const tasks = page.locator('main tbody tr[data-id]:visible');
  await expect(tasks.first()).toBeVisible();
  await expect(tasks.filter({ hasNotText: 'Bug' })).toHaveCount(0);
  // Links in the examples end on a page of their own, which leads to every finished site.
  await page.goto(origin + '/examples/html/?status=draft#story-sunset');
  for (const [name, title] of [
    ['Tidewheel', /Tidewheel/],
    ['Norte', /Norte/],
    ['Saldo', /Saldo/],
    ['Turno', /Turno/],
  ]) {
    await page.getByRole('link', { name }).click();
    await expect(page).toHaveTitle(title);
    await page.goBack();
  }
  await page.close();
  // The remaining checks each open their own isolated pages.
  const checks = [
    checkHeadline,
    checkReturn,
    checkSearch,
    checkRail,
    checkNew,
    checkSites,
    checkMissingFile,
    checkFirstPaint,
    checkOpening,
    checkThemesOpening,
    checkOwnControls,
    checkLowDialog,
    checkPanels,
    checkStages,
    checkFieldWidths,
  ];
  if (all.some(({ id }) => id === 'dropdown')) checks.push(checkLongMenu);
  const patterns = 2;
  if (!process.argv.slice(2).length) checks.push(checkStart);
  const failures = [];
  async function checkPages() {
    for (let check; (check = checks.shift());) {
      try {
        await check(browser, origin, all.length - patterns);
      } catch (error) {
        failures.push(check.name + ': ' + error.message);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(workers, checks.length) }, checkPages));
  assert.deepEqual(failures, [], 'Catalog page failures');
});
const count = entries.reduce((sum, entry) => sum + entry.variants.length + 1, 0);
console.log(
  'Verified ' +
    count +
    ' authored examples across ' +
    entries.length +
    ' families, in Tailwind, HTML and React.',
);
