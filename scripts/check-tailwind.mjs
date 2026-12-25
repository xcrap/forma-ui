import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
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
  const entry = (name) => `${name.startsWith('.') ? order : ''}
@import "tailwindcss" source(none);
@import "${name}";
@source "./templates";`;
  const markup = `<!doctype html><html data-fui="page" data-theme="light">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <link rel="icon" href="data:,"><link rel="stylesheet" href="/app.css">
    <main class="bg-fui-surface">
      <button type="button" class="rounded-fui-full px-8 w-full sm:w-auto" data-fui="button" data-dialog-open="review">Review</button>
      <dialog data-fui="dialog" id="review" aria-label="Review"><button type="button" data-fui="button" data-dialog-close>Done</button></dialog>
      <span data-fui="icon" data-icon="calendar"></span>
      <p class="text-fui-muted">Note</p>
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
  assert.ok(
    urls.some((path) => path.endsWith('.woff2')) && urls.some((path) => path.endsWith('.svg')),
  );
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
  for (const file of ['formafui', './forma.css']) {
    await write('app.css', entry(file));
    await build({ ...config, plugins: [tailwind()] });
    const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
    try {
      const result = await capture(server.resolvedUrls.local[0]);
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
  assert.ok(assets.some((path) => path.endsWith('.woff2')));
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
  const looks = async (name, colorScheme) => {
    const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme });
    await page.route('http://forma.test/**', async (route) => {
      const { pathname } = new URL(route.request().url());
      const path = join(root, 'public', pathname.replace('sheet.css', name + '.css'));
      const body = await readFile(path).catch(() => undefined);
      const contentType = pathname.endsWith('.php') ? 'text/html' : undefined;
      return body ? route.fulfill({ path, contentType }) : route.abort();
    });
    await page.goto('http://forma.test/all.php');
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(() =>
      Array.from(document.querySelectorAll('body *')).flatMap((element) =>
        ['', '::before', '::after'].map((part) => {
          const style = getComputedStyle(element, part || undefined);
          const name = (element.dataset.fui ?? element.localName) + part;
          // The two keep their pictures in different places, and list their variables in another order.
          return Array.from(
            style,
            (property) =>
              name +
              ' ' +
              property +
              ': ' +
              style.getPropertyValue(property).replace(/url\([^)]*\)/g, ''),
          ).sort();
        }),
      ),
    );
    await page.close();
    return result;
  };
  for (const scheme of ['light', 'dark']) {
    const [whole, own] = await Promise.all([looks('full', scheme), looks('all', scheme)]);
    assert.ok(whole.length > 3000, 'Every example is there');
    const other = whole.flatMap((styles, index) =>
      styles.flatMap((style, at) =>
        style === own[index][at] ? [] : [style + ' became ' + own[index][at]],
      ),
    );
    assert.deepEqual(other.slice(0, 5), [], 'Styles that the automatic import changes');
  }

  // PostCSS asks for the same file as the Tailwind CLI, but has no output file to put assets beside.
  const throughPostcss = (name) =>
    compileWithNode(`@import 'tailwindcss';\n@import '${name}';`, {
      base: root,
      onDependency() {},
    });
  await assert.rejects(throughPostcss('formafui'), /Import 'formafui\/full\.css'/);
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
