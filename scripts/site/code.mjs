/* The code to copy: what the guides and examples give works as it stands on a page of its own. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile } from '@tailwindcss/node';
import { expect, patience, quietOf } from '../patience.mjs';
import { fitsViewport, selectLanguage, showExample } from '../catalog-browser.mjs';
import { catalogData } from '../catalog-data.mjs';
import { keepCopies, read } from './files.mjs';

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
async function wearsTheme(page, made, family = 'system-ui, sans-serif') {
  const { font, size, ground, wanted } = await page.evaluate(() => {
    const { fontFamily, fontSize, backgroundColor } = getComputedStyle(document.body);
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = 'var(--fui-bg)';
    const wanted = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { font: fontFamily, size: fontSize, ground: backgroundColor, wanted };
  });
  assert.equal(font, family, made);
  assert.equal(await page.evaluate(() => document.fonts.size), 0, made);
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

/** What the reference calls the default looks like no value at all. */
async function checkDefaults(browser, origin) {
  const { propTypes } = await import('../../catalog/prop-types.ts');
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
    base: fileURLToPath(new URL('../..', import.meta.url)),
    onDependency() {},
  });
  const made = await page.context().newPage();
  await made.setContent(
    `<style>${build(bodyClasses.match(/class="([^"]*)"/)[1].split(' '))}</style>${bodyClasses}</body>`,
  );
  const inherited = await made
    .locator('html')
    .evaluate((node) => getComputedStyle(node).fontFamily);
  await wearsTheme(made, 'A page with the classes of the Tailwind guide', inherited);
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

const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const code = {
  'copied-scripts': ({ browser, origin }) => checkCopiedScripts(browser, origin),
  installation: async ({ open, origin }) =>
    checkInstallation(await open('guides/installation/#html', { colorScheme: 'light' }), origin),
  tailwind: async ({ open, origin }) =>
    checkTailwind(await open('guides/installation/#tailwind', phone, [keepCopies]), origin),
  looks: async ({ open, origin }) =>
    checkLooksAndImports(await open('guides/installation/#html'), origin),
  'names-as-text': ({ browser, origin }) => checkNamesAsText(browser, origin),
  'copied-styles': async ({ open, origin }) =>
    checkCopiedStyles(await open('components/carousel/', {}, [keepCopies]), origin),
  defaults: ({ browser, origin }) => checkDefaults(browser, origin),
};
