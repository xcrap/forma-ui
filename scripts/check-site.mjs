/* The site and the showcase around the components: the head of every page, and copying. */
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { withCatalog } from './catalog-browser.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const files = (pattern) => globSync(pattern, { cwd: root }).sort();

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

await withCatalog(async (browser, origin) => {
  const open = async (path, { now, ...options } = {}, prepare) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      ...options,
    });
    if (prepare) await context.addInitScript(...prepare);
    if (now) await context.clock.setFixedTime(now);
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(origin + '/' + path);
    return page;
  };

  // The browser draws the empty page and its own scrollbars in the mode the visitor chose.
  const pages = files('examples/html/**/*.html');
  assert.ok(pages.length > 20, 'the showcase has its pages');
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
  for (const allowed of [true, false]) {
    const page = await open('examples/html/admin/promotions/', {}, [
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
    const says = async (path, button, refused = 'The browser did not allow copying.') => {
      // A page of its own, because the last sentence stays for two seconds.
      await page.goto('about:blank');
      await page.goto(origin + '/#/' + path);
      await button.click();
      const said = allowed ? 'Copied to the clipboard.' : refused;
      await expect(
        page.getByRole('status').getByText(said, { exact: true }),
        path + ': ' + button,
      ).toHaveCount(1);
    };
    await says('', page.locator('.front-begin').getByRole('button').first());
    await says('button', page.getByRole('button', { name: 'Copy link' }).first());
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

  // Where a board does not fit, the lane that is cut off still shows where it begins.
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1180, 820],
  ]) {
    const page = await open('examples/html/norte/?show=board', { viewport: { width, height } });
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
    assert.ok(width < 640 || board.whole >= 3, width + ' px: ' + board.whole + ' lanes are whole');
    assert.ok(board.wide <= 0, width + ' px: the page is wider than the window');
    await page.context().close();
  }

  // The first screen of a phone ends between two payments, and the bar cuts none of them in half.
  // The payments are made for the day and the hour, so one, two or none can be of today.
  for (const [touch, now] of [
    [true, '2026-12-24T07:30:00'],
    [true, '2026-12-24T21:30:00'],
    [false, '2026-12-27T13:00:00'],
  ]) {
    const page = await open('examples/html/saldo/', { hasTouch: touch, isMobile: touch, now });
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [375, 667],
      [390, 844],
      [393, 659],
      [402, 874],
      [412, 915],
      [430, 932],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('#payments li').first()).toBeAttached();
      const cut = () =>
        page.evaluate(() => {
          const bar = document.querySelector('.dock').getBoundingClientRect().top;
          const parts = '#range, #payments-title, #payments li > * > *';
          return Array.from(document.querySelectorAll(parts))
            .filter((part) => {
              const { top, bottom } = part.getBoundingClientRect();
              return top < bar && bottom > bar;
            })
            .map((part) => part.textContent.trim().replace(/\s+/g, ' '));
        });
      const hand = (touch ? ' with a finger' : ' with a mouse') + ' at ' + now;
      await expect.poll(cut, width + ' × ' + height + hand + ': the bar cuts these').toEqual([]);
    }
    await page.context().close();
  }
});
console.log('Passed the checks of the site and the showcase.');
