import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launchChrome } from './engine.mjs';
import { expect } from './patience.mjs';
import { createServer } from 'vite';
import * as api from '../packages/core/src/theme.js';
import { selectLanguage } from './catalog-browser.mjs';
import { checkRestyles } from './cost-cases.mjs';
import { checkFit } from './fit-cases.mjs';
import { checkFinish } from './look-cases.mjs';
import { checkStyles } from './style-cases.mjs';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await launchChrome();
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const editor = page.getByRole('dialog', { name: 'Theme editor' });
  const trigger = page.getByRole('button', { name: 'Theme', exact: true });
  await page.goto(url + 'components/button/');
  await selectLanguage(page, 'HTML');
  const sample = page
    .frameLocator('[data-playground] iframe')
    .locator('[data-fui="button"]')
    .first();
  const photoDesk = await context.newPage();
  await photoDesk.goto(url + 'examples/html/');
  const deskButton = photoDesk.locator('[data-fui="button"]').first();
  for (const width of [741, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await expect(trigger).toBeInViewport();
    await trigger.click();
    await expect(editor.getByRole('button', { name: 'Copy CSS' })).toBeInViewport();
    assert.ok(await editor.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth));
    await editor.getByRole('button', { name: 'Close theme editor' }).click();
    await expect(trigger).toBeFocused();
    assert.ok(
      await page
        .locator('.header-actions')
        .evaluate((actions) => actions.getBoundingClientRect().right <= innerWidth),
      'Header overflow at ' + width + 'px',
    );
  }
  await trigger.click();
  await editor.getByRole('radio', { name: 'Ocean' }).check();
  await editor.getByRole('slider', { name: 'Corner radius' }).fill('12');
  await editor.getByRole('slider', { name: 'Spacing unit' }).fill('6');
  await editor.getByRole('slider', { name: 'Control height' }).fill('48');
  await expect(sample).toHaveCSS('border-radius', '12px');
  await expect(sample).toHaveCSS('min-height', '48px');
  await expect(deskButton).toHaveCSS('border-radius', '12px');
  await expect(sample).toHaveCSS('--fui-space-unit', '0.375rem');
  await editor.getByRole('button', { name: 'Copy CSS' }).click();
  await expect(page.getByRole('status').getByText('Copied', { exact: true })).toHaveCount(1);
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /--fui-control-height: 3rem;/,
  );
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(sample).toHaveCSS('--fui-accent', '#8acdf2');
  await expect(deskButton).toHaveCSS('--fui-accent', '#8acdf2');
  await page.reload();
  await trigger.click();
  await expect(editor.getByRole('radio', { name: 'Ocean' })).toBeChecked();
  await expect(editor.getByRole('slider', { name: 'Corner radius' })).toHaveValue('12');
  await editor.getByRole('button', { name: 'Reset defaults' }).click();
  await expect(sample).toHaveCSS('border-radius', '10px');
  await expect(deskButton).toHaveCSS('--fui-accent', '#ececf1');
  assert.equal(await page.evaluate(() => localStorage.getItem('forma-theme-settings-v1')), null);
  await checkSettings();
  await checkLooks(await context.newPage(), url);
  await checkSavedLook(await context.newPage(), url);
  await checkPolicy(await context.newPage(), url);
  await checkAppearance(browser, url);
  await checkStyles(browser, url);
  await checkFinish(browser, url);
  await checkRestyles(browser, url);
  await checkFit(browser, url);
  console.log(
    'Theme controls, CSS export, dark mode, persistence, reset, iframe/demo sync and mobile geometry passed.',
  );
} finally {
  await browser?.close();
  await server.close();
}

/* Looks, densities and the theme API */

/** Every look except the default one. */
function otherLooks() {
  return Object.keys(api.looks).filter((look) => look !== api.defaultTheme.look);
}

/** Every token that tokens.css gives a value. */
async function tokenNames() {
  const css = await readFile(
    new URL('../packages/core/styles/tokens.css', import.meta.url),
    'utf8',
  );
  const names = Array.from(css.matchAll(/(--fui-[\w-]+):/g), ([, name]) => name);
  return [...new Set(names)].filter((name) => !name.startsWith('--fui-look'));
}

