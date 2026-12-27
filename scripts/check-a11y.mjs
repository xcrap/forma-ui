import assert from 'node:assert/strict';
import { addressOf } from '../catalog/addresses.ts';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, patience } from './patience.mjs';
import { restless } from './restless.mjs';
import {
  catalogEntries,
  previewRoot,
  selectLanguage,
  share,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

const source = await readFile(new URL(import.meta.resolve('axe-core/axe.min.js')));
// The preview server supplies one cacheable script to pages and same-origin srcdoc frames.
// A fresh document still gets its own axe instance and runs all the same rules.
const axePath = '/__checks/axe.min.js';
const serveAxe = {
  name: 'check-axe',
  configurePreviewServer(server) {
    server.middlewares.use(axePath, (_request, response) => {
      response.writeHead(200, {
        'Content-Type': 'text/javascript',
        'Cache-Control': 'private, max-age=3600',
      });
      response.end(source);
    });
  },
};
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** All that can change between light and dark. The rest is read once. */
const colorRules = ['color-contrast', 'link-in-text-block'];
const violations = [];
let scans = 0;

const sectionSelector = '[data-playground], [data-doc-example]';

// Wait for the preview and enter its same-origin document in one browser turn.
// Each frame runs its own axe. A retry only waits for mounting, never repeats a scan.
function scan({ selector, runOnly, opened, axePath, checkLists, preview, sectionSelector }) {
  let view = window;
  if (preview) {
    const { index, theme } = preview;
    const section = window.document.querySelectorAll(sectionSelector)[index];
    if (!section) return false;
    if (!opened) section.scrollIntoView({ block: 'center', behavior: 'instant' });
    // The language radio can change while the Tailwind iframe is still on screen.
    const frames = section.querySelectorAll('iframe');
    const frame = frames[0];
    if (
      frames.length !== 1 ||
      !frame.matches('.native-preview[data-drawn] iframe[aria-label$=" HTML example"]') ||
      frame.contentDocument?.documentElement?.dataset.theme !== theme ||
      !frame.contentDocument.querySelector('[data-preview-content] [data-fui]')
    )
      return false;
    view = frame.contentWindow;
    // The page shows through a frame. Without this, its colors would be judged on white.
    let node = frame;
    const ground = () => getComputedStyle(node).backgroundColor;
    while (node.parentElement && ground() === 'rgba(0, 0, 0, 0)') node = node.parentElement;
    view.document.body.style.backgroundColor = ground();
  }
  return collectIssues();

  async function collectIssues() {
    const document = view.document;
    if (!view.axe) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Cannot load axe from ' + axePath));
        script.src = axePath;
        document.head.append(script);
      });
    }
    // Action bars and newly mounted notices can fade in even with reduced motion.
    // Wait for their real colors before asking axe to measure the contrast.
    const bars = document.querySelectorAll(
      '[data-fui="action-bar"], [data-fui="banner"], [data-fui="callout"]',
    );
    for (const bar of bars) {
      const fades = bar.getAnimations().filter((move) => move.transitionProperty === 'opacity');
      if (fades.length) await Promise.all(fades.map((move) => move.finished));
    }
    // The list can stand out of the element that opens.
    const surfaces = opened ? Array.from(document.querySelectorAll(opened)) : [];
    const covers = surfaces
      .flatMap((surface) => [surface, ...surface.querySelectorAll('*')])
      .map((part) => part.getBoundingClientRect());
    const isCovered = ({ target }) => {
      const node = document.querySelector(target);
      if (!node || surfaces.some((surface) => surface.contains(node))) return false;
      const { left, right, top, bottom } = node.getBoundingClientRect();
      return covers.some(
        (box) => left < box.right && right > box.left && top < box.bottom && bottom > box.top,
      );
    };
    // Native previews are scanned in their own documents once their contents have mounted.
    const context = selector ? document.querySelector(selector) : document;
    const result = await view.axe.run(context, {
      iframes: false,
      resultTypes: ['violations'],
      runOnly,
    });
    const issues = result.violations.flatMap((rule) =>
      rule.nodes
        .filter((node) => rule.id !== 'target-size' || !isCovered(node))
        .map((node) => ({
          rule: rule.id,
          target: node.target,
          reason: node.failureSummary,
        })),
    );
    // Safari takes the role away from a list without markers unless it says so itself.
    if (checkLists) {
      for (const list of context.querySelectorAll('ul:not([role]), ol:not([role])')) {
        if (
          view.getComputedStyle(list).listStyleType === 'none' &&
          !list.closest('nav, [aria-hidden="true"]')
        )
          issues.push({ rule: 'role="list"', target: list.cloneNode().outerHTML });
      }
    }
    return issues;
  }
}

