import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, glob, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { launchChrome } from './engine.mjs';
import { expect } from './patience.mjs';
import { build as bundle } from 'esbuild';
import { build, createServer, preview } from 'vite';
import { checkSetup } from './check-setup.mjs';
import { checkSources, checkTailwind } from './check-tailwind.mjs';
import { buildForma } from './build-forma.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const consumer = await mkdtemp(join(tmpdir(), 'forma-consumer-'));
const publicDir = join(consumer, 'public');
const moduleDir = join(workspace, 'node_modules');
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8' });

/** Other libraries use the short names too, so nothing of ours carries them. */
async function checkNames() {
  const short = /\bdata-\(?(?=ui\b)|\bdataset\??\.(?=ui\b)|(?<![\w-])(?=ui: ?['"a-z])/;
  assert.match('data-' + 'ui="button"', short);
  assert.match("on('ui" + ":dismiss')", short);
  assert.match('Object.assign(button.dataset, { ui' + ": 'button' })", short);
  const found = [];
  let files = 0;
  const kinds = '{html,css,js,mjs,ts,tsx,md}';
  for await (const file of glob([
    `{catalog,examples,scripts}/**/*.${kinds}`,
    `packages/*/{src,styles,tailwind,typescript}/**/*.${kinds}`,
    `packages/*.${kinds}`,
    `packages/*/*.${kinds}`,
    '*.{md,html}',
  ])) {
    files++;
    if (short.test(await readFile(file, 'utf8'))) found.push(file);
  }
  assert.ok(files > 1000, 'The sources were read: ' + files);
  assert.deepEqual(found, [], 'The names are data-fui and fui:…');
}

/** A migration must leave a browser module at each original path, including the single files. */
async function checkCore(files) {
  const paths = new Set(files.map(({ path }) => path));
  for (const path of paths) {
    assert.doesNotMatch(path, /^core\/(?:typescript|dist)\/|\.(?:map|tsbuildinfo)$/);
    if (/\.tsx?$/.test(path)) assert.match(path, /\.d\.ts$/);
  }
  const typed = join(workspace, 'packages/core/typescript');
  const expected = new Set(['src/rich/editor-engine.js']);
  for await (const name of glob('**/*.ts', { cwd: typed })) {
    if (name.endsWith('.d.ts')) continue;
    const path = name.replaceAll('\\', '/').replace(/\.ts$/, '.js');
    if (!path.startsWith('src/rich/editor-engine-source/')) expected.add(path);
  }
  for (const path of expected) {
    assert.ok(paths.has('core/' + path), 'Missing package module ' + path);
    assert.ok((await readFile(join(publicDir, 'ready', path))).length, 'Missing /forma/' + path);
  }
  for (const path of paths) {
    if (/^core\/(admin|src)\/.*\.js$/.test(path))
      assert.ok(expected.has(path.slice(5)), 'Unexpected core JavaScript ' + path);
  }
  const size = (suffix) =>
    files.reduce(
      (total, { path, size }) =>
        total + (path.startsWith('core/') && path.endsWith(suffix) ? size : 0),
      0,
    );
  const js = size('.js');
  const types = size('.d.ts');
  const optionalTypes = files.reduce(
    (total, { path, size }) =>
      total + (/^core\/src\/(columns|list|undo)\.d\.ts$/.test(path) ? size : 0),
    0,
  );
  console.log(`Packed core: ${js} bytes of JavaScript and ${types} of declarations`);
  assert.ok(js < 1_530_000 && types - optionalTypes < 43_000, 'Review the core package size');
  assert.ok(optionalTypes < 7_000, 'Review the optional columns, list and undo declarations');
}

/** A page loads two files and what they share, and one more for each rare component on it. */
async function checkReady(page, requested) {
  const loaded = () => requested.filter((path) => /\.(js|css)$/.test(path));
  const parts = await readdir(join(publicDir, 'ready/src/parts'));
  const shared = parts.find((file) => file.startsWith('shared-'));
  const start = ['styles/index.css', 'src/index.js', 'src/parts/' + shared];
  const bytes = async (paths) => {
    const files = await Promise.all(paths.map((path) => readFile(join(publicDir, 'ready', path))));
    return files.reduce((sum, file) => sum + file.length, 0);
  };
  const initial = await bytes(start.slice(1));
  const uploads = parts.filter((name) => /^(file-upload|upload-queue|sort-tiles)-/.test(name));
  assert.equal(uploads.length, 3, 'File upload, resumable transfers and sorting load separately');
  const upload = await bytes(uploads.map((file) => 'src/parts/' + file));
  console.log(`Standalone JavaScript: ${initial} bytes at first, ${upload} for uploads`);
  assert.ok(initial < 247_500 && upload < 28_000, 'Review the browser payload');
  assert.deepEqual(
    loaded(),
    start.map((file) => '/ready/' + file),
  );
  const started = await page.evaluate(async () => {
    const { whenReady } = await import('/ready/src/index.js');
    const add = (html) => document.body.insertAdjacentHTML('beforeend', html);
    const field = '<div data-part="fields"><div><input type="date" /></div></div>';
    add(`<div data-fui="date-picker" id="first">${field}</div>`);
    await whenReady();
    // The code is there now, and nothing is fetched twice.
    add(`<div data-fui="date-picker" id="second">${field}</div>`);
    await whenReady();
    return ['first', 'second'].map(
      (id) => document.querySelector(`#${id} [data-part="calendar-trigger"]`) !== null,
    );
  });
  assert.deepEqual(started, [true, true], 'whenReady() waits for code that comes later');
  assert.equal(loaded().length, 4, 'A date picker is one request: ' + loaded());

  // Markup whose code was fetched first is complete in the frame that shows it.
  const counted = await page.evaluate(async () => {
    const { prepare } = await import('/ready/src/index.js');
    const template = document.createElement('template');
    template.innerHTML =
      '<div data-fui="kanban"><div data-part="lanes"><section data-lane="a">' +
      '<span data-part="count"></span><div data-part="cards"></div></section></div></div>';
    await prepare(template.content);
    document.body.append(template.content);
    const count = document.querySelector('[data-fui="kanban"] [data-part="count"]');
    return new Promise((done) => requestAnimationFrame(() => done(count.textContent)));
  });
  assert.equal(counted, '0', 'prepare() lets a component start before it is painted');
  assert.equal(loaded().length, 5, 'prepare() fetches only what is in the markup: ' + loaded());
  for (const file of parts) {
    const code = await readFile(join(publicDir, 'ready/src/parts', file), 'utf8');
    const imports = Array.from(code.matchAll(/\bfrom\s*"([^"]+)"/g), (match) => match[1]);
    assert.ok(
      // The digits that roll, the throw of a hand, the words of a range and the field in front of
      // another one are for several parts, and too large for a page without one.
      imports.every(
        (from) => from === './' + shared || /^\.\/(roll|coast|range-text|stand-in)-/.test(from),
      ),
      `${file} needs more than the shared part: ${imports}`,
    );
  }
}

/** Form controls follow the surrounding text. The recommended web fonts are a separate choice. */
async function checkFonts(page, requested) {
  const panel = page.locator('#type');
  await page.evaluate(() => {
    document.documentElement.dataset.fui = 'page';
    document.body.insertAdjacentHTML(
      'beforeend',
      `<section id="type" data-look="mist" style="font: bold 22px/2 monospace">
        <button data-fui="button">Save</button>
        <input data-fui="input" aria-label="Reference" value="Invoice">
        <table data-fui="table"><tbody><tr><td data-numeric>1234</td></tr></tbody></table>
      </section>`,
    );
  });
  const button = panel.locator('button');
  const input = panel.locator('input');
  const number = panel.locator('td');
  await expect(page.locator('html')).toHaveCSS('font-family', /^system-ui/);
  for (const control of [button, input, number])
    await expect(control).toHaveCSS('font-family', 'monospace');
  await expect(input).toHaveCSS('font-size', '14px');
  await expect(input).toHaveCSS('font-weight', '400');
  await expect(input).toHaveCSS('line-height', '20px');
  await expect(number).toHaveCSS('font-variant-numeric', 'tabular-nums');
  assert.equal(await page.evaluate(() => document.fonts.size), 0);
  assert.deepEqual(
    requested.filter((path) => path.endsWith('.woff2')),
    [],
  );

  await panel.evaluate((node) => node.style.setProperty('--fui-font', 'serif'));
  for (const control of [button, input, number])
    await expect(control).toHaveCSS('font-family', 'serif');
  await panel.evaluate((node) => node.style.removeProperty('--fui-font'));

  await page.addStyleTag({ url: '/ready/styles/typography.css' });
  await expect(input).toHaveCSS('font-family', /DM Sans Variable/);
  await expect(number).toHaveCSS('font-family', /DM Sans Figures/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((face) => face.status === 'loaded')
      .map((face) => face.family);
  });
  for (const name of ['DM Sans Variable', 'DM Sans Figures'])
    assert.ok(
      fonts.some((family) => family.includes(name)),
      name,
    );
}

/** The address of index.js can have a version, or another name. Nothing is there twice then. */
async function checkAddresses(page, requested, origin) {
  const field =
    '<div data-fui="date-picker"><div data-part="fields"><div><input type="date" /></div></div></div>';
  const renamed = 'index.4f1c2a.js';
  // What the server shows, which is a copy of the public folder.
  const site = join(consumer, 'dist');
  await cp(join(site, 'ready/src/index.js'), join(site, 'ready/src', renamed));
  for (const name of ['index.js?v=2', renamed]) {
    await writeFile(
      join(site, 'address.html'),
      `<!doctype html><title>Address</title><link rel="icon" href="data:," />${field}
      <script type="module" src="/ready/src/${name}"></script>`,
    );
    requested.length = 0;
    await page.goto(origin + '/address.html');
    const buttons = await page.evaluate(async (name) => {
      const { enhance, whenReady } = await import('/ready/src/' + name);
      enhance();
      await whenReady();
      return document.querySelectorAll('[data-part="calendar-trigger"]').length;
    }, name);
    assert.equal(buttons, 1, name + ' starts a date picker');
    const files = requested.filter((path) => /\/(index|shared)\b[^/]*\.js$/.test(path));
    assert.equal(files.length, 2, name + ' is loaded once: ' + files);
  }
}

/** The package and the ready-made files on one page start everything twice. One warning says so. */
async function checkTwoCopies(page, origin) {
  const warnings = [];
  const listen = (message) => message.type() === 'warning' && warnings.push(message.text());
  page.on('console', listen);
  // This page has started the package. The button and the dialog on it are two components.
  await page.goto(origin + '/native.html');
  await page.evaluate(async () => {
    const [first, second] = await Promise.all(
      ['forma', 'ready'].map((name) => import(`/${name}/src/index.js`)),
    );
    // One after the other is fine.
    const box = document.createElement('div');
    box.innerHTML = '<button type="button" data-dialog-open="review">Open</button>';
    first.enhance(box)();
    second.enhance(box)();
    second.enhance();
  });
  assert.equal(warnings.length, 1, 'One warning: ' + warnings);
  assert.match(warnings[0], /on this page twice/);
  page.off('console', listen);
}

/** A development server moves the script of a package elsewhere. The looks are still found. */
async function checkDevelopment(page, config) {
  await writeFile(
    join(consumer, 'look.html'),
    `<!doctype html><title>Look</title><link rel="icon" href="data:," /><script type="module">
      import 'formafui/styles.css';
      import { defaultTheme, loadLook, looks } from 'formafui/theme';
      // The default one has no file to load.
      const others = Object.keys(looks).filter((look) => look !== defaultTheme.look);
      window.looks = Promise.all(others.map((look) => loadLook(look))).then(() =>
        others.filter((look) => {
          document.body.dataset.look = look;
          return getComputedStyle(document.body).getPropertyValue('--fui-look').trim() !== look;
        }),
      );</script>`,
  );
  const development = await createServer({ ...config, server: { host: '127.0.0.1', port: 0 } });
  try {
    await development.listen();
    await page.goto(development.resolvedUrls.local[0] + 'look.html');
    await page.waitForFunction(() => window.looks);
    assert.deepEqual(await page.evaluate(() => window.looks), [], 'looks in development');
  } finally {
    await development.close();
  }
}

/** One component brings its own code and not that of the others, nor what it loads when needed. */
async function checkSize() {
  const { metafile } = await bundle({
    stdin: { contents: "export { Button } from 'formafui/react';", resolveDir: consumer },
    external: ['react', 'react/*'],
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    metafile: true,
    splitting: true,
    outdir: 'out',
  });
  const files = new Set(['out/stdin.js']);
  for (const file of files)
    for (const { path, kind, external } of metafile.outputs[file].imports)
      if (kind === 'import-statement' && !external) files.add(path);
  const size = [...files].reduce((sum, file) => sum + metafile.outputs[file].bytes, 0);
  assert.ok(size < 2100, `A Button alone is ${size} bytes, without React`);
}

/** A plain element brings nothing of its neighbors in the same file, also where all is one file. */
async function checkPlain() {
  const { outputFiles } = await bundle({
    stdin: { contents: "export { KbdList } from 'formafui/react';", resolveDir: consumer },
    external: ['react', 'react/*'],
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
  });
  const size = outputFiles[0].contents.length;
  assert.ok(size < 1000, `A KbdList alone is ${size} bytes, without React`);
}

/** All in one file, together with what loads the large components later: no list may be left out. */
async function checkOneFile() {
  const contents = `import { notify } from 'formafui';
    import 'formafui/hydrated';
    import * as lists from 'formafui/behaviors';
    found(notify, Object.entries(lists));`;
  const { outputFiles, metafile } = await bundle({
    stdin: { contents, resolveDir: consumer },
    bundle: true,
    write: false,
    metafile: true,
    logLevel: 'error',
  });
  // A bundler can silently resolve an extensionless import that the browser will refuse.
  for (const [file, { imports }] of Object.entries(metafile.inputs)) {
    if (file === '<stdin>') continue;
    for (const { original } of imports) assert.match(original, /^\.{1,2}\/.*\.js$/, file);
  }
  let missing;
  const found = (_, lists) => (missing = lists.filter(([, list]) => !list).map(([name]) => name));
  runInNewContext(outputFiles[0].text, { found, performance });
  assert.equal(missing.join(), '', 'lists that esbuild leaves out');
}

/** Making a stylesheet smaller must not change one value in it. */
async function checkValues(page) {
  const files = (await readdir(join(publicDir, 'ready/styles'))).filter((name) =>
    name.endsWith('.css'),
  );
  const changed = await page.evaluate(async (names) => {
    const values = async (path) => {
      const sheet = new CSSStyleSheet();
      const text = await (await fetch(path)).text();
      sheet.replaceSync(text.replace(/@import[^;]+;/g, ''));
      const found = [];
      const collect = (rules, place) => {
        for (const rule of rules) {
          const here = place + (rule.selectorText ?? rule.conditionText ?? rule.name ?? '') + ' ';
          for (const name of rule.style ?? []) {
            const value = here + name + ': ' + rule.style.getPropertyValue(name);
            found.push(
              value
                .replace(/\burl\([^)]*\)/g, 'url()')
                .replace(/\s*([,()*/+]|\s)\s*/g, '$1')
                .replace(/\b0\./g, '.')
                .replaceAll("'", '"'),
            );
          }
          if (rule.cssRules) collect(rule.cssRules, here);
        }
      };
      collect(sheet.cssRules, '');
      return found;
    };
    const lists = names.map(async (name) => {
      const built = new Set(await values('/ready/styles/' + name));
      return (await values('/forma/styles/' + name)).filter((value) => !built.has(value));
    });
    return (await Promise.all(lists)).flat();
  }, files);
  assert.deepEqual(changed, []);
}

let server;
let browser;
try {
  await checkNames();
  await import('./check-columns.mjs');
  await import('./check-lists.mjs');
  await import('./check-undo.mjs');
  await cp(join(workspace, 'scripts/package-consumer'), consumer, { recursive: true });
  await mkdir(publicDir);
  await cp(join(consumer, 'native.html'), join(publicDir, 'native.html'));
  const peerPackages = ['react', 'react-dom', '@types/react', 'tailwindcss'];
  const dependencies = {};
  for (const name of peerPackages) {
    const installed = JSON.parse(await readFile(join(moduleDir, name, 'package.json'), 'utf8'));
    dependencies[name] = installed.version;
  }
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({ private: true, type: 'module', dependencies }),
  );
  const [packed] = JSON.parse(
    run(
      'npm',
      ['pack', '--json', '--pack-destination', consumer, '--workspace', 'formafui'],
      workspace,
    ),
  );
  const paths = packed.files.map(({ path }) => path);
  assert.ok(paths.includes('README.md') && paths.includes('LICENSE'), 'It says what it is');
  // It imports packages that only this repository has. Its bundle is beside it.
  assert.deepEqual(
    paths.filter((path) => path.includes('editor-engine-source')),
    [],
  );
  run(
    'npm',
    ['install', '--no-audit', '--no-fund', '--prefer-offline', './' + packed.filename],
    consumer,
  );
  await cp(join(consumer, 'node_modules/formafui/core'), join(publicDir, 'forma'), {
    recursive: true,
  });

  const importsOf = async (name) => {
    const css = await readFile(join(publicDir, 'forma/styles', name), 'utf8');
    return Array.from(css.matchAll(/@import '\.\/(.+?)'/g), (match) => match[1]);
  };
  assert.deepEqual(
    await importsOf('index.css'),
    [
      ...(await importsOf('base.css')),
      'workspace.css',
      'inputs.css',
      'insights.css',
      'surfaces.css',
      'action-bar.css',
      'gallery.css',
    ],
    'index.css is base.css and the files that can be left out, in that order',
  );

  // Every list is in enhance(): from the start, or with the first element that needs it.
  const source = join(consumer, 'node_modules/formafui/core/src/');
  const listsOf = async (file) =>
    Object.keys(await import(source + file)).filter((name) => name.endsWith('Behaviors'));
  const later = await readdir(source + 'on-demand');
  const lists = ['common.js', ...later.map((file) => 'on-demand/' + file)].map(listsOf);
  assert.deepEqual((await Promise.all(lists)).flat().sort(), await listsOf('behaviors.js'));

  // The same page with the ready-made files, which hold everything in one script and one stylesheet.
  await buildForma(join(publicDir, 'ready'));
  await checkCore(packed.files);
  const native = await readFile(join(publicDir, 'native.html'), 'utf8');
  await writeFile(join(publicDir, 'ready.html'), native.replaceAll('/forma/', '/ready/'));
  // And with the file of one component, beside the one that starts it.
  const single = `import { enhanceWith } from '/ready/src/enhance.js';
    import { enhanceDialogClose, enhanceDialogTrigger } from '/ready/src/dialog.js';
    enhanceWith([
      ['[data-dialog-open]', enhanceDialogTrigger],
      ['[data-dialog-close]', enhanceDialogClose],
    ]);`;
  await writeFile(
    join(publicDir, 'single.html'),
    native.replace(/import[^]*enhance\(\);/, () => single),
  );

  // Code of others ships with its license, in the package and in the ready-made files.
  for (const folder of [join(consumer, 'node_modules/formafui'), join(publicDir, 'ready')]) {
    const files = await readdir(folder, { recursive: true });
    const notices = files.filter((file) => /LICENSE|NOTICES/.test(file));
    assert.ok(notices.some((file) => file.endsWith('editor-engine.LICENSE.txt')));
    for (const file of notices)
      assert.ok((await readFile(join(folder, file), 'utf8')).trim(), file + ' is empty');
  }

  const tsconfig = {
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      jsx: 'react-jsx',
      strict: true,
      noUncheckedSideEffectImports: true,
      noEmit: true,
    },
    files: ['types.tsx', 'style.tsx'],
  };
  // Each file on its own, or one would lend its types to the other.
  for (const file of tsconfig.files) {
    await writeFile(
      join(consumer, 'tsconfig.json'),
      JSON.stringify({ ...tsconfig, files: [file] }),
    );
    run(join(moduleDir, '.bin/tsc'), ['-p', 'tsconfig.json'], consumer);
  }

  // A new project gets stricter rules from `tsc --init`. Every example can be pasted into one.
  const examples = join(consumer, 'examples');
  for await (const file of glob('catalog/{variants,snippets,patterns,guides}/**/*.tsx'))
    await cp(join(workspace, file), join(examples, file));
  await cp(join(consumer, 'optional.ts'), join(examples, 'optional.ts'));
  run(join(moduleDir, '.bin/tsc'), ['--init'], examples);
  run(join(moduleDir, '.bin/tsc'), ['--noEmit'], examples);
  await rm(examples, { recursive: true });

  await checkSize();
  await checkPlain();
  await checkOneFile();

  const ssr = run(process.execPath, ['server.mjs'], consumer);
  assert.match(ssr, /<p>The first text<\/p>/, 'the text of an editor is on the page at once');
  assert.match(ssr, /data-fui="tabs"/);
  assert.match(ssr, /role="tabpanel"/);
  await writeFile(join(consumer, 'index.html'), ssr);
  const config = { root: consumer, configFile: false, logLevel: 'warn' };
  await build(config);
  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await launchChrome();
  const page = await browser.newPage();
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(message.text());
  });

  const requested = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  for (const path of ['/native.html', '/ready.html', '/single.html', '/']) {
    requested.length = 0;
    await page.goto(origin + path);
    const button = page.getByRole('button', { name: 'Open review' });
    await expect(button).toHaveCSS('display', 'inline-flex');
    assert.equal(await page.evaluate(() => document.fonts.size), 0, path);
    await button.click();
    await expect(page.getByRole('dialog', { name: 'Review article' })).toBeVisible();
    await page.getByRole('button', { name: 'Finished' }).click();
    await expect(button).toBeFocused();
    if (path === '/ready.html') {
      await checkReady(page, requested);
      await checkValues(page);
      await checkFonts(page, requested);
      await checkAddresses(page, requested, origin);
      await checkTwoCopies(page, origin);
    }
    if (path === '/single.html') assert.ok(!requested.includes('/ready/src/index.js'));
  }
  await page.getByRole('tab', { name: 'Draft' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tabpanel', { name: 'History' })).toHaveText('Version history');
  const proof = page.getByRole('tab', { name: 'Proof', exact: true });
  const notes = page.getByRole('tab', { name: 'Notes', exact: true });
  await notes.click();
  await expect(proof).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Unlock view' }).click();
  await proof.focus();
  await page.keyboard.press('ArrowDown');
  await expect(notes).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Notes' })).toHaveText('Review notes');
  await page.getByRole('button', { name: 'Return to proof' }).click();
  await expect(proof).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Cover image').setInputFiles({
    name: 'cover.png',
    mimeType: 'image/png',
    buffer: Buffer.from([1]),
  });
  await expect(page.locator('[data-file-list]')).toContainText('cover.png');
  await expect(page.locator('[data-part="document"]')).toHaveText('The first text');
  // The server says light. The saved mode comes in without a word from React.
  assert.match(ssr, /Light now/);
  await page.evaluate(() => localStorage.setItem('forma-theme', 'dark'));
  await page.reload();
  await expect(page.getByRole('group', { name: 'Dark now' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Mode dark' })).toBeChecked();
  await page.getByRole('radio', { name: 'Mode light' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('group', { name: 'Light now' })).toBeVisible();
  await checkDevelopment(page, config);
  await checkTailwind(consumer, browser);
  await checkSources(consumer);
  await checkSetup(join(consumer, packed.filename));
  assert.deepEqual(failures, []);
  console.log(
    'The packed formafui passed native, SSR, hydration, type, interaction and setup checks.',
  );
} finally {
  await browser?.close();
  if (server)
    await new Promise((resolve, reject) =>
      server.httpServer.close((error) => (error ? reject(error) : resolve())),
    );
  await rm(consumer, { recursive: true, force: true });
}