/** What runs without a page: settings from anywhere, links, and accents of any color. */
async function checkSettings() {
  const { looks, accents, defaultTheme, dimensions } = api;
  assert.deepEqual(api.normalizeTheme(null), defaultTheme);
  const [other] = otherLooks();
  assert.deepEqual(Object.keys(api.normalizeTheme({ look: other })), Object.keys(defaultTheme));
  // Settings that were saved before there were looks.
  const saved = { accent: 'ocean', radius: 12, spacing: 6, height: 40 };
  assert.deepEqual(api.normalizeTheme(saved), { ...defaultTheme, ...saved });
  // A look that is gone falls back to the default one, and the choices made in it stay.
  assert.deepEqual(api.normalizeTheme({ look: 'gone' }), defaultTheme);
  const orphan = { look: 'gone', accent: 'ocean', density: 'compact' };
  assert.deepEqual(api.normalizeTheme(orphan), {
    ...defaultTheme,
    ...orphan,
    look: defaultTheme.look,
  });
  const css = api.themeCss(saved);
  for (const line of [
    '--fui-radius: 0.75rem;',
    '--fui-space-unit: 0.375rem;',
    '#17618c',
    '#8acdf2',
  ])
    assert.ok(css.includes(line), 'theme CSS has ' + line);

  for (const [look, values] of Object.entries(looks)) {
    const own = api.normalizeTheme({ look });
    for (const key of Object.keys(dimensions))
      assert.equal(own[key], values[key], look + ' ' + key);
    assert.equal(api.encodeTheme(own), look);
    const changed = { ...own, accent: '#1a2b3c', density: 'compact', radius: 7, spacing: 4.5 };
    assert.deepEqual(api.decodeTheme(api.encodeTheme(changed)), changed);
  }
  const junk = ['', 'x', '__proto__', 'constructor', other + '-<b>', other + '-r1e9', {}, null];
  for (const text of junk)
    assert.equal(api.decodeTheme(text), null, 'not a theme: ' + String(text));
  assert.equal(api.decodeTheme(other + '-' + 'r1-'.repeat(99)), null);
  assert.equal(api.decodeTheme(other + '-r999').radius, looks[other].radius);

  // 216 colors over the whole cube, and the presets, in every look.
  const steps = ['00', '33', '66', '99', 'cc', 'ff'];
  const cube = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => '#' + r + g + b)));
  for (const look of Object.keys(looks))
    for (const accent of [...cube, ...Object.keys(accents), 'look'])
      for (const row of api.contrastReport({ look, accent }))
        assert.ok(row.passes, `${look}, ${accent}, ${row.side}: ${row.label} is ${row.ratio}:1`);
}