/** `opened` is what somebody has just opened. The size of what it covers was read before that. */
async function audit(page, name, rules = null, opened = null, preview = null) {
  // React previews share the page scan. Wait for each to mount without sending
  // the entire scanner to the browser or fetching an empty report each time.
  if (preview?.mode === 'React') {
    const ready = await page.waitForFunction(
      ({ sectionSelector, index }) => {
        const section = document.querySelectorAll(sectionSelector)[index];
        if (!section) return false;
        section.scrollIntoView({ block: 'center', behavior: 'instant' });
        return Boolean(section.querySelector('.react-example [data-preview-content] [data-fui]'));
      },
      { sectionSelector, index: preview.index },
      { timeout: patience },
    );
    return ready.dispose();
  }
  const options = {
    selector: preview ? '[data-preview-content]' : null,
    runOnly: rules ?? { type: 'tag', values: tags },
    opened,
    axePath,
    checkLists: !rules,
    preview,
    sectionSelector,
  };
  let found;
  if (preview) {
    const handle = await page.waitForFunction(scan, options, { timeout: patience });
    found = await handle.jsonValue().finally(() => handle.dispose());
  } else {
    found = await page.evaluate(scan, options);
    // By now every example of the page is there, and all of this runs with reduced motion.
    const moving = await page.evaluate(restless);
    found.push(...moving.map((target) => ({ rule: 'reduced motion', target })));
  }
  violations.push(...found.map((issue) => ({ page: name, ...issue })));
  scans++;
}

const overlays = {
  'alert-dialog': ['[data-dialog-open]', 'dialog[open]'],
  dialog: ['[data-dialog-open]', 'dialog[open]'],
  command: ['[data-command-open]', 'dialog[open]'],
  context: ['[data-context-trigger]', ':popover-open'],
  dropdown: ['[popovertarget]', ':popover-open'],
  'hover-card': ['[data-fui="hover-card"] > a', ':popover-open', 'hover'],
  popover: ['[popovertarget]', ':popover-open'],
  autocomplete: ['[role="combobox"]', ':popover-open'],
  'color-picker': ['[data-part="mixer-trigger"]', ':popover-open'],
  'date-picker': ['[data-part="calendar-trigger"]', ':popover-open'],
  'datetime-picker': ['[data-part="calendar-trigger"]', ':popover-open'],
  'filter-bar': ['[data-part="trigger"]', ':popover-open'],
  'phone-input': ['[data-part="trigger"]', ':popover-open'],
  pillbox: ['summary', 'details[open]'],
  'tags-input': ['[data-part="draft"]', ':popover-open'],
  'time-picker': ['[data-part="calendar-trigger"]', ':popover-open'],
  tooltip: ['[interestfor], [popovertarget]', ':popover-open', 'hover'],
};

/** Text is only readable at its real contrast once the surface has faded in. */
const settled = (surface) =>
  surface.evaluate((element) =>
    Promise.all(
      element
        .getAnimations()
        // One that follows the scroll position never ends.
        .filter(({ timeline }) => timeline === element.ownerDocument.timeline)
        .map(({ finished }) => finished),
    ),
  );

async function checkOverlay(page, section, mode, id, theme, rules, index) {
  if (!Object.hasOwn(overlays, id)) return;
  const [selector, opened, action = 'click'] = overlays[id];
  const root = previewRoot(section, mode);
  const opener = root.locator(selector).first();
  await opener[action]();
  // Hovering does not give the preview frame the keyboard, which Escape needs below.
  if (action === 'hover') await opener.focus();
  await expect(root.locator(opened)).toBeVisible();
  await settled(root.locator(opened));
  const preview = mode === 'HTML' ? { index, mode, theme } : null;
  await audit(page, `${id}/${mode}/open ${theme}`, rules, opened, preview);
  await page.keyboard.press('Escape');
  await expect(root.locator(opened)).toHaveCount(0);
}

