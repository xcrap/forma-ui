/*
  The site and the showcase around the components: the head of every page, copying, and whether the
  texts of the docs are true.
*/
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { compile } from '@tailwindcss/node';
import { createServer } from 'vite';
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
  await expect(blocks.first()).toBeVisible();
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
  for (const line of [
    '<link rel="stylesheet" href="/forma.min.css">',
    '<script defer src="/forma.min.js"></script>',
  ])
    assert.ok(head.split('\n').includes(line), 'The head has ' + line);
  return head;
}

/** The page itself has the type and the ground of the theme, not those of the browser. */
async function wearsTheme(page, made) {
  const { font, size, ground, wanted } = await page.evaluate(() => {
    const { fontFamily, fontSize, backgroundColor } = getComputedStyle(document.body);
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = 'var(--fui-bg)';
    const wanted = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { font: fontFamily, size: fontSize, ground: backgroundColor, wanted };
  });
  assert.match(font, /DM Sans/, made);
  assert.equal(size, '14px', made);
  assert.equal(ground, wanted, made);
}

/** A page made from the code of the installation steps works, and wears the theme. */
async function checkInstallation(page, origin) {
  const built = await checkNativeSetup(page, 'fui build -i "./templates/**/*.html" -o ./public/');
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
  await wearsTheme(page, 'A page with the first lines');
  assert.deepEqual(errors, [], 'The code of the guides runs in a plain page');
  // The files of fui build have the same rules as the whole stylesheet, under another name.
  await page.setContent(
    built
      .replace('/forma.min.css', origin + '/forma/styles/index.css')
      .replace(/<script defer.*/, '') + body,
  );
  await wearsTheme(page, 'A page with the files of fui build');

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

/** What the guides say about looks and imports works in a page made with the first lines. */
async function checkLooksAndImports(page, origin) {
  const [paste] = await codeOf(page, 'index.html');
  const address = paste.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/formafui@[\d.]+/)[0];
  const here = (code) => code.replaceAll(address, origin);
  await expect(page.locator('#doc-files ~ p').filter({ hasText: '/forma/' }).first()).toContainText(
    address + '/forma/',
  );
  await page.evaluate(() => location.assign('/guides/theming/'));
  const [look] = await codeOf(page, 'Page head');
  assert.ok(look.includes(address + '/forma/styles/themes/'), 'The look comes from the same place');
  for (const language of ['Tailwind', 'React']) {
    await selectLanguage(page, language);
    const [sheet] = await codeOf(page, language === 'React' ? 'main.tsx' : 'site.css');
    const [, file] = sheet.match(/import '(formafui\/styles\/themes\/[\w-]+\.css)'/);
    await readFile(fileURLToPath(import.meta.resolve(file)));
  }
  // An example that imports something says where from. With that address it works in the page.
  await page.evaluate(() => location.assign('/guides/validation/'));
  await selectLanguage(page, 'HTML');
  const [answer] = await codeOf(page, 'answer.html');
  assert.match(answer, /address[^\n]*\n\s*import .* from '\/forma\//);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/made.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: here(
        `<!doctype html><html lang="en"><head>${paste}${look}</head><body data-look="mist">` +
          answer.replace("'/forma/", `'${address}/forma/`),
      ),
    }),
  );
  await page.goto(origin + '/made.html');
  const accent = (selector) =>
    page
      .locator(selector)
      .evaluate((node) => getComputedStyle(node).getPropertyValue('--fui-accent'));
  assert.notEqual(await accent('body'), await accent('html'), 'The look is there');
  await page.getByRole('button', { name: 'Reserve' }).click();
  await expect(page.getByText('Someone already writes as leonor.')).toBeVisible();
  assert.deepEqual(errors, [], 'The example runs');
  await page.context().close();
}