/** Contrast, sizes and isolation of the look files, measured in the page. */
async function checkLooks(page, url) {
  const names = await tokenNames();
  const looks = Object.keys(api.looks);
  await page.goto(url + 'examples/html/');
  const links = looks.map(
    (look) => `<link rel="stylesheet" href="/forma/styles/themes/${look}.css">`,
  );
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/forma/styles/index.css">` +
      links.join('') +
      `</head><body></body></html>`,
    { waitUntil: 'load' },
  );
  // These run in the page: how it resolves a token, and the contrast of what it paints.
  await page.addScriptTag({
    content: `
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const paint = (...layers) => {
        pen.clearRect(0, 0, 1, 1);
        for (const color of layers) { pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); }
        return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => c / 255);
      };
      const light = (rgb) => {
        const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => {
        const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
        return (high + 0.05) / (low + 0.05);
      };
      const section = (attributes, inside = '') => {
        const host = document.createElement('section');
        for (const [name, value] of Object.entries(attributes)) if (value) host.setAttribute(name, value);
        host.innerHTML = inside;
        return host;
      };
      const read = (element, names) => {
        const style = getComputedStyle(element);
        return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
      };
      const height = (element) => Math.round(element.getBoundingClientRect().height * 10) / 10;
      const button = '<button data-fui="button">Save</button>';`,
  });

  const measured = await page.evaluate((looks) => {
    const failures = [];
    let count = 0;
    const papers = ['bg', 'surface', 'field', 'overlay', 'inset'];
    const tones = ['success', 'warning', 'danger', 'info'];
    const text = [
      ...['text', 'muted', 'faint', 'accent'].flatMap((ink) =>
        [...papers, 'subtle'].map((paper) => [ink, paper]),
      ),
      ...tones.flatMap((tone) => papers.map((paper) => [tone, paper])),
      ...tones.map((tone) => [tone, tone + '-soft']),
      ...tones.map((tone) => ['text', tone + '-soft']),
      ...tones.map((tone) => ['on-' + tone + '-solid', tone + '-solid']),
      ...['text', 'muted', 'accent'].map((ink) => [ink, 'accent-soft']),
      ...['raised', 'autofill', 'track-bg'].map((paper) => ['text', paper]),
      ['muted', 'track-bg'],
      ['on-accent', 'accent'],
      ['on-accent', 'accent-hover'],
      ['on-danger-solid', 'danger-solid-hover'],
      ['text', 'surface', 'selection'],
      ['muted', 'surface', 'selection'],
      ['muted', 'overlay', 'selection'],
      ['text', 'surface', 'hover'],
      ['muted', 'surface', 'hover'],
      ['text', 'surface', 'pressed'],
    ];
    const marks = [
      ...['control-strong', 'control-off', 'focus'].flatMap((mark) =>
        papers.map((paper) => [mark, paper]),
      ),
      ...papers.map((paper) => ['accent', paper]),
      ...['bg', 'surface', 'overlay'].map((paper) => ['danger-solid', paper]),
      ['focus', 'subtle'],
      ...[1, 2, 3, 4].flatMap((n) =>
        ['bg', 'surface', 'overlay'].map((paper) => ['chart-series-' + n, paper]),
      ),
    ];
    for (const look of looks)
      for (const theme of ['light', 'dark'])
        for (const density of ['compact', 'default', 'comfortable']) {
          const host = section(
            { 'data-look': look, 'data-theme': theme, 'data-density': density },
            button,
          );
          document.body.append(host);
          const child = host.appendChild(document.createElement('i'));
          const color = (name) => {
            child.style.color = 'var(--fui-' + name + ')';
            return getComputedStyle(child).color;
          };
          const where = [look, theme, density].join(' ');
          const check = (pairs, needs) => {
            for (const [ink, paper, film] of pairs) {
              const under = film ? [color(paper), color(film)] : [color(paper)];
              const value = ratio(paint(...under, color(ink)), paint(...under));
              count++;
              if (value < needs)
                failures.push(
                  `${where}: ${ink} on ${film ?? paper} ${value.toFixed(2)}, needs ${needs}`,
                );
            }
          };
          check(text, 4.5);
          check(marks, 3);
          // What is chosen is seen beside what is not, on a page and on a card.
          check(
            [
              ['accent-soft', 'bg'],
              ['accent-soft', 'surface'],
            ],
            1.08,
          );
          for (const size of ['xs', 'sm', 'md', 'lg']) {
            child.style.cssText = `display: block; block-size: var(--fui-control-${size})`;
            if (height(child) < 24)
              failures.push(`${where}: control-${size} is ${height(child)}px`);
          }
          host.remove();
        }
    return { count, failures };
  }, looks);
  assert.deepEqual(measured.failures, [], 'contrast in every look, mode and density');

  // theme.js knows the accent, the hardest paper and the measures of each look without its file.
  const own = await page.evaluate((looks) => {
    const names = ['accent', 'on-accent', 'accent-soft', 'focus'];
    return Object.fromEntries(
      looks.map((look) => {
        const [day, night] = ['light', 'dark'].map((theme) => {
          const host = document.body.appendChild(
            section({ 'data-look': look, 'data-theme': theme }),
          );
          const hex = (name) => {
            host.style.color = 'var(--fui-' + name + ')';
            const parts = paint(getComputedStyle(host).color).map((c) => Math.round(c * 255));
            return '#' + parts.map((c) => c.toString(16).padStart(2, '0')).join('');
          };
          const px = (token, property = 'width') => {
            host.style[property] = 'var(--fui-' + token + ')';
            return parseFloat(getComputedStyle(host)[property]);
          };
          const papers = ['bg', 'surface', 'field', 'overlay', 'inset', 'subtle'].map(hex);
          const values = {
            colors: names.map(hex),
            paper: papers.sort(
              (a, b) => ratio(paint(a), paint(hex('text'))) - ratio(paint(b), paint(hex('text'))),
            )[0],
            radius: px('radius'),
            spacing: px('space-unit'),
            height: px('control-height'),
            line: px('line-width'),
            type: Math.round(px('type-base', 'fontSize') * 100) / 100,
            motion: Math.round(px('motion-duration', 'transitionDuration') * 1000),
          };
          host.remove();
          return values;
        });
        const { colors, paper, ...sizes } = day;
        return [look, { ...sizes, light: colors, dark: night.colors, paper: [paper, night.paper] }];
      }),
    );
  }, looks);
  for (const [look, { label, detail, ...values }] of Object.entries(api.looks))
    assert.deepEqual(own[look], values, label + ' in theme.js and in its file');

  // A look inside another is the same as on its own, whatever the mode and density around it.
  const leaks = await page.evaluate(
    ({ looks, names }) => {
      const found = [];
      const inside = `<p></p>${button}`;
      for (const theme of ['light', 'dark'])
        for (const look of looks) {
          const alone = section({ 'data-look': look, 'data-theme': theme }, inside);
          document.body.append(alone);
          const expected = [alone, ...alone.children].map((element) => read(element, names));
          for (const outer of looks)
            for (const around of ['light', 'dark']) {
              const host = section({ 'data-look': outer, 'data-theme': around }, '<div></div>');
              // The mode on the look itself, on a parent of it, and on a child.
              const same = section({ 'data-look': look, 'data-theme': theme }, inside);
              const parent = section({ 'data-theme': theme });
              const under = parent.appendChild(section({ 'data-look': look }, inside));
              const child = section(
                { 'data-look': look },
                `<div data-theme="${theme}">${inside}</div>`,
              );
              host.firstChild.append(same, parent, child);
              document.body.append(host);
              for (const [way, nested] of [
                ['itself', same],
                ['parent', under],
                ['child', child.firstChild],
              ])
                [nested, ...nested.children].forEach((element, i) => {
                  const actual = read(element, names);
                  for (const name of names)
                    if (actual[name] !== expected[i][name])
                      found.push(`${look} ${theme} in ${outer} ${around}, mode on ${way}: ${name}`);
                });
              host.remove();
            }
          alone.remove();
        }
      return found.slice(0, 20);
    },
    { looks, names },
  );
  assert.deepEqual(leaks, [], 'a look inside another look');

  // Popovers and dialogs in the top layer keep the look, the mode and the density they stand in.
  const layers = await page.evaluate((looks) => {
    const wrong = [];
    for (const look of looks) {
      const host = section(
        { 'data-look': look, 'data-theme': 'dark', 'data-density': 'compact' },
        `<div data-fui="dropdown"><button data-fui="button" popovertarget="menu">Move</button>
          <div id="menu" popover data-part="panel"><button>Drafts</button></div></div>
        <dialog data-fui="dialog" aria-label="Check">${button}</dialog>`,
      );
      document.body.append(host);
      const names = [
        '--fui-look',
        '--fui-overlay',
        '--fui-font',
        '--fui-radius',
        '--fui-control-md',
      ];
      const expected = JSON.stringify(read(host, names));
      const menu = host.querySelector('[popover]');
      const dialog = host.querySelector('dialog');
      menu.showPopover();
      if (JSON.stringify(read(menu, names)) !== expected) wrong.push(look + ' menu');
      dialog.showModal();
      if (JSON.stringify(read(dialog, names)) !== expected) wrong.push(look + ' dialog');
      dialog.close();
      host.remove();
    }
    return wrong;
  }, looks);
  assert.deepEqual(layers, [], 'the look of a menu and a dialog');

  // Heights and spacing that people set on one section still reach the controls inside.
  const [other] = otherLooks();
  const sizes = await page.evaluate((other) => {
    const field =
      '<div data-fui="field"><label for="n">Name</label><input data-fui="input" id="n"></div>';
    const measure = (attributes, style = '') => {
      const host = section(
        attributes,
        `<div class="plain" style="${style}">${button}${field}</div>`,
      );
      document.body.append(host);
      const result = [height(host.querySelector('button')), height(host.querySelector('input'))];
      host.remove();
      return result;
    };
    const own = '--fui-control-height: 3.5rem; --fui-space-unit: 0.25rem';
    return {
      page: measure({}),
      compact: measure({ 'data-density': 'compact' }),
      comfortable: measure({ 'data-density': 'comfortable' }),
      own: measure({}, own),
      ownCompact: measure({ 'data-density': 'compact' }, own),
      ownInLook: measure({ 'data-look': other }, own),
      look: measure({ 'data-look': other }),
    };
  }, other);
  const both = (value) => [value, value];
  const { height: normal, spacing } = api.defaultTheme;
  assert.deepEqual(sizes, {
    page: both(normal),
    compact: both(normal - 8),
    comfortable: both(normal),
    own: [56, 56],
    ownCompact: [48, 48],
    ownInLook: [56, 56],
    look: both(api.looks[other].height),
  });
  const steps = await page.evaluate((other) => {
    const at = (attributes, inner = {}) => {
      const host = section(attributes);
      const child = host.appendChild(
        section(inner, '<i style="display: block; inline-size: var(--fui-space-4)"></i>'),
      );
      document.body.append(host);
      const width = child.firstChild.getBoundingClientRect().width;
      host.remove();
      return width;
    };
    return [
      at({ 'data-density': 'compact' }),
      at({ 'data-density': 'compact' }, { 'data-density': 'comfortable' }),
      at({ 'data-density': 'compact' }, { 'data-density': 'default' }),
      at({ 'data-density': 'compact' }, { 'data-look': other }),
    ];
  }, other);
  assert.deepEqual(
    steps,
    [spacing * 3, spacing * 5, spacing * 4, api.looks[other].spacing * 3],
    'four units of spacing in nested densities',
  );

  // The inside of a card is 16, 24 or 32, and no step falls between two pixels.
  const ladder = await page.evaluate(() => {
    const names = ['half', '1', '1-5', '2', '3', '4', '5', '6', '7', '8'];
    return ['compact', '', 'comfortable'].map((density) => {
      const host = document.body.appendChild(section({ 'data-density': density }));
      const steps = names.map((name) => {
        host.style.width = `var(--fui-space-${name})`;
        return parseFloat(getComputedStyle(host).width);
      });
      host.remove();
      return steps;
    });
  });
  assert.deepEqual(ladder, [
    [2, 3, 4, 6, 10, 12, 14, 16, 20, 24],
    [2, 4, 6, 8, 12, 16, 20, 24, 28, 32],
    [2, 4, 8, 10, 14, 20, 24, 32, 36, 40],
  ]);

  // `invert` is the other mode of whatever is around it.
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    const flipped = await page.evaluate(() => {
      const at = (...modes) => {
        const hosts = modes.map((mode) => section({ 'data-theme': mode }));
        hosts.reduce((outer, inner) => (outer.append(inner), inner));
        document.body.append(hosts[0]);
        const style = getComputedStyle(hosts.at(-1));
        const result = [style.getPropertyValue('--fui-bg').trim(), style.colorScheme];
        hosts[0].remove();
        return result.join(' ');
      };
      return [at('light', 'invert') === at('dark'), at('dark', 'invert') === at('light')].concat(
        at('invert', 'light') === at('light'),
        at('system', 'invert') !==
          at(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
      );
    });
    assert.deepEqual(flipped, [true, true, true, true], 'inverted sections, ' + colorScheme);
  }

  // What a visitor asks for wins over every look.
  await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
  const calm = await page.evaluate((looks) => {
    const wrong = [];
    for (const look of looks)
      for (const theme of ['light', 'dark']) {
        const host = section({ 'data-look': look, 'data-theme': theme }, button);
        document.body.append(host);
        const child = host.firstChild;
        const style = read(child, [
          '--fui-motion-duration',
          '--fui-press-scale',
          '--fui-press-shift',
        ]);
        if (Object.values(style).join() !== '0s,1,0px')
          wrong.push(`${look}: ${Object.values(style)}`);
        const color = (name) => {
          host.style.color = 'var(--fui-' + name + ')';
          return paint(getComputedStyle(host).color);
        };
        if (ratio(color('control-border'), color('surface')) < 3)
          wrong.push(`${look} ${theme} outline`);
        host.remove();
      }
    return wrong;
  }, looks);
  assert.deepEqual(calm, [], 'reduced motion and more contrast');
  await page.close();
  console.log(measured.count + ' pairs of colors measured in ' + looks.length + ' looks.');
}

