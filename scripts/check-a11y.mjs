import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import {
  catalogEntries,
  previewRoot,
  selectLanguage,
  visitEntries,
  withCatalog,
} from './catalog-browser.mjs';

const source = await readFile(new URL(import.meta.resolve('axe-core/axe.min.js')), 'utf8');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const violations = [];
let scans = 0;

async function audit(target, name, selector = null) {
  if (!(await target.evaluate(() => Boolean(window.axe)))) {
    await target.addScriptTag({ content: source });
  }
  const found = await target.evaluate(
    async ({ selector, tags }) => {
      // Native previews are scanned in their own documents once their contents have mounted.
      const context = selector ? document.querySelector(selector) : document;
      const result = await window.axe.run(context, {
        iframes: false,
        resultTypes: ['violations'],
        runOnly: { type: 'tag', values: tags },
      });
      return result.violations.flatMap((rule) =>
        rule.nodes.map((node) => ({
          rule: rule.id,
          target: node.target,
          reason: node.failureSummary,
        })),
      );
    },
    { selector, tags },
  );
  violations.push(...found.map((issue) => ({ page: name, ...issue })));
  scans++;
}

async function nativeFrame(section) {
  const iframe = await section.locator('iframe').elementHandle();
  return iframe.contentFrame();
}

const overlays = {
  'alert-dialog': ['[data-dialog-open]', 'dialog[open]'],
  dialog: ['[data-dialog-open]', 'dialog[open]'],
  command: ['[data-command-open]', 'dialog[open]'],
  context: ['[data-context-trigger]', ':popover-open'],
  dropdown: ['[popovertarget]', ':popover-open'],
  'hover-card': ['[data-ui="hover-card"] > a', ':popover-open', 'hover'],
  popover: ['[popovertarget]', ':popover-open'],
};

async function checkOverlay(page, section, mode, id) {
  if (!Object.hasOwn(overlays, id)) return;
  const [selector, opened, action = 'click'] = overlays[id];
  const root = previewRoot(section, mode);
  const opener = root.locator(selector).first();
  await opener[action]();
  // Hovering does not give the preview frame the keyboard, which Escape needs below.
  if (action === 'hover') await opener.focus();
  await expect(root.locator(opened)).toBeVisible();
  // Text is only readable at its real contrast once the surface has faded in.
  await root.locator(opened).evaluate((element) =>
    Promise.all(
      element
        .getAnimations()
        // One that follows the scroll position never ends.
        .filter(({ timeline }) => timeline === element.ownerDocument.timeline)
        .map(({ finished }) => finished),
    ),
  );
  const target = mode === 'HTML' ? await nativeFrame(section) : page;
  await audit(target, id + '/' + mode + '/open', mode === 'HTML' ? '[data-preview-content]' : null);
  await page.keyboard.press('Escape');
  await expect(root.locator(opened)).toHaveCount(0);
}

const entries = await catalogEntries();
await withCatalog(async (browser, origin) => {
  await visitEntries(browser, origin, entries, async (page, { id, variants }) => {
    const sections = page.locator('[data-playground], [data-doc-example]');
    await expect(sections).toHaveCount(variants.length + 2);
    for (const mode of ['HTML', 'React']) {
      await selectLanguage(page, mode);
      for (const section of await sections.all()) {
        await section.scrollIntoViewIfNeeded();
        await expect(previewRoot(section, mode).locator('[data-ui]').first()).toBeAttached();
        if (mode === 'HTML') {
          const name = (await section.getAttribute('data-doc-example')) || 'playground';
          await audit(await nativeFrame(section), id + '/HTML/' + name, '[data-preview-content]');
        }
      }
      // Anywhere else, the sticky header covers part of whatever is passing under it.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await audit(page, id + '/' + mode);
      await checkOverlay(page, page.locator('[data-doc-example="overview"]'), mode, id);
    }
  });

  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const route of ['overview', 'patterns', 'installation', 'tokens', 'showcase']) {
    await page.goto(origin + '/?check=' + route + '#/' + route);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, route);
  }
  // The showcase pages set their own colors, so each one is read in both of its themes.
  const worlds = await readdir(new URL('../examples/html/worlds/', import.meta.url));
  for (const path of [
    '/examples/html/',
    ...worlds.map((id) => '/examples/html/worlds/' + id + '/'),
  ])
    for (const theme of ['light', 'dark']) {
      await page.evaluate((value) => localStorage.setItem('forma-theme', value), theme);
      await page.goto(origin + path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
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
    await audit(page, name);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  await page.close();
});
assert.deepEqual(violations, [], 'Axe accessibility violations');
console.log(
  'Passed ' +
    scans +
    ' accessibility scans across ' +
    entries.length +
    ' component and pattern pages, guides, catalog navigation and showcase pages.',
);
