import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { compile as compileWithNode } from '@tailwindcss/node';
import { expect } from './patience.mjs';
import tailwind from '@tailwindcss/vite';
import { build, preview } from 'vite';
import { browsers } from './build-forma.mjs';

// Exercise installed packages from the consuming directory. No aliases back to the workspace.
export async function checkTailwind(root, browser) {
  const write = (file, text) => writeFile(join(root, file), text);
  const read = (file) => readFile(join(root, file), 'utf8');
  const run = (binary, ...args) => execFileSync(binary, args, { cwd: root, encoding: 'utf8' });
  const fui = join(root, 'node_modules/.bin/fui');
  const cli = join(import.meta.dirname, '../node_modules/.bin/tailwindcss');
  // The whole library is one line. A sheet made by the scanner needs the order of the layers.
  const order = '@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;';
  const entry = (name, typography = false) => `${name.startsWith('.') ? order : ''}
@import "tailwindcss" source(none);
@import "${name}";
${typography ? '@import "formafui/styles/typography.css";' : ''}
@source "./templates";`;
  const markup = `<!doctype html><html data-fui="page" data-theme="light">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <link rel="icon" href="data:,"><link rel="stylesheet" href="/app.css">
    <main class="bg-fui-surface" style="font-family: monospace">
      <button type="button" class="rounded-fui-full px-8 w-full sm:w-auto" data-fui="button" data-dialog-open="review">Review</button>
      <dialog data-fui="dialog" id="review" aria-label="Review"><button type="button" data-fui="button" data-dialog-close>Done</button></dialog>
      <span data-fui="icon" data-icon="calendar"></span>
      <p class="text-fui-muted font-fui-numeric">Note 123</p>
    </main>
    <script type="module">import {enhance} from 'formafui'; enhance();</script>`;
  await mkdir(join(root, 'templates'));
  await write('templates/page.php', '<button type="button" data-fui="button">Save</button>');
  await write('app.css', entry('formafui/full.css'));
  const compile = (output) => run(cli, '-i', 'app.css', '-o', output, '--minify');
  compile('full.css');
  run(fui, '--out', 'forma.css', 'templates');
  await write('app.css', entry('./forma.css'));
  compile('small.css');
  // The host may prefix all utilities or clear its palette. Neither option
  // should affect the library's own component declarations.
  for (const sheet of ['formafui/full.css', './forma.css']) {
    await write(
      'app.css',
      entry(sheet).replace('source(none)', 'prefix(tw) source(none)') +
        '\n@source inline("tw:bg-fui-surface");',
    );
    compile('prefix.css');
    const prefixed = await read('prefix.css');
    assert.match(prefixed, /tw\\:bg-fui-surface/);
    assert.match(prefixed, /data-fui=.?button/);
    await write('app.css', entry(sheet) + '\n@theme { --color-*: initial; }');
    compile('reset.css');
    assert.match(await read('reset.css'), /data-fui=.?button/);
  }
  await write('app.css', entry('./forma.css'));
  const full = await read('full.css');
  const small = await read('small.css');
  const noFonts = (css) => assert.doesNotMatch(css, /@font-face|DM Sans|\.woff2\b/i);
  noFonts(full);
  noFonts(small);
  assert.match(full, /data-fui=.?kanban/);
  // The shared density reset excludes charts and tables even when neither is present.
  assert.doesNotMatch(
    small.replaceAll(/:not\([^()]*\)/g, ''),
    /data-fui=.?(kanban|editor|date-picker|chart)\b/,
  );
  assert.ok(small.length < full.length / 4);
  console.log(
    `Tailwind CLI gzip: full ${gzipSync(full).length} bytes, button ${gzipSync(small).length} bytes.`,
  );

  await write('templates/page.php', markup);
  await write('templates/component.tsx', "import { DatePicker as Day } from 'formafui/react';");
  run(fui, '--out', 'forma.css', '--include', 'toast', '--public-dir', 'public', 'templates');
  compile('public/cli.css');
  const css = await read('public/cli.css');
  for (const name of ['button', 'calendar', 'date-picker', 'toast', 'dialog'])
    assert.match(css, new RegExp('data-fui=.?' + name + '\\b'));
  const urls = Array.from(css.matchAll(/url\(["']?(\/forma-assets\/[^"')]+)["']?\)/g), (m) => m[1]);
  noFonts(css);
  const copied = await readdir(join(root, 'public/forma-assets'), { recursive: true });
  assert.deepEqual(
    copied.filter((file) => file.endsWith('.woff2')),
    [],
  );
  assert.ok(urls.some((path) => path.endsWith('.svg')));
  for (const url of urls) assert.ok((await readFile(join(root, 'public', url))).length > 0, url);
  await write('index.html', markup);
  run(fui, '--out', 'forma.css', 'templates');
  const config = {
    root,
    configFile: false,
    logLevel: 'error',
    build: { cssTarget: browsers, outDir: 'tailwind-dist' },
  };
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  const capture = async (origin) => {
    await page.goto(origin);
    const button = page.getByRole('button', { name: 'Review' });
    await expect(button).toHaveCSS('padding-left', '32px');
    await expect(button).toHaveCSS('display', 'inline-flex');
    await expect(button).toHaveCSS('font-family', 'monospace');
    await expect(page.locator('main > p')).toHaveCSS('font-family', 'monospace');
    assert.equal(await page.evaluate(() => document.fonts.size), 0);
    await expect(page.locator('[data-fui=icon]')).not.toHaveCSS('mask-image', 'none');
    await button.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByText('Done').click();
    await expect(button).toBeFocused();
    await page.mouse.move(0, 700);
    const result = [];
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const mode of ['light', 'dark']) {
        await page.evaluate((mode) => (document.documentElement.dataset.theme = mode), mode);
        await page.evaluate(() => document.fonts.ready);
        result.push(
          await page.evaluate(() => {
            const button = document.querySelector('button');
            const style = getComputedStyle(button);
            for (const animation of button.getAnimations()) animation.finish();
            return [
              button.offsetWidth,
              style.backgroundColor,
              style.color,
              style.borderRadius,
              getComputedStyle(document.querySelector('p')).color,
              getComputedStyle(document.querySelector('main')).backgroundColor,
              style.fontFamily,
              style.borderTopColor,
            ];
          }),
        );
      }
    }
    assert.equal(result[0][0], 390);
    assert.ok(result[2][0] < 390);
    assert.notEqual(result[0][1], result[1][1]);
    assert.notEqual(result[0][4], result[1][4]);
    return result;
  };
  let reference;
  for (const [file, typography] of [['formafui'], ['./forma.css'], ['formafui', true]]) {
    await write('app.css', entry(file, typography));
    await build({ ...config, plugins: [tailwind()] });
    const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
    try {
      const url = server.resolvedUrls.local[0];
      if (typography) {
        await page.goto(url);
        await expect(page.getByRole('button', { name: 'Review' })).toHaveCSS(
          'font-family',
          /DM Sans Variable/,
        );
        await expect(page.locator('main > p')).toHaveCSS('font-family', /DM Sans Figures/);
        const loaded = await page.evaluate(async () => {
          await document.fonts.ready;
          return Array.from(document.fonts)
            .filter((face) => face.status === 'loaded')
            .map((face) => face.family);
        });
        for (const name of ['DM Sans Variable', 'DM Sans Figures'])
          assert.ok(
            loaded.some((family) => family.includes(name)),
            name,
          );
        continue;
      }
      const result = await capture(url);
      if (reference) assert.deepEqual(result, reference);
      reference = result;
    } finally {
      await server.close();
    }
  }

  // Two PHP entry points share a public directory. Only each sheet's @source
  // globs should drive component selection, even with other templates nearby.
  await mkdir(join(root, 'sources'));
  await mkdir(join(root, 'public/admin/articles'), { recursive: true });
  const automatic = (glob) => `@import 'tailwindcss' source(none);
@import 'formafui';
@source '../public/${glob}';`;
  await write('sources/styles.css', automatic('*.php'));
  await write('sources/admin.css', automatic('admin/**/*.php') + "\n@source './';");
  await write('sources/notice.php', '<div data-fui="toast"></div>');
  const front = markup
    .replace('/app.css', '/css/styles.min.css')
    .replace('formafui', '/forma/src/index.js');
  await write('public/index.php', front);
  await write('public/admin/articles/edit.php', '<div data-fui="date-picker" class="p-12"></div>');
  await write('public/admin/articles/unused.html', '<div data-fui="editor"></div>');
  const compilePHP = async (name) => {
    const output = `public/css/${name}.min.css`;
    await promisify(execFile)(cli, ['-i', `sources/${name}.css`, '-o', output, '--minify'], {
      cwd: root,
    });
    const css = await read(output);
    const selectors = css.replaceAll(/:not\([^()]*\)/g, '');
    assert.doesNotMatch(selectors, /data-fui=.?(kanban|editor)\b/);
    return selectors;
  };
  const [site, admin] = await Promise.all([compilePHP('styles'), compilePHP('admin')]);
  assert.match(site, /data-fui=.?dialog\b/);
  assert.match(site, /\.px-8\b/);
  assert.doesNotMatch(site, /data-fui=.?(date-picker|toast)\b|\.p-12\b/);
  assert.match(admin, /data-fui=.?date-picker\b/);
  assert.match(admin, /data-fui=.?calendar\b/);
  assert.match(admin, /data-fui=.?toast\b/);
  assert.match(admin, /\.p-12\b/);
  assert.doesNotMatch(admin, /data-fui=.?dialog\b|\.px-8\b/);

  // Check real production CSS. Both the Tailwind utility and Forma component
  // must survive the same sources, without bringing in nearby admin templates.
  await mkdir(join(root, 'sources/nested'));
  const base = automatic('*.php').split('@source')[0];
  const sample = '<dialog data-fui="dialog" class="px-8"></dialog>';
  for (const ext of ['html', 'mustache', 'custom']) await write('public/site.' + ext, sample);
  await write('public/admin.mustache', '<div data-fui="tabs" class="p-12"></div>');
  await write('sources/parts.css', '@import "./nested/templates.css";');
  await write(
    'sources/nested/templates.css',
    '@source "../../public/site.html"; @source inline("fui-toast");',
  );
  for (const [name, directive] of [
    ['nested', '@import "./parts.css";'],
    ['glob', '@source "../public/*.mustache"; @source not "../public/admin.mustache";'],
    ['custom', '@source "../public/*.{custom,other}";'],
  ]) {
    await write('sources/' + name + '.css', base + directive);
    const result = await compilePHP(name);
    assert.match(result, /data-fui=.?dialog\b/);
    assert.match(result, /\.px-8\b/);
    assert.doesNotMatch(result, /data-fui=.?(tabs|date-picker)\b|\.p-12\b/);
    if (name === 'nested') assert.match(result, /data-fui=.?toast\b/);
  }

  const folder = 'guarded/forma-assets';
  const license = folder + '/LICENSE';
  await mkdir(join(root, folder), { recursive: true });
  await write(license, 'My license');
  const standalone = () =>
    promisify(execFile)(fui, ['--standalone', '--out', 'guarded/site.css', 'templates'], {
      cwd: root,
    });
  const auto = () =>
    promisify(execFile)(cli, ['-i', 'sources/styles.css', '-o', 'guarded/auto.css'], { cwd: root });
  for (const compile of [standalone, auto]) {
    await assert.rejects(compile, /Refusing to overwrite .*LICENSE/);
    assert.equal(await read(license), 'My license');
    assert.deepEqual(await readdir(join(root, folder)), ['LICENSE']);
  }
  await rm(join(root, license));
  if (process.platform !== 'win32') {
    await symlink(join(root, 'public'), join(root, folder, 'styles'));
    await assert.rejects(standalone, /Refusing to overwrite .*styles/);
    await rm(join(root, folder, 'styles'));
  }

  await standalone();
  noFonts(await read('guarded/site.css'));
  const stamp = (await stat(join(root, license))).mtimeMs;
  await auto();
  assert.equal((await stat(join(root, license))).mtimeMs, stamp);
  // Simulate an upgrade in this temporary installation, then a user edit.
  const shipped = 'node_modules/formafui/core/LICENSE';
  const original = await read(shipped);
  try {
    await write(shipped, original + '\nUpdated license\n');
    await Promise.all([standalone(), auto()]);
    assert.equal(await read(license), await read(shipped));
  } finally {
    await write(shipped, original);
  }
  await write(license, 'Edited after build');
  await assert.rejects(standalone, /Refusing to overwrite .*LICENSE/);
  assert.equal(await read(license), 'Edited after build');

  const assets = Array.from(site.matchAll(/url\(["']?([^"')]+)["']?\)/g), (m) => m[1]);
  noFonts(site);
  assert.ok(assets.some((path) => path.endsWith('.svg')));
  for (const path of assets) {
    assert.match(path, /^(?:\.\/)?forma-assets\//);
    assert.ok((await readFile(join(root, 'public/css', path))).length > 0, path);
  }
  // Serve the CLI output directly, with no bundler to resolve imports or fix URLs.
  await page.route('http://forma.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({
      path: join(root, 'public', pathname),
      contentType: pathname.endsWith('.php') ? 'text/html' : undefined,
    });
  });
  assert.deepEqual(await capture('http://forma.test/index.php'), reference);

  await write('public/index.php', '<div data-fui="date-picker" class="p-4"></div>');
  const changed = await compilePHP('styles');
  assert.match(changed, /data-fui=.?date-picker\b/);
  assert.match(changed, /\.p-4\b/);
  assert.doesNotMatch(changed, /data-fui=.?dialog\b|\.px-8\b/);
  await page.close();

  // Tailwind takes these styles only in the layer of its reset. Every component still has to look
  // as it does with the full import. The two are built at the same moment, as a site and its admin.
  const snippets = join(import.meta.dirname, '../catalog/snippets');
  const examples = await Promise.all(
    (await readdir(snippets)).map((file) => readFile(join(snippets, file), 'utf8')),
  );
  await write(
    'public/all.php',
    '<!doctype html><html data-fui="page"><link rel="stylesheet" href="/css/sheet.css">' +
      examples.join('\n'),
  );
  run(fui, '--out', 'every.css', '--public-dir', 'public', '--all');
  await write(
    'sources/full.css',
    entry('../every.css').replace('./templates', '../public/all.php'),
  );
  await write('sources/all.css', automatic('all.php'));
  await write('sources/again.css', automatic('all.php'));
  await Promise.all(
    ['full', 'all', 'again'].map((name) =>
      promisify(execFile)(cli, ['-i', `sources/${name}.css`, '-o', `public/css/${name}.css`], {
        cwd: root,
      }),
    ),
  );
  // Keep the two documents at the same viewport and compare their styles where they live.
  // Sending every computed value of every element to Node costs far more than the comparison.
  const examplePage = await read('public/all.php');
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme });
    await page.route('http://forma.test/**', async (route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      if (pathname === '/compare') {
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><style>iframe { position:fixed; inset:0; border:0; width:100%; height:100%; color-scheme:${colorScheme} }</style>
            <iframe src="/all.php?style=full"></iframe><iframe src="/all.php?style=all"></iframe>`,
        });
      }
      if (pathname === '/all.php') {
        return route.fulfill({
          contentType: 'text/html',
          body: examplePage.replace('/css/sheet.css', '/css/' + searchParams.get('style') + '.css'),
        });
      }
      const path = join(root, 'public', pathname);
      const info = await stat(path).catch(() => undefined);
      return info?.isFile() ? route.fulfill({ path }) : route.abort();
    });
    try {
      await page.goto('http://forma.test/compare');
      const { count, differences } = await page.evaluate(async () => {
        const pages = Array.from(
          document.querySelectorAll('iframe'),
          (frame) => frame.contentDocument,
        );
        for (const [index, sheet] of ['full', 'all'].entries()) {
          const doc = pages[index];
          if (!doc.querySelector(`link[href="/css/${sheet}.css"]`)?.sheet?.cssRules.length)
            throw new Error('Missing styles for ' + sheet);
          if (
            doc.defaultView.matchMedia('(prefers-color-scheme: dark)').matches !==
            matchMedia('(prefers-color-scheme: dark)').matches
          )
            throw new Error('Wrong color scheme for ' + sheet);
        }
        await Promise.all(pages.map((doc) => doc.fonts.ready));
        const [whole, own] = pages.map((doc) => doc.querySelectorAll('body *'));
        const differences = [];
        const note = (a, b) => {
          if (differences.length < 5) differences.push(a + ' became ' + b);
        };
        if (whole.length !== own.length) note(whole.length, own.length);
        const parts = ['', '::before', '::after'];
        const name = (node) => node.dataset.fui ?? node.localName;
        const value = (style, key) => style.getPropertyValue(key).replace(/url\([^)]*\)/g, '');
        for (let i = 0; i < whole.length && i < own.length; i++) {
          const left = whole[i],
            right = own[i];
          if (name(left) !== name(right)) note(name(left), name(right));
          for (const part of parts) {
            const a = left.ownerDocument.defaultView.getComputedStyle(left, part || undefined);
            const b = right.ownerDocument.defaultView.getComputedStyle(right, part || undefined);
            // Custom properties may be enumerated in a different order in the two sheets.
            const keys = new Set(b);
            for (const key of a) {
              const old = value(a, key);
              const next = keys.delete(key) ? value(b, key) : undefined;
              if (old !== next) note(name(left) + part + ' ' + key + ': ' + old, next);
            }
            for (const key of keys) note('absent ' + key, value(b, key));
          }
        }
        return { count: whole.length * parts.length, differences };
      });
      assert.ok(count > 3000, 'Every example is there');
      assert.deepEqual(differences, [], 'Styles that the automatic import changes');
    } finally {
      await page.close();
    }
  }

  // PostCSS asks for the same file as the Tailwind CLI, but has no output file to put assets beside.
  const throughPostcss = (name) =>
    compileWithNode(`@import 'tailwindcss';\n@import '${name}';`, {
      base: root,
      onDependency() {},
    });
  await assert.rejects(throughPostcss('formafui'), /Import 'formafui\/full\.css'/);
  noFonts((await throughPostcss('formafui/theme.css')).build([]));
  assert.match((await throughPostcss('formafui/full.css')).build([]), /data-fui=.?kanban/);

  // A name that is filled in later cannot be found. The build says where, unless the names are listed.
  const says = async (rest = '') => {
    await write('public/kind.php', '<p>\n<div data-fui="<?= $kind ?>"></div>');
    await write('sources/kind.css', automatic('kind.php') + rest);
    const { stderr } = await promisify(execFile)(
      cli,
      ['-i', 'sources/kind.css', '-o', 'kind.css'],
      {
        cwd: root,
      },
    );
    return stderr;
  };
  assert.match(await says(), /public\/kind\.php:2/);
  assert.doesNotMatch(await says('\n@source inline("fui-toast");'), /kind\.php/);

  // Nothing is left out without a word. A folder that is named is read in full, in any language.
  await mkdir(join(root, 'views/vendor/mail'), { recursive: true });
  await mkdir(join(root, 'views/[slug]/dist'), { recursive: true });
  await write('views/vendor/mail/note.ex', '<div data-fui="tabs" class="px-8"></div>');
  await write('views/[slug]/dist/page.tsx', '<div data-fui="tree" className="p-12"></div>');
  const reads = async (sources) => {
    await write('sources/views.css', base + sources);
    const args = ['-i', 'sources/views.css', '-o', 'views.css'];
    const { stderr } = await promisify(execFile)(cli, args, { cwd: root });
    return [stderr, await read('views.css')];
  };
  for (const sources of [
    '@source "../views";',
    '@source "../views/vendor"; @source "../views/[slug]/**/*.tsx";',
  ]) {
    const [message, css] = await reads(sources);
    assert.match(message, /Forma UI: 2 components from 2 files\./);
    for (const part of [/data-fui=.?tabs\b/, /data-fui=.?tree\b/, /\.px-8\b/, /\.p-12\b/])
      assert.match(css, part);
  }
  const [nothing] = await reads('@source "../views/*.php";');
  assert.match(nothing, /no components found in 0 files\. Check the @source paths in .*views\.css/);
  assert.deepEqual(errors, []);
  console.log(
    'Packed Tailwind styles passed CLI, assets, Vite, theme, utility and interaction checks.',
  );
}

/** The import reads the files that Tailwind reads, and never makes a page smaller by mistake. */
export async function checkSources(root) {
  const cli = join(import.meta.dirname, '../node_modules/.bin/tailwindcss');
  const kinds = ['card', 'tabs', 'tree', 'badge'];
  let cases = 0;
  /** A project of its own. Each file in `read` has another component, all others have an editor. */
  async function project({
    sheet = "@import 'tailwindcss';",
    read = [],
    skip = [],
    links = {},
    ...files
  }) {
    const folder = join(root, 'sources-' + ++cases);
    const add = async (path, text) => {
      await mkdir(dirname(join(folder, path)), { recursive: true });
      await writeFile(join(folder, path), text);
    };
    await add('src/site.css', sheet + "\n@import 'formafui';");
    for (const [path, text] of Object.entries(files)) await add(path, text);
    for (const [index, path] of read.entries()) await add(path, `<p data-fui="${kinds[index]}">`);
    for (const path of skip) await add(path, '<p data-fui="editor">');
    for (const [path, target] of Object.entries(links)) await symlink(target, join(folder, path));
    return folder;
  }
  async function compile(cwd, { args = ['-i', 'src/site.css', '-o', 'site.css'], env } = {}) {
    const options = { cwd, env: { ...process.env, ...env }, maxBuffer: 1e8 };
    const { stdout, stderr } = await promisify(execFile)(cli, args, options);
    const css = await readFile(join(cwd, 'site.css'), 'utf8').catch(() => stdout);
    const selectors = css.replaceAll(/:not\([^()]*\)/g, '');
    const has = (name) => new RegExp(`data-fui=.?${name}\\b`).test(selectors);
    return { stderr, stdout, has, whole: has('date-picker') };
  }

  const none = "@import 'tailwindcss' source(none);\n";
  const projects = {
    // Only the folders at the top are the work of other tools.
    project: { read: ['a.html', 'lib/build/b.php', 'lib/vendor/c.php'], skip: ['vendor/d.php'] },
    ignored: { '.gitignore': '_site\n', read: ['a.html'], skip: ['_site/b.html'] },
    // The last word counts.
    order: {
      sheet: none + '@source not "../views"; @source "../views/keep/*.html";',
      read: ['views/keep/a.html'],
      skip: ['views/b.html'],
    },
    config: {
      sheet: none + '@config "./tailwind.config.js";',
      'src/tailwind.config.js': "export default { content: ['../views/**/*.php'] };",
      read: ['views/a.php'],
      skip: ['other/b.php'],
    },
    package: {
      sheet: none + '@import "shared";',
      'node_modules/shared/package.json': '{"exports":{".":{"style":"./css/theme.css"}}}',
      'node_modules/shared/css/theme.css': '@source "../views";',
      read: ['node_modules/shared/views/a.html'],
      skip: ['b.html'],
    },
    // Our own scripts name every component.
    own: {
      sheet: none + '@source "../public/**/*.{html,js}";',
      'public/forma/styles/Tailwind-LICENSE.txt': 'MIT',
      read: ['public/a.html', 'public/src/b.html'],
      skip: ['public/forma/src/index.js', 'public/forma/admin/index.js'],
    },
  };
  if (process.platform !== 'win32')
    projects.links = {
      sheet: none + '@source "../views";',
      read: ['views/a.html', 'real/b.html'],
      links: { 'views/linked': '../real', 'views/round': '..' },
      '.gitignore': 'round\n',
    };
  for (const [name, files] of Object.entries(projects)) {
    const { has, stderr } = await compile(await project(files));
    const missing = files.read.filter((path, index) => !has(kinds[index]));
    assert.deepEqual(missing, [], name + ' is read in full');
    const count = files.read.length;
    assert.match(stderr, new RegExp(`${count} components? from ${count} file`), name);
  }

  // Tailwind can change how it answers. Then the stylesheet is larger, but never broken or empty.
  const fake = join(root, 'fake.cjs');
  await writeFile(
    fake,
    `const Module = require('module');
    const load = Module._load;
    const files = { shape: undefined, objects: [{ path: 'a.html' }], gone: ['a.html'], none: [] };
    Module._load = function (id, ...rest) {
      const how = process.env.FAKE;
      if (id === '@tailwindcss/oxide') {
        if (how === 'missing') throw new Error('There is no ' + id);
        if (how === 'export') return {};
        if (how === 'throws') return { Scanner: class { constructor() { throw 'No'; } } };
        if (how in files) return { Scanner: class { files = files[how]; } };
      }
      if (how === 'old' && id === 'tailwindcss/package.json') return { version: '4.0.17' };
      const real = load.call(this, id, ...rest);
      if (id !== '@tailwindcss/node') return real;
      if (how === 'root') return { ...real, compile: async () => ({ sources: [] }) };
      if (how === 'sources') return { ...real, compile: async () => ({ root: null, sources: [{}] }) };
      if (how === 'silent') return { ...real, compile: () => new Promise(() => {}) };
      return real;
    };`,
  );
  const page = await project({ read: ['views/a.html'] });
  const env = { NODE_OPTIONS: `--require=${JSON.stringify(fake)}` };
  assert.ok(!(await compile(page, { env })).whole);
  for (const FAKE of [
    ...['missing', 'export', 'throws', 'shape', 'objects', 'gone', 'none'],
    ...['root', 'sources', 'silent'],
  ]) {
    const { whole, stderr } = await compile(page, { env: { ...env, FAKE } });
    assert.ok(whole, 'Every component when Tailwind answers with ' + FAKE);
    assert.match(stderr, /stylesheet has every component/, FAKE);
  }

  // An older one gets one sentence with both versions, and the command that updates it.
  const { peerDependencies } = JSON.parse(
    await readFile(join(root, 'node_modules/formafui/package.json'), 'utf8'),
  );
  const [least] = peerDependencies.tailwindcss.match(/[\d.]+/);
  const both = `has Tailwind CSS 4.0.17, and formafui needs ${least} or later`;
  const old = await compile(page, { env: { ...env, FAKE: 'old' } });
  assert.ok(old.stderr.includes(both), old.stderr);
  assert.match(old.stderr, /tailwindcss@4/);
  // What works all the same goes on.
  assert.ok(!old.whole && old.has('card'));
  // Before 4.3.0 the Vite plugin of Tailwind takes the file that is meant for the CLI.
  const vite = await project({
    'package.json': '{}',
    'index.html': '<link rel="stylesheet" href="/src/old.css">',
    'src/old.css':
      "@import 'tailwindcss';\n@import '../../node_modules/formafui/tailwind/auto.css';",
    'vite.config.mjs': `import tailwind from ${JSON.stringify(import.meta.resolve('@tailwindcss/vite'))};
      export default { plugins: [tailwind()] };`,
  });
  const bundle = (more) =>
    promisify(execFile)(join(import.meta.dirname, '../node_modules/.bin/vite'), ['build'], {
      cwd: vite,
      env: { ...process.env, ...more },
    });
  await assert.rejects(bundle({ ...env, FAKE: 'old' }), ({ stderr }) => stderr.includes(both));
  // The plugin can be older than Tailwind itself.
  await assert.rejects(bundle(), ({ stderr }) =>
    stderr.includes(`a Vite plugin of Tailwind before ${least}. Import 'formafui/full.css'`),
  );
  // The guides name the same version as the package.
  for (const file of ['README.md', 'packages/README.md', 'catalog/components/Guides.tsx']) {
    const text = await readFile(join(import.meta.dirname, '..', file), 'utf8');
    assert.ok(text.includes(`You need Tailwind CSS ${least} or later`), file);
  }

  // What the build says.
  const typo = await compile(await project({ sheet: none + '@source inline("fui-dialgo");' }));
  assert.match(typo.stderr, /no component with the name dialgo/);
  const program = join(root, 'node_modules/formafui/tailwind/cli.mjs');
  const { stderr } = await promisify(execFile)(
    process.execPath,
    [program, '--standalone', '--include', 'dialgo,toast', 'src'],
    { cwd: page },
  );
  assert.match(stderr, /no component with the name dialgo in --include/);
  const inline = await project({ read: ['a.html'], 'b.php': '<p data-fui="<?= $kind ?>">' });
  const short = await compile(inline, { args: ['--input=src/site.css', '-o=site.css'] });
  assert.match(short.stderr, /1 component from 2 files/);
  assert.match(short.stderr, /b\.php:1/);
  const printed = await compile(await project({ read: ['a.html'] }), {
    args: ['-i', 'src/site.css'],
  });
  assert.ok(printed.has('card') && !printed.whole);
  assert.match(printed.stderr, /icons are only copied beside a file/);

  // The assets are ours when Git wrote other line ends, or the stylesheet had another name.
  const license = join(page, 'forma-assets/LICENSE');
  const plain = await readFile(license, 'utf8');
  await writeFile(license, plain.replaceAll('\n', '\r\n'));
  await compile(page);
  const asset = 'node_modules/formafui/core/LICENSE';
  const original = await readFile(join(root, asset), 'utf8');
  try {
    await writeFile(join(root, asset), original + '\nUpdated license\n');
    await compile(page, { args: ['-i', 'src/site.css', '-o', 'other.css'] });
    assert.match(await readFile(license, 'utf8'), /Updated license/);
  } finally {
    await writeFile(join(root, asset), original);
  }
  // Some disks have no hard links.
  const disk = join(root, 'disk.cjs');
  await writeFile(
    disk,
    `const fs = require('fs');
    fs.linkSync = () => { throw Object.assign(new Error('ENOTSUP'), { code: 'ENOTSUP' }); };
    require('module').syncBuiltinESMExports();`,
  );
  await rm(join(page, 'forma-assets'), { recursive: true });
  await compile(page, { env: { NODE_OPTIONS: `--require=${JSON.stringify(disk)}` } });
  assert.equal(await readFile(license, 'utf8'), original);
  console.log('The import reads what Tailwind reads, and has every component when it cannot ask.');
}