/** The reference says of each event that asks first whether a page can stop it. */
async function checkEvents() {
  const { entries, reference } = await catalogData();
  const rows = entries.flatMap(({ id, api = reference[id] }) => api);
  const types = await read('packages/core/src/events.d.ts');
  const [asks] = types.match(/Some ask first[^]*?\*\//);
  const silent = asks.match(/fui:[\w-]+/g).filter(
    (name) =>
      !rows.some(({ html, detail }) => {
        const text = html + ' ' + detail;
        return text.split(/[^\w:-]+/).includes(name) && /prevent/i.test(detail);
      }),
  );
  assert.deepEqual(silent, [], 'Events that a page can stop, and the reference does not say so');
}

/** An attribute that an example writes and the library reads is explained in the reference. */
async function checkAttributes() {
  const { entries, reference } = await catalogData();
  const told = entries
    .flatMap(({ id, api = reference[id] }) => api)
    .map(({ html, detail }) => html + ' ' + detail)
    .join('\n');
  const text = async (pattern) => (await Promise.all(files(pattern).map(read))).join('\n');
  const sources = files('packages/core/src/**/*.js').filter((file) => !/editor-engine/.test(file));
  const library =
    (await Promise.all(sources.map(read))).join('\n') +
    (await text('packages/core/admin/*.js')) +
    (await text('packages/core/styles/**/*.css'));
  const examples = await text('catalog/{snippets,variants/*}/*.html');
  const uses = (all, name) => new RegExp(name + '(?![\\w-])').test(all);
  const unexplained = [...new Set(examples.match(/(?<=\s)data-[\w-]+/g))].filter((name) => {
    const key = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
    return (uses(library, name) || uses(library, 'dataset\\.' + key)) && !uses(told, name);
  });
  assert.deepEqual(unexplained, [], 'Attributes of the examples that the reference leaves out');
}

/** What the reference calls the default looks like no value at all. */
async function checkDefaults(browser, origin) {
  const { propTypes } = await import('../catalog/prop-types.ts');
  const { entries, reference } = await catalogData();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(origin + '/forma/LICENSE');
  const wrong = [];
  let compared = 0;
  for (const { id, api = reference[id] } of entries) {
    const claims = api.flatMap(({ html, detail }) => {
      const names = html.match(/(?<![\w-])data-[\w-]+/g) ?? [];
      return [...detail.matchAll(/([\w-]+) \(default\)/g)].map(([, value]) => {
        // A row can name several attributes. The types say which of them takes the value.
        const takes = (name) => {
          const prop = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
          return propTypes[id]?.[prop]?.includes(`'${value}'`);
        };
        return [names.find(takes), value];
      });
    });
    if (!claims.some(([name]) => name)) continue;
    await page.setContent(
      `<!doctype html><html lang="en"><link rel="stylesheet" href="${origin}/forma/styles/index.css"><style>*, ::before, ::after { transition: none !important; animation: none !important }</style>${await read(`catalog/snippets/${id}.html`)}`,
    );
    const answers = await page.evaluate(
      ([id, claims]) => {
        // A badge with a dot starts without a frame, so the first one is made plain.
        const root = document.querySelector(`[data-fui="${id}"]`);
        root?.removeAttribute('data-dot');
        const look = () =>
          JSON.stringify(
            [root, ...root.querySelectorAll('*')].map((element) => {
              const style = getComputedStyle(element);
              return [...style]
                .filter((name) => !name.startsWith('--'))
                .map((name) => name + ':' + style.getPropertyValue(name));
            }),
          );
        return claims.map(([name, value]) => {
          if (!root || !name) return;
          const before = root.getAttribute(name);
          root.removeAttribute(name);
          const without = look();
          root.setAttribute(name, value);
          const same = without === look();
          if (before == null) root.removeAttribute(name);
          else root.setAttribute(name, before);
          return same;
        });
      },
      [id, claims],
    );
    for (const [index, same] of answers.entries()) {
      if (same != null) compared++;
      if (same === false) wrong.push([id, ...claims[index]].join(' '));
    }
  }
  // The sizes that a row gives in pixels are those on the page.
  for (const [id, part, words, sizes] of [
    ['avatar', '', /sm \((\d+)px\), md \((\d+)px, default\) or lg \((\d+)px\)/, ['sm', 'md', 'lg']],
    ['table', ' tbody tr', /(\d+)px high, (\d+) at sm and (\d+) at lg/, ['md', 'sm', 'lg']],
  ]) {
    const [, ...told] = reference[id].map(({ detail }) => detail.match(words)).find(Boolean);
    await page.setContent(
      `<!doctype html><html lang="en"><link rel="stylesheet" href="${origin}/forma/styles/index.css">${await read(`catalog/snippets/${id}.html`)}`,
    );
    const heights = await page.evaluate(
      ([id, part, sizes]) =>
        sizes.map((size) => {
          const root = document.querySelector(`[data-fui="${id}"]`);
          root.dataset.size = size;
          return Math.round(document.querySelector(`[data-fui="${id}"]${part}`).offsetHeight);
        }),
      [id, part, sizes],
    );
    assert.deepEqual(told.map(Number), heights, id + ': the heights in the reference');
  }
  assert.ok(compared > 60, 'the defaults were compared: ' + compared);
  assert.deepEqual(wrong, [], 'Defaults in the reference that are not the default');
  await page.close();
}

/** Names from a server are text. The tree example does not run code that is hidden in one. */
async function checkNamesAsText(browser, origin) {
  const { components } = await (await fetch(origin + '/forma-ui-catalog.json')).json();
  const { examples } = components.find(({ id }) => id === 'tree');
  const { html } = examples.find(({ id }) => id === 'load-on-open');
  const name = '<img src=x onerror="window.ran = true">.jpg';
  const page = await browser.newPage();
  await page.route('**/copied.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><html lang="en"><meta charset="utf-8">' +
        '<link rel="stylesheet" href="/forma/styles/index.css">' +
        `<script type="module">import { enhance } from '/forma/src/index.js'; enhance();</script>` +
        html.replace('photographs = [', `photographs = ['${name}', `),
    }),
  );
  await page.goto(origin + '/copied.html');
  assert.ok((await page.content()).includes('window.ran = true'), 'The name is in the list');
  await page.locator('[data-value="pico"] > [data-part="item"]').click();
  await expect(page.locator('[data-fui="tree"]')).toContainText(name);
  assert.equal(await page.evaluate(() => window.ran), undefined, 'A name is not run as code');
  await page.close();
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
  // Compiled as an app would, the classes for the body give the page the type of the theme.
  const [bodyClasses] = await codeOf(page, 'templates/layout.html');
  const { build } = await compile("@import 'tailwindcss';\n@import 'formafui/full.css';", {
    base: fileURLToPath(new URL('..', import.meta.url)),
    onDependency() {},
  });
  const made = await page.context().newPage();
  await made.setContent(
    `<style>${build(bodyClasses.match(/class="([^"]*)"/)[1].split(' '))}</style>${bodyClasses}</body>`,
  );
  await wearsTheme(made, 'A page with the classes of the Tailwind guide');
  await made.close();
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
          [
            'https://github.com/xcrap/forma-ui/releases',
            'https://tus.io/protocols/resumable-upload',
            'https://www.cesarcouto.com/',
          ].includes(link),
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