const entries = share(await catalogEntries());
const named = process.argv.length > 2;
const includeSite = !named && (process.env.CHECK_PART || '1/1').startsWith('1/');
async function checkPages(browser, origin) {
  await visitEntries(browser, origin, entries, async (page, { id, variants }) => {
    const sections = page.locator(sectionSelector);
    await expect(sections).toHaveCount(variants.length + 2);
    for (const mode of ['HTML', 'React']) {
      await selectLanguage(page, mode);
      for (const theme of ['light', 'dark']) {
        const rules = theme === 'dark' ? colorRules : null;
        const names = await sections.evaluateAll((nodes) =>
          nodes.map((node) => node.dataset.docExample || 'playground'),
        );
        assert.equal(names.length, variants.length + 2, id + ' preview count');
        for (const [index, example] of names.entries()) {
          const section = sections.nth(index);
          try {
            await audit(page, `${id}/${mode}/${example} ${theme}`, rules, null, {
              index,
              mode,
              theme,
            });
          } catch (cause) {
            const state = await section
              .evaluate((node) => {
                const { top, height } = node.getBoundingClientRect();
                return {
                  ready: document.readyState,
                  top,
                  height,
                  viewport: window.innerHeight,
                  frame: node.querySelector('iframe')?.contentDocument?.readyState ?? 'absent',
                  react: Boolean(node.querySelector('.react-example [data-preview-content]')),
                };
              })
              .catch(() => 'section unavailable');
            throw new Error(
              `Preview scan failed for ${id}/${mode}/${example} ${theme} at ${page.url()} ${JSON.stringify(state)} ${cause.message}`,
              { cause },
            );
          }
        }
        // Anywhere else, the sticky header covers part of whatever is passing under it.
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await audit(page, `${id}/${mode} ${theme}`, rules);
        const overview = page.locator('[data-doc-example="overview"]');
        await checkOverlay(page, overview, mode, id, theme, rules, names.indexOf('overview'));
        const next = theme === 'light' ? 'dark' : 'light';
        // The last scan can hold up the two animation frames Playwright needs
        // for a real pointer click. Give it the same deadline as a lazy preview.
        const toggle = page.getByRole('button', { name: `Use ${next} theme` });
        try {
          await toggle.click({ timeout: patience });
          await expect(page.locator('html')).toHaveAttribute('data-theme', next);
        } catch (cause) {
          const current = await page
            .locator('html')
            .getAttribute('data-theme')
            .catch(() => null);
          throw new Error(
            `Theme switch failed for ${id}/${mode} at ${page.url()} (expected ${next}, saw ${current}). ${cause.message}`,
            { cause },
          );
        }
      }
    }
  });

  // Only the first partition checks the shared site and showcase pages.
  if (!includeSite) return;
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const routes = 'overview components patterns installation themes tokens showcase changelog'.split(
    ' ',
  );
  for (const theme of ['light', 'dark']) {
    await page.goto(origin + '/?check=theme-' + theme);
    await page.evaluate((value) => localStorage.setItem('forma-theme', value), theme);
    for (const route of routes) {
      await page.goto(origin + addressOf(route + '?check=' + theme));
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await audit(page, route + ' ' + theme);
    }
  }
  await page.evaluate(() => localStorage.removeItem('forma-theme'));
  // The showcase pages set their own colors, so every one of them, at any depth, is read in both themes.
  const pages = globSync('examples/{html,react}/**/index.html', {
    cwd: new URL('../', import.meta.url),
  })
    .map((file) => '/' + file.replaceAll('\\', '/').replace(/index\.html$/, ''))
    .sort();
  assert.ok(pages.length > 0, 'There are showcase pages to scan');
  for (const path of pages)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((value) => localStorage.setItem('forma-theme', value), theme);
      await page.goto(origin + path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Reading the page before its styles arrive makes them fade in. Colors halfway are not judged.
      await page.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter((move) => move instanceof CSSTransition)
            .map((move) => move.finished),
        ),
      );
      await audit(page, path + ' ' + theme);
    }
  await page.evaluate(() => localStorage.clear());
  await page.goto(origin);
  for (const [button, name] of [
    [/^Search library/, 'search'],
    ['Theme', 'theme editor'],
    ['Open navigation', 'mobile navigation'],
  ]) {
    if (name === 'mobile navigation') await page.setViewportSize({ width: 320, height: 740 });
    await page.getByRole('button', { name: button, exact: typeof button === 'string' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await settled(dialog);
    await audit(page, name);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  await page.close();
}
await withCatalog(checkPages, { plugins: [serveAxe] });
assert.deepEqual(violations, [], 'Axe accessibility violations');
console.log(
  'Passed ' +
    scans +
    ' accessibility scans across ' +
    entries.length +
    ' component and pattern pages in light and dark' +
    (includeSite ? ', guides, catalog navigation and showcase pages.' : '.'),
);
