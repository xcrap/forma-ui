import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { releaseBinary } from './cli-environment.mjs';
import { Script } from 'node:vm';
import postcss from 'postcss';
import { sources } from '../packages/tailwind/auto.mjs';
import { buildStyles } from '../packages/tailwind/build.mjs';
import { expand } from '../packages/tailwind/detect.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const windows = process.platform === 'win32';
const bin = releaseBinary();
assert.ok(existsSync(bin), 'Run bun run build:cli first');
const project = mkdtempSync(join(tmpdir(), 'forma test '));
const file = (name) => join(project, name);
function write(name, content) {
  mkdirSync(dirname(file(name)), { recursive: true });
  writeFileSync(file(name), content);
}
const read = (name) => readFileSync(file(name), 'utf8');
// Test the actual binary without a package manager, compiler or runtime on PATH.
const options = { cwd: project, encoding: 'utf8', env: { ...process.env, PATH: '' } };
function run(args, success = true) {
  const result = spawnSync(bin, args, options);
  assert.ifError(result.error);
  assert.equal(result.status === 0, success, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}
const command = (input, output) => ['build', '-i', input, '-o', output];
const dialog =
  '<button data-fui="button" data-dialog-open="a">Open</button><dialog id="a" data-fui="dialog"></dialog>';
const plain = '<button data-fui="button">Save</button>';
const tabs = '<div data-fui="tabs"></div>';
const staticOnly = /^\/\*![^*]+\*\/\s*$/;
function css(out) {
  const text = read(out + '/forma.min.css');
  postcss.parse(text);
  assert.doesNotMatch(text, /@(?:import|apply)\b/);
  for (const [, url] of text.matchAll(/url\(["']?\.\/([^"'#)]+)/g))
    assert.ok(existsSync(file(out + '/' + url)), url);
  return text;
}

// The native tool and the Tailwind import must read the same files. Each one that is read holds
// a component of its own, and all others hold an editor.
const kinds = 'badge rating stepper tree timeline heatmap tabs carousel card meter'.split(' ');
const scans = {
  // Laravel publishes views to vendor/, and packages keep their code in dist/.
  folders: {
    sheet: '@source "../views"; @source "../node_modules/@acme/ui";',
    read: [
      'views/home.php',
      'views/vendor/mail/page.php',
      'views/build/a.php',
      'views/dist/a.php',
      'views/target/a.php',
      'views/coverage/a.php',
      'node_modules/@acme/ui/dist/index.js',
    ],
    skip: [
      'views/node_modules/a.php',
      'views/.cache/a.php',
      'views/.draft.php',
      'views/forma-assets/a.php',
      'node_modules/@acme/ui/node_modules/other/a.js',
    ],
  },
  // Only a scan of the whole project leaves out what other tools write.
  project: {
    sheet: '@import "tailwindcss";',
    read: ['index.php', 'lib/views/card.ex'],
    skip: ['vendor', 'dist', 'build', 'target', 'coverage', 'node_modules'].map(
      (folder) => folder + '/a.php',
    ),
  },
  types: {
    sheet: '@source "../lib"; @source "../more/**/*";',
    read: 'card.ex page.rb view.py head.inc page.jsp list.slim more.marko view.GTS LICENSE'
      .split(' ')
      .map((name, index) => (index % 2 ? 'more/' : 'lib/') + name),
    skip: 'a.css a.scss a.log a.map a.png A.PNG yarn.lock package-lock.json a.min.js a.php~ a.db-wal'
      .split(' ')
      .flatMap((name) => ['lib/' + name, 'more/' + name]),
  },
  patterns: {
    sheet: `@source "../app/[slug]/**/*.tsx"; @source not "../app/[slug]/old/**";
      @source "../node_modules/@acme/*/dist/**/*.js";`,
    read: ['app/[slug]/page.tsx', 'app/[slug]/build/b/page.tsx', 'node_modules/@acme/ui/dist/a.js'],
    skip: [
      'app/s/page.tsx',
      'app/[slug]/old/page.tsx',
      'app/[slug]/node_modules/page.tsx',
      'node_modules/@acme/ui/dist/node_modules/a.js',
    ],
  },
  imports: {
    sheet: '@import "./parts/more"; @import "@acme/styles/app.css";',
    'src/parts/more.css': '@source "../../pages";',
    'node_modules/@acme/styles/app.css':
      '@import "tailwindcss" source(none); @source "../cards/dist";',
    read: ['pages/index.php', 'node_modules/@acme/cards/dist/card.js'],
    skip: ['other/a.php'],
  },
};
function checkScans() {
  for (const [name, { sheet, read, skip, ...sheets }] of Object.entries(scans)) {
    const at = (path) => join('scan', name, path);
    write(at('src/site.css'), sheet);
    for (const [path, text] of Object.entries(sheets)) write(at(path), text);
    for (const [index, path] of read.entries())
      write(at(path), `<div data-fui="${kinds[index]}"></div>`);
    for (const path of skip) write(at(path), '<div data-fui="editor"></div>');
    const wanted = [read.length, [...expand(kinds.slice(0, read.length))].sort()];
    const root = realpathSync(file(at('.')));
    const native = spawnSync(bin, ['check', '-i', 'src/site.css', '--json'], {
      ...options,
      cwd: root,
    });
    const report = JSON.parse(native.stdout);
    assert.deepEqual([report.files, report.components], wanted, 'fui: ' + name);
    // Tailwind scans the project next to the folders that are named, unless told otherwise.
    write(
      at('src/site.css'),
      sheet.replace(/^(?!@import "tail)/, '@import "tailwindcss" source(none); '),
    );
    const auto = buildStyles({
      ...sources(join(root, 'src/site.css'), root),
      root,
      standalone: true,
      output: join(root, 'a.css'),
    });
    assert.deepEqual([auto.files, [...auto.names].sort()], wanted, 'auto.css: ' + name);
  }

  // A folder of the project that is also named on its own is read in full.
  const root = realpathSync(file('scan/project'));
  write('scan/project/src/site.css', '@import "tailwindcss"; @source "../vendor";');
  const { files } = buildStyles({
    ...sources(join(root, 'src/site.css'), root),
    root,
    standalone: true,
    output: join(root, 'a.css'),
  });
  assert.equal(files, 3);
  assert.match(run(command('scan/project', 'out')), /from 7 files/);
  const own = spawnSync(bin, command('.', 'out'), { ...options, cwd: root });
  assert.match(own.stdout, /from 2 files/);

  // Old pages in Latin-1 and binary files with the name of a template must not stop a build.
  mkdirSync(file('scan/bytes'));
  const bytes = {
    'latin.php': Buffer.from('<h1>Avalia\xe7\xe3o</h1>\n<div data-fui="tabs"></div>', 'latin1'),
    'segment.ts': Buffer.from('G@\0\x10 data-fui="editor"'),
    'wide.php': Buffer.from('\ufeff<div data-fui="editor">', 'utf16le'),
  };
  for (const [path, content] of Object.entries(bytes))
    writeFileSync(file('scan/bytes/' + path), content);
  const old = run(command('scan/bytes', 'out'));
  assert.match(old, /from 3 files/);
  assert.match(old, /Cannot read .*wide\.php: .*UTF-16/);
  const paths = [file('scan/bytes')];
  const { found, unreadable } = buildStyles({ paths, standalone: true, output: file('a.css') });
  assert.deepEqual(found, ['tabs']);
  assert.match(unreadable[0].reason, /UTF-16/);
  assert.match(css('out'), /\[data-fui=tabs\]/);
  assert.match(run(command('scan/bytes/wide.php', 'out'), false), /UTF-16/);

  // Say so when there is nothing, because the page would have no styles.
  write('empty/page.php', '<p>No components</p>');
  assert.match(run(command('empty', 'empty-out')), /No components found/);
  assert.match(run(['check', '-i', 'empty']), /No components found/);
  write('empty/site.css', '@source "./*.html"; @source inline("fui-{dialog,toast}");');
  assert.match(run(command('empty/site.css', 'empty-out')), /No templates matched/);
  assert.match(css('empty-out'), /\[data-fui=dialog\][^]*\[data-fui=toast\]/);
}

async function watch(input, verify) {
  const child = spawn(bin, [...command(input, 'live/public'), '--watch'], options);
  let log = '';
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (data) => (log += data));
  async function until(test) {
    const limit = Date.now() + 12000;
    while (!test()) {
      if (Date.now() >= limit || child.exitCode != null)
        assert.fail('Watcher did not update. ' + log);
      await sleep(50);
    }
  }
  try {
    await until(() => log.includes('Watching'));
    await verify(until, () => log);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close');
      child.kill();
      await closed;
    }
  }
}

async function watchSources() {
  write('live/styles.css', '@source "./views/**/*.html";');
  await watch('live/styles.css', async (until, log) => {
    write('live/views/home.html', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
    write('live/views/.new', tabs);
    renameSync(file('live/views/.new'), file('live/views/home.html'));
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    assert.doesNotMatch(read('live/public/forma.min.js'), /dialogBehaviors/);
    rmSync(file('live/views/home.html'));
    await until(() => staticOnly.test(read('live/public/forma.min.js')));
    write('live/styles.css', '@source "../public/*.php";');
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
    const before = read('live/public/forma.min.css');
    write('live/styles.css', '@source "../sibling/missing.php";');
    await until(() => log().includes('missing.php'));
    assert.equal(read('live/public/forma.min.css'), before);
    write('sibling/missing.php', tabs);
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    write('sibling/missing.php', plain);
    await until(() => staticOnly.test(read('live/public/forma.min.js')));
    write('live/styles.css', '@source "../public/admin/*.php";');
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    // Narrowing the previous recursive watch must leave the nested folder live.
    write('public/admin/index.php', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
    write('public/admin/index.php', tabs);
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    write('live/vendor/widgets/page.custom', dialog);
    write('live/styles.css', '@source "./vendor/widgets/**/*.custom";');
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
    write('live/vendor/widgets/page.custom', tabs);
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    await sleep(450);
    const count = log().match(/Built /g).length;
    write('live/vendor/widgets/debug.log', dialog);
    write('live/vendor/widgets/unrelated.html', dialog);
    write('live/unrelated.css', '/* unrelated */');
    await sleep(500);
    assert.equal(log().match(/Built /g).length, count, 'Unrelated files caused a rebuild');
  });

  write('watched/home.html', tabs);
  await watch('watched', async (until, log) => {
    rmSync(file('watched'), { recursive: true });
    await until(() => log().includes('Source not found'));
    assert.match(read('live/public/forma.min.js'), /tabsBehaviors/);
    write('watched/home.html', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
    write('watched/home.html', plain);
    await until(() => staticOnly.test(read('live/public/forma.min.js')));
  });

  await watch('future/nested', async (until, log) => {
    await until(() => log().includes('Source not found'));
    write('future/nested/index.html', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
  });
}

try {
  assert.match(run(['--version']), /^fui \d+\./);
  assert.match(run(['--help']), /fui build -i/);
  assert.match(run(['build', '-i', '-o', './public'], false), /Missing value/);
  write('public/index.php', dialog);
  write('public/admin/index.php', tabs);
  write('sources/styles.css', '@import "tailwindcss" source(none); @source "../public/*.php";');
  write('admin/styles.css', '@import "tailwindcss" source("../public/admin");');
  const site = command('./sources/styles.css', './public/');
  assert.match(run([...site, '--include', 'dailog'], false), /Unknown component/);
  const sizes = run(site);
  for (const asset of ['forma.min.css', 'forma.min.js'])
    assert.ok(sizes.includes(statSync(file('public/' + asset)).size + ' bytes'));
  run(command('admin/styles.css', 'public/admin'));
  assert.match(css('public'), /\[data-fui=dialog\]/);
  assert.doesNotMatch(css('public'), /\[data-fui=(?:tabs|editor|kanban)\]/);
  assert.match(css('public/admin'), /\[data-fui=tabs\]/);
  assert.doesNotMatch(css('public/admin'), /\[data-fui=dialog\]/);
  write('src/site.css', '@import "tailwindcss" source(none); @import "./nested/source.css";');
  write('src/nested/source.css', '@source "../../templates/*.mustache";');
  write('templates/page.mustache', dialog);
  write('templates/admin.html', tabs);
  run(command('src/site.css', 'nested-out'));
  assert.match(css('nested-out'), /\[data-fui=dialog\]/);
  assert.doesNotMatch(css('nested-out'), /\[data-fui=tabs\]/);
  const js = read('public/forma.min.js');
  new Script(js);
  assert.match(js, /dialogBehaviors/);
  assert.doesNotMatch(js, /tabsBehaviors|editorBehaviors|import\(/);
  assert.match(read('public/admin/forma.min.js'), /tabsBehaviors/);
  assert.doesNotMatch(read('public/admin/forma.min.js'), /dialogBehaviors/);
  const mtime = statSync(file('public/forma.min.js')).mtimeMs;
  run(site);
  assert.equal(statSync(file('public/forma.min.js')).mtimeMs, mtime);
  assert.match(run(command('typo/*.html', 'public'), false), /No templates/);
  assert.match(run(command('public/forma.min.js', 'public'), false), /No templates/);
  assert.equal(read('public/forma.min.js'), js);
  write('views/a.html', plain);
  run(command('views/**/*.html', 'out'));
  assert.match(read('out/forma.min.js'), staticOnly);
  assert.doesNotMatch(
    css('out'),
    /@keyframes fui-(?:caret|sidebar-line|table-busy)|data-part=submenu/,
  );
  assert.match(css('out'), /\[data-fui=button\]/);
  assert.ok(css('out').includes(':dir(rtl)'));
  const baseline = [css('out'), read('out/forma.min.js')];
  write('views/a.html', plain + '\n<!-- <div data-fui="editor">old</div> -->');
  run(command('views/**/*.html', 'out'));
  assert.deepEqual([css('out'), read('out/forma.min.js')], baseline);
  write('views/a.html', plain);
  run([...command('views', 'out'), '-i', 'public/admin/index.php', '--include', 'dialog']);
  assert.match(read('out/forma.min.js'), /tabsBehaviors/);
  assert.match(read('out/forma.min.js'), /dialogBehaviors/);
  write('cms.php', '<div data-fui="<?= $kind ?>"></div>');
  assert.match(run(command('cms.php', 'out')), /cms\.php:1.*--include/);
  write(
    'cms.php',
    '<!--\n<div data-fui="<?= $kind ?>"></div>\n-->\n<div data-fui="<?= $item[\'type\'] ?? \'card\' ?>"></div>',
  );
  const fallback = run(command('cms.php', 'out'));
  assert.match(fallback, /cms\.php:4.*--include/);
  assert.doesNotMatch(fallback, /cms\.php:2/);
  assert.match(css('out'), /\[data-fui=card\]/);
  write('inline.css', '@source "cms.php"; @source inline("fui-copy fui-dailog");');
  const inline = run(command('inline.css', 'out'));
  assert.match(inline, /unknown component 'fui-dailog'/);
  assert.match(css('out'), /\[data-fui=button\]/);
  assert.match(read('out/forma.min.js'), /copyBehaviors/);
  assert.doesNotMatch(read('out/forma.min.js'), /dialogBehaviors/);
  write('partials/avatar.html', '<span data-fui="avatar">CC</span>');
  write('partials/callout.html', '<aside data-fui="callout">Saved</aside>');
  write('partials/rating.html', '<span data-fui="rating">4/5</span>');
  write(
    'partials/disabled.html',
    '<!-- <img><fieldset><button data-part="dismiss" data-copy="text"> -->',
  );
  const partials = command('partials', 'out');
  run(partials);
  assert.match(read('out/forma.min.js'), staticOnly);
  run([...partials, '--include', 'callout']);
  assert.match(read('out/forma.min.js'), /calloutBehaviors/);
  write('partials/picture.html', '<img src="portrait.jpg" alt="">');
  run(partials);
  assert.match(read('out/forma.min.js'), /avatarBehaviors/);
  assert.doesNotMatch(read('out/forma.min.js'), /calloutBehaviors|ratingBehaviors/);
  write('safe/forma.min.js', 'my own code');
  assert.match(run(command('views', 'safe'), false), /Refusing to overwrite/);
  assert.equal(read('safe/forma.min.js'), 'my own code');
  assert.ok(!existsSync(file('safe/forma.min.css')));
  if (!windows) {
    symlinkSync(file('safe'), file('safe/forma-assets'));
    rmSync(file('safe/forma.min.js'));
    assert.match(run(command('views', 'safe'), false), /directory/);
    assert.ok(!existsSync(file('safe/LICENSE')));
  }
  function proxy(...args) {
    const result = spawnSync(process.execPath, [resolve('packages/tailwind/cli.mjs'), ...args], {
      ...options,
      env: { ...process.env, PATH: [resolve('node_modules/.bin'), dirname(bin)].join(delimiter) },
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  assert.equal(proxy('--version'), run(['--version']));
  assert.match(proxy('--help'), /fui build -i/);
  assert.match(proxy('help'), /--standalone/);
  proxy(...command('public/index.php', 'proxy'));
  assert.equal(read('proxy/forma.min.js'), js);
  // Attributes that are written as a hash or a property need their script, too.
  write(
    'rails/form.html.erb',
    `<%= button_tag "Open", data: { fui: "button", dialog_open: "review", copy: "text" } %>
     <%= tag.div data: { fui: "cluster", tips: "" } %>`,
  );
  write('rails/app.js', `button.dataset.toastTarget = 'feedback'; form.dataset.busy = 'auto';`);
  run(command('rails', 'out'));
  for (const name of ['dialog', 'copy', 'tips', 'toast', 'busy'])
    assert.match(read('out/forma.min.js'), new RegExp(name + 'Behaviors'), name);
  checkScans();
  await watchSources();
  console.log(
    'Verified native builds, isolated scopes, assets, safe writes, command forwarding and live updates.',
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