/** Every page says all it has to say without JavaScript, and once more as Markdown. */
async function checkPlainPages(browser, origin) {
  const { guides, recipes, reference, entries } = await catalogData({ agent: true });
  const { guideSections } = await import('../catalog/guide-sections.ts');
  const page = await browser.newPage({ javaScriptEnabled: false });
  const text = async (path) => {
    const answer = await page.request.get(origin + path);
    assert.equal(answer.status(), 200, path);
    return answer.text();
  };
  const texts = new Map([['/llms.txt', await text('/llms.txt')]]);
  /** Opens a page and reads its text version, which has the same headings. */
  const open = async (route) => {
    const answer = await page.goto(origin + addressOf(route));
    // A server sends about 14 KB before it waits for an answer, so the text costs no second trip.
    const size = gzipSync(await answer.body()).length;
    assert.ok(size < 14_000, `${route} has ${size} bytes`);
    const file = await page.evaluate(() =>
      document.querySelector('link[rel="alternate"][type="text/markdown"]')?.getAttribute('href'),
    );
    assert.equal(file, addressOf(route).slice(0, -1) + '.md', route + ' has a text version');
    texts.set(file, await text(file));
    const known = texts.get('/llms.txt').includes(`](.${file})`);
    assert.ok(known, 'llms.txt has ' + file);
    return texts.get(file);
  };
  const plain = page.locator('.without-script');
  const alone = ['tokens', 'themes', 'patterns', 'changelog'];
  for (const { id } of guides) {
    if (!guideIds.includes(id) && !alone.includes(id)) continue;
    const markdown = await open(id);
    for (const [section, name] of Object.entries(guideSections[id] ?? {})) {
      const place = plain.locator('#' + section);
      await expect(place, `/guides/${id}/#${section}`).toBeAttached();
      if (id !== 'installation') await expect(place.locator('h2')).toHaveText(name);
    }
    const titles = await plain.locator('h2, h3, h4').allTextContents();
    assert.ok(titles.length > 1 || id === 'tokens', id + ' has its parts');
    for (const title of titles) assert.ok(markdown.includes('# ' + title), `${id}.md: ${title}`);
    for (const code of await plain.locator('pre').allTextContents())
      assert.ok(
        // A step of a list stands further in.
        markdown.replace(/^ +/gm, '').includes(code.trim().replace(/^ +/gm, '')),
        `${id}.md: ${code.slice(0, 80)}`,
      );
    assert.ok(!/--_\w/.test(markdown), id + ' names no private variable');
  }
  // Both versions of every example of the guides are in the pages.
  const all = [...texts.values()].join('\n');
  for (const file of files('catalog/guides/*.{html,tsx}'))
    assert.ok(all.includes((await read(file)).trim().split('\n').at(-1)), file + ' is in a guide');
  for (const name of (await read('packages/core/styles/tokens.css')).match(
    /--fui-(?:space|type)-\w+/g,
  ))
    assert.ok(texts.get('/tokens.md').includes(name), 'The tokens have ' + name);
  for (const { id, name } of recipes) {
    const source = (await read(`catalog/patterns/${id}.tsx`)).trim();
    assert.ok(texts.get('/patterns.md').includes(source), 'The patterns have ' + id);
    assert.ok(texts.get('/llms.txt').includes(`[${name}](./patterns/${id}.md)`), id);
    texts.set(`/patterns/${id}.md`, await text(`/patterns/${id}.md`));
    assert.ok(texts.get(`/patterns/${id}.md`).includes(source), id + '.md');
  }
  for (const entry of entries) {
    await open(entry.id);
    const rows = entry.api ?? reference[entry.id];
    await expect(plain.locator('table tbody tr'), entry.id).toHaveCount(rows.length);
    // The rules for the text of the page do not reach the example.
    await expect(plain.locator('.without-script-example')).toHaveCount(0);
  }
  // On a phone the title of a step stands beside its number, not under it.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/guides/installation/');
  const covered = await plain.locator('.steps > li').evaluateAll((steps) =>
    steps.flatMap((step) => {
      const title = step.querySelector('h2, h3');
      const words = new Range();
      words.selectNodeContents(title);
      const number = parseFloat(getComputedStyle(step, '::before').inlineSize);
      const start = words.getBoundingClientRect().left - step.getBoundingClientRect().left;
      return start < number ? title.textContent : [];
    }),
  );
  assert.deepEqual(covered, [], 'Titles of steps under their number');
  // Whatever one text leads to is there.
  const asked = new Set();
  for (const [file, content] of texts)
    for (const [, link] of content
      .replace(/^( *)~~~[^]*?^\1~~~/gm, '')
      .matchAll(/\]\(([./][^)#]*)/g))
      asked.add(new URL(link, origin + file).pathname);
  assert.ok(asked.size > 400 || asked.size > entries.length, asked.size + ' links in the texts');
  for (const path of asked) await text(path);
  await page.close();
}

/** The development server has the same pages, also after somebody has asked for one as text. */
async function checkDevelopment() {
  const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
  try {
    await server.listen();
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    for (const [path, start] of [
      ['/guides/uploads.md', '# Uploads'],
      ['/guides/uploads/', '<!doctype html>'],
    ]) {
      const answer = await fetch(origin + path);
      assert.equal(answer.status, 200, path);
      assert.ok((await answer.text()).startsWith(start), path);
    }
  } finally {
    await server.close();
  }
}

/** No page keeps the number of an older version. */
async function checkVersions() {
  const { version } = JSON.parse(await read('package.json'));
  const short = version.split('.').slice(0, 2).join('.');
  const written =
    /(?:formafui@|Forma UI |Version |class="version"[^>]*>v|forma-ui-\w+-)(\d+(?:\.\d+)+)/g;
  let found = 0;
  for (const file of files('dist/**/*.{html,md,txt}').filter(
    (file) => !/dist.(?:forma|release)/.test(file),
  ))
    for (const [text, number] of (await read(file)).matchAll(written)) {
      // The changelog tells how an address changed with a version.
      if (/dist.changelog/.test(file) && text.startsWith('formafui@')) continue;
      found += 1;
      assert.ok(number === version || number === short, `${file}: ${text}`);
    }
  assert.ok(found > 500, found + ' numbers were found');
  for (const file of ['index.html', ...files('catalog/components/*.tsx')])
    assert.ok(
      !/>[^<{]*\bv(?:ersion )?\d+\.\d/i.test(await read(file)),
      file + ' has a number of its own',
    );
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
  await page.close();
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

const {
  attributeOf,
  attributeOwners,
  entries,
  everything,
  find,
  isPattern,
  reference,
  sections,
  styling,
} = await catalogData({ agent: true });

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
for (const text of [readme, installation, await read('packages/README.md')])
  assert.ok(text.replace(/\s+/g, ' ').includes(supported), 'The browsers are ' + supported);
// The address of the ready-made files names one version, as in the guides.
const { version } = JSON.parse(await read('package.json'));
for (const file of ['README.md', 'packages/README.md'])
  assert.deepEqual(
    new Set((await read(file)).match(/(?<=formafui@)[\d.]+(?=\/)/g)),
    new Set([version]),
    file + ' names another version',
  );
// A head to copy gives the page the type and the colors of the theme too.
for (const file of ['README.md', 'packages/README.md'])
  for (const [head] of (await read(file)).matchAll(/```html\n<link rel="stylesheet"[^]*?```/g))
    assert.match(
      head,
      /body \{\s+background: var\(--fui-bg\)/,
      file + ' leaves out the page itself',
    );
assert.ok(installation.includes(':dir(rtl)') && installation.includes('dir="rtl"'));

// Every event has a row. The ones left out are how our own React components talk to the scripts.
const rows = entries.flatMap((entry) => entry.api ?? reference[entry.id]);
const told = rows.flatMap(({ html, react, detail }) => [html, react, detail]).join('\n');
const sources = files('packages/core/src/**/*.js').filter((file) => !/editor-engine/.test(file));
const events = new Set(
  (await Promise.all(sources.map(read))).join('\n').match(/(?<=')fui:[\w-]+(?=')/g),
);
assert.ok(events.size > 40, 'the events were found');
for (const name of events)
  if (!['fui:refresh', 'fui:set-open', 'fui:put-away', 'fui:hydrated'].includes(name))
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
  // What somebody types first who does not know our names yet.
  modal: 'dialog',
  drawer: 'dialog',
  sheet: 'dialog',
  'bottom sheet': 'dialog',
  popup: 'popover',
  menu: 'dropdown',
  'user menu': 'profile',
  combobox: 'autocomplete',
  multiselect: 'pillbox',
  datepicker: 'date-picker',
  'date range': 'date-picker',
  loader: 'progress',
  spinner: 'progress',
  loading: 'skeleton',
  chip: 'badge',
  tag: 'tags-input',
  keywords: 'tags-input',
  login: 'patterns?section=sign-in',
  'sign in': 'patterns?section=sign-in',
  settings: 'patterns?section=settings-page',
  treeview: 'tree',
  snackbar: 'toast',
  search: 'command',
  grid: 'stack',
  container: 'card',
  colors: 'tokens',
  animation: 'tokens',
  css: 'control',
  'dark mode': 'theming?section=modes',
  install: 'installation',
  download: 'installation',
  zip: 'installation',
  bundle: 'installation',
  cdn: 'installation?section=html',
  docs: 'guides',
  ssr: 'server-html',
  'resumable upload': 'file-upload',
  webp: 'file-upload',
  tus: 'uploads?section=protocol',
  'text alignment': 'editor',
  'clickable stat': 'stat',
  'military time': 'time-picker',
  '24 hours': 'datetime-picker',
  lightbox: 'gallery',
  album: 'gallery',
  'title of a table': 'table',
  'fui:transform': 'file-upload',
  csrf: 'uploads?section=more',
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
for (const [name, ids] of Object.entries(attributeOwners)) {
  const found = answers(name);
  assert.ok(
    ids.every((id) => found.includes(id)),
    `The search for ${name} finds ${ids.join(' and ')}`,
  );
}
// A short word that nothing answers to is not taken for a slip of another one.
assert.deepEqual(answers('zone'), []);
// Two words that meet are not a third one: "css reset" has no "ssr" in it.
assert.ok(!answers('ssr').includes('installation?section=reset'));
// The part of a word still finds it, after everything that answers better.
for (const id of ['navbar', 'sidebar']) assert.ok(answers('bar').includes(id), id);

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
  await checkLooksAndImports(await open('guides/installation/#html'), origin);
  await checkEvents();
  await checkAttributes();
  await checkNamesAsText(browser, origin);
  await checkGuideWidths(await open('', { viewport: { width: 320, height: 700 } }), origin);
  await checkCopiedStyles(await open('components/carousel/', {}, [keepCopies]), origin);
  await checkSectionLinks(await open('components/button/'));
  await checkModes(await open('guides/theming/#modes', { colorScheme: 'light' }));
  await checkNarrow(await open('components/button/', { viewport: { width: 390, height: 740 } }));
  await checkSearchSays(await open(''));
  await checkMenu(browser, origin);
  await checkUnknownAddress(await open('components/nothing-here/'), origin);
  await checkFiles(browser, origin);
  await checkGuideList(browser, origin);
  await checkChangelog(browser, origin);
  await checkPlainPages(browser, origin);
  await checkVersions();
  await checkDevelopment();
  await checkDefaults(browser, origin);
  await checkOldAddresses(await open(''), origin);
  await checkMoving(browser, origin);
  await checkLargeType(origin);

  await checkShowcase(open);
  await checkTiles(open);
  await checkThemeTiles(open);
  await checkSamples(open);
  await checkHandedOn(open);
  await checkSearchLeaves(open);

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