/** A saved look: its file arrives by itself, survives a reload, and leaves nothing behind. */
async function checkSavedLook(page, url) {
  await page.goto(url + 'examples/html/');
  const save = (theme) =>
    page.evaluate(async (theme) => (await import('/forma/src/theme.js')).saveTheme(theme), theme);
  const root = page.locator('html');
  const [first, second = first, last = second] = otherLooks();
  await save({ look: first, density: 'compact', accent: '#ffdd00' });
  await expect(root).toHaveAttribute('data-look', first);
  await expect(root).toHaveAttribute('data-density', 'compact');
  await expect(root).toHaveCSS('--fui-look', first);
  await page.reload();
  await expect(root).toHaveAttribute('data-look', first);
  await expect(root).toHaveCSS('--fui-look', first);
  // Two choices in a row: the last one stays, and a file is asked for once.
  await page.evaluate(
    async (looks) => {
      const { saveTheme } = await import('/forma/src/theme.js');
      for (const look of looks) saveTheme({ look });
    },
    [first, second, first, last],
  );
  await expect(root).toHaveAttribute('data-look', last);
  await page.waitForTimeout(200);
  await expect(root).toHaveAttribute('data-look', last);
  assert.equal(await page.locator(`link[data-forma-look="${first}"]`).count(), 1);
  // The Back button brings back a page that slept through the change.
  await page.evaluate(async (look) => {
    const { watchTheme } = await import('/forma/src/theme.js');
    const stop = watchTheme(({ look }) => (window.woken = look));
    localStorage.setItem('forma-theme-settings-v1', JSON.stringify({ look }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    stop();
  }, first);
  assert.equal(await page.evaluate(() => window.woken), first);
  // A file that did not arrive is asked for again with the next choice.
  await save({});
  await page.reload();
  const file = `**/themes/${last}*.css*`;
  await page.route(file, (route) => route.abort());
  await save({ look: last });
  await expect(page.locator(`link[data-forma-look="${last}"]`)).toHaveCount(0);
  await page.unroute(file);
  await save({ look: last });
  await expect(root).toHaveCSS('--fui-look', last);
  await save({});
  await expect(root).not.toHaveAttribute('data-look');
  await expect(root).not.toHaveAttribute('data-density');
  assert.equal(await page.evaluate(() => localStorage.getItem('forma-theme-settings-v1')), null);
  await page.close();
}

/** A saved theme under a strict Content-Security-Policy, and one that a script in the head wrote. */
async function checkPolicy(page, url) {
  const refused = [];
  page.on('console', (message) => {
    if (message.type() === 'error') refused.push(message.text());
  });
  const plain = (head) =>
    `<!doctype html><html lang="en" data-density="compact"><link rel="icon" href="data:,">
      <link rel="stylesheet" href="/packages/core/styles/base.css?direct">${head}
      <button data-fui="button">Save</button></html>`;
  const early =
    `<style data-forma-theme-settings='{"radius":3,"line":3}'>` +
    ':root{--fui-radius:3px;--fui-line-width:3px}</style>';
  const policy = { 'content-security-policy': "default-src 'self'; img-src data:" };
  await page.route('**/plain-*', (route) => {
    const strict = route.request().url().endsWith('strict');
    route.fulfill({
      headers: { 'content-type': 'text/html', ...(strict && policy) },
      body: plain(strict ? '' : early),
    });
  });
  const button = page.locator('button');
  const save = (theme) =>
    page.evaluate(async (theme) => {
      const { readTheme, saveTheme, syncTheme } = await import('/packages/core/src/theme.js');
      window.stop ??= syncTheme();
      if (theme) saveTheme(theme);
      return readTheme().radius;
    }, theme);
  for (const [name, radius] of [
    ['strict', 10],
    ['early', 3],
  ]) {
    await page.goto(url + 'plain-' + name);
    assert.equal(await save(), radius, name + ': the settings the page starts with');
    await expect(button).toHaveCSS('border-radius', radius + 'px');
    await save({ radius: 0, accent: 'forest' });
    await expect(button).toHaveCSS('border-radius', '0px');
    await expect(button).toHaveCSS('--fui-accent', '#17674d');
    await expect(button, 'nothing stays of the early style').toHaveCSS('--fui-line-width', '1px');
    await save({});
    await expect(button).toHaveCSS('border-radius', '10px');
  }
  assert.deepEqual(refused, [], 'refused by the policy');
  await page.close();
}

/** Light, dark and system: the script in the head, the saved choice and what follows it. */
async function checkAppearance(browser, url) {
  const guide = new URL('../catalog/components/GuidesTheming.tsx', import.meta.url);
  const [head] = (await readFile(guide, 'utf8')).match(
    /<script>\n {6}\/\/ Shows the saved mode[^]*?<\/script>/,
  );
  const context = await browser.newContext({ colorScheme: 'dark' });
  const open = async (attributes, script = head) => {
    const page = await context.newPage();
    await page.route('**/mode', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          `<!doctype html><html lang="en" ${attributes}><meta name="color-scheme" content="light dark">` +
          `<link rel="icon" href="data:,">${script}<title>Mode</title></html>`,
      }),
    );
    await page.goto(url + 'mode');
    return page;
  };
  /** What the head script made of the page, before anything else has run. */
  const painted = (page) =>
    page.evaluate(() => {
      const { theme, themeStart } = document.documentElement.dataset;
      return [theme, themeStart, document.querySelector('meta').content].join(' ');
    });
  const start = (page) =>
    page.evaluate(async () => {
      window.theme = await import('/packages/core/src/theme.js');
      window.stop = window.theme.syncTheme();
      window.heard = [];
      window.theme.watchDark((dark) => window.heard.push(dark));
    });
  const now = (page) =>
    page.evaluate(() => {
      const { isDark, readAppearance } = window.theme;
      return [document.documentElement.dataset.theme, readAppearance(), isDark()].join(' ');
    });
  const save = (page, value) => page.evaluate((mode) => window.theme.saveAppearance(mode), value);
  // A choice that somebody makes here fades in, and the page has it from the next frame on.
  const turns = (page, value) => expect.poll(() => now(page)).toBe(value);

  // Nothing is saved: a page starts as it is written, and follows the device if that says so.
  const page = await open('data-theme="system"');
  assert.equal(await painted(page), 'system system light dark');
  await start(page);
  assert.equal(await now(page), 'system system true');
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await now(page), 'system system false');
  const plain = await open('');
  assert.equal(await painted(plain), ' light light dark');
  await start(plain);
  assert.equal(await now(plain), 'light light false');

  // A choice shows here and in the other tab, and before the first paint of the next page.
  await save(page, 'dark');
  await turns(page, 'dark dark true');
  await expect(plain.locator('html')).toHaveAttribute('data-theme', 'dark');
  assert.deepEqual(await plain.evaluate(() => window.heard), [true]);
  assert.deepEqual(await page.evaluate(() => window.heard), [false, true]);
  await page.reload();
  assert.equal(await painted(page), 'dark system dark');
  await start(page);
  // React starts an effect twice in development, and the second one follows as well.
  await page.evaluate(() => {
    window.stop();
    window.stop = window.theme.syncTheme();
  });
  await save(page, 'light');
  await turns(page, 'light light false');
  // Of two choices in a row the last one counts, also while the first still waits to fade in.
  await page.evaluate(() => {
    window.theme.saveAppearance('dark');
    window.theme.saveAppearance('light');
  });
  await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
  assert.equal(await now(page), 'light light false');
  // The Back button brings back a page that slept through the change.
  await page.evaluate(() => {
    localStorage.setItem('forma-theme', 'dark');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  assert.equal(await now(page), 'dark dark true');
  await plain.evaluate(() => localStorage.clear());
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');

  // Without the script in the head the mode of the page is its own.
  const own = await open('data-theme="dark"', '');
  await start(own);
  await save(own, 'light');
  await turns(own, 'dark light true');

  // The choice holds for the open page when it cannot be saved.
  await context.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  const blocked = await open('data-theme="system"');
  assert.equal(await painted(blocked), 'system system light dark');
  await start(blocked);
  await save(blocked, 'light');
  await turns(blocked, 'light light false');
  await context.close();
}
