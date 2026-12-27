import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, matchesGlob, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { checkDownloads } from './check-downloads.mjs';
import { programSources, releaseBinary } from './cli-environment.mjs';
import { patience } from './patience.mjs';
import { Script } from 'node:vm';
import postcss from 'postcss';
import { sources } from '../packages/tailwind/auto.mjs';
import { buildStyles } from '../packages/tailwind/build.mjs';
import { expand } from '../packages/tailwind/detect.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const windows = process.platform === 'win32';
const bin = releaseBinary();
assert.ok(existsSync(bin), 'Run bun run build:cli first');

// Packing refuses a program from other sources, and GitHub makes a new one when they change. Both
// know every file that the build reads.
const { metafile } = await build({
  entryPoints: ['scripts/build-cli.mjs'],
  bundle: true,
  write: false,
  metafile: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});
const workflow = readFileSync('.github/workflows/native.yml', 'utf8');
const started = Array.from(workflow.matchAll(/^ {6}- ([\w.*/-]+)$/gm), ([, path]) => path);
for (const name of [...Object.keys(metafile.inputs), 'package-lock.json']) {
  assert.ok(
    programSources.some((source) => name === source || name.startsWith(source + '/')),
    name + ' is not in programSources',
  );
  assert.ok(
    started.some((path) => matchesGlob(name, path)),
    name + ' does not start native.yml',
  );
}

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
  assert.doesNotMatch(text, /@(?:import|apply|font-face)\b|DM Sans|\.woff2\b/i);
  for (const [, url] of text.matchAll(/url\(["']?\.\/([^"'#)]+)/g))
    assert.ok(existsSync(file(out + '/' + url)), url);
  return text;
}

// The native tool and the Tailwind import must read the same files. Each one that is read holds
// a component of its own, and all others hold an editor. `alone` is for the native tool only,
// where Tailwind itself decides otherwise for its import.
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
  // Only at the top: Laravel publishes views to resources/views/vendor/.
  nested: {
    sheet: '@import "tailwindcss";',
    read: ['resources/views/vendor/mail/page.php', 'lib/build/a.php', 'lib/dist/target/a.php'],
    skip: ['vendor/a.php', 'dist/a.php'],
  },
  // A pattern without a slash counts at every level, and the last one that fits decides.
  gitignore: {
    sheet: '@import "tailwindcss";',
    '.gitignore': '# Built\n_site\n*.old.php\n!keep.old.php\n/gen/*\n!/gen/keep\nlogs/\n',
    'views/.gitignore': 'drafts/\n!b.old.php\n',
    read: [
      'a.php',
      'keep.old.php',
      'gen/keep/a.php',
      'views/gen/a.php',
      'views/b.old.php',
      'x/logs',
    ],
    skip: ['_site/a.php', 'views/_site/a.php', 'a.old.php', 'gen/a.php', 'views/drafts/a.php'],
  },
  // What the stylesheet names is read, also when Git leaves it out.
  gitignored: {
    alone: true,
    sheet: '@source "../_site"; @source "../views/*.php";',
    '.gitignore': '_site\ngen\n*.old.php\n',
    read: ['_site/a.php', '_site/gen/b.php', 'views/a.old.php'],
    skip: ['gen/a.php'],
  },
  order: {
    sheet: `@source not "../pages/old"; @source "../pages"; @source not "../pages/admin";
      @source "../pages/admin/ok.php"; @source "../lib/*.php"; @source not "../lib/a.php";`,
    read: ['pages/a.php', 'pages/admin/ok.php', 'lib/b.php'],
    skip: ['pages/old/a.php', 'pages/admin/a.php', 'lib/a.php'],
  },
  links: {
    sheet: '@source "../views"; @source not "../views/off"; @source "../more/**/*.php";',
    links: {
      'views/shared': '../real',
      'views/again': '../real',
      'views/one.php': '../single/one.php',
      'views/off': '../off',
      'views/gone': '../nothing',
      'more/deep/linked': '../../far',
    },
    read: ['views/a.php', 'real/b.php', 'real/deep/c.php', 'single/one.php', 'far/d.php'],
    skip: ['off/a.php', 'single/two.php', 'far/e.html'],
  },
  // A link back to the project would bring in all of it.
  linkedBack: {
    alone: true,
    sheet: '@source "../views";',
    links: { 'views/round': '..', 'views/deep/up': '..' },
    read: ['views/a.php', 'views/deep/b.php'],
    skip: ['other/a.php'],
  },
  linkedSheet: {
    sheet: '@import "./shared.css";',
    'real/deep/shared.css': '@source "../pages";',
    links: { 'src/shared.css': '../real/deep/shared.css' },
    read: ['real/pages/a.php'],
    skip: ['pages/a.php'],
  },
  packages: {
    sheet: `@import "@acme/one"; @import "@acme/two"; @import "three/themes/app.css";
      @import "four"; @import "../node_modules/five/app.css";`,
    'node_modules/@acme/one/package.json':
      '{"exports":{".":{"import":"./x.js","style":{"default":"./css/a.css"},"default":"./x.js"}}}',
    'node_modules/@acme/one/css/a.css': '@source "../ui";',
    'node_modules/@acme/two/package.json': '{"style":"css/b.css"}',
    'node_modules/@acme/two/css/b.css': '@source "../ui";',
    'node_modules/three/package.json':
      '{"exports":{"./*":"./wrong/*","./themes/*":{"default":"./css/*"}}}',
    'node_modules/three/css/app.css': '@source "../ui";',
    'node_modules/four/index.css': '@source "./ui";',
    'node_modules/five/app.css': '@source "./ui";',
    read: ['@acme/one', '@acme/two', 'three', 'four', 'five'].map(
      (name) => 'node_modules/' + name + '/ui/a.js',
    ),
    skip: ['src/ui/a.js'],
  },
  // Our own scripts name every component, so they are not read, and neither when they are named.
  own: {
    sheet: '@import "tailwindcss";',
    read: [
      'public/forma/styles/Tailwind-LICENSE.txt',
      'public/forma/mine.html',
      'public/src/a.html',
      'public/admin/a.html',
    ],
    skip: ['public/forma/src/index.js', 'public/forma/admin/a.js'],
  },
  ownNamed: {
    alone: true,
    sheet: `@source "../public/forma"; @source "../public/forma/src";
      @source "../node_modules/formafui"; @source "../node_modules/*/core/*.js";`,
    read: [
      'public/forma/styles/Tailwind-LICENSE.txt',
      'public/forma/mine.html',
      'node_modules/other/core/a.js',
    ],
    skip: ['public/forma/src/index.js', 'node_modules/formafui/core/a.js'],
  },
  names: {
    sheet: `@source "../it's"; @source '../a "b"'; @source "../pages/{1..2}/*.php";
      @source "../{app,lib,later}"; @source "../step{1..5..2}";`,
    read: [
      "it's/a.php",
      ...(windows ? [] : ['a "b"/a.php']),
      'pages/1/a.php',
      'pages/2/a.php',
      'app/deep/a.php',
      'lib/a.php',
      'step1/a.php',
      'step5/a.php',
    ],
    skip: ['pages/3/a.php', 'step2/a.php', 'other/a.php'],
  },
};
// Every way to write source().
for (const [index, sheet] of [
  '@import "tailwindcss/index.css" source("../pages");',
  '@import "tailwindcss/index" source(none); @source "../pages";',
  '@import "tailwindcss/theme.css"; @tailwind utilities source("../pages");',
  '@import "tailwindcss/theme.css"; @tailwind utilities source(none); @source "../pages";',
  '@import "./base.css" source("../pages");',
  '@import "./base.css" layer(x) source(none); @source "../pages";',
].entries())
  scans['source' + index] = {
    sheet,
    'src/base.css': '@import "tailwindcss";',
    read: ['pages/a.php'],
    skip: ['other/a.php'],
  };
async function checkScans() {
  // Tailwind itself has to find its stylesheet.
  mkdirSync(file('scan/node_modules'), { recursive: true });
  symlinkSync(
    resolve('node_modules/tailwindcss'),
    file('scan/node_modules/tailwindcss'),
    'junction',
  );
  for (const [name, { sheet, read, skip, links = {}, alone, ...sheets }] of Object.entries(scans)) {
    // Windows asks for a special right to make a link.
    if (windows && Object.keys(links).length) continue;
    const at = (path) => join('scan', name, path);
    write(at('src/site.css'), sheet);
    for (const [path, text] of Object.entries(sheets)) write(at(path), text);
    for (const [index, path] of read.entries())
      write(at(path), `<div data-fui="${kinds[index]}"></div>`);
    for (const path of skip) write(at(path), '<div data-fui="editor"></div>');
    for (const [path, target] of Object.entries(links)) {
      mkdirSync(dirname(file(at(path))), { recursive: true });
      symlinkSync(target, file(at(path)));
    }
    const wanted = [read.length, [...expand(kinds.slice(0, read.length))].sort()];
    const root = realpathSync(file(at('.')));
    const native = spawnSync(bin, ['check', '-i', 'src/site.css', '--json'], {
      ...options,
      cwd: root,
    });
    const report = JSON.parse(native.stdout);
    assert.deepEqual([report.files, report.components], wanted, 'fui: ' + name);
    if (alone) continue;
    // Tailwind scans the project next to the folders that are named, unless told otherwise.
    write(
      at('src/site.css'),
      sheet.replace(
        /^(?!@import "(?:tailwindcss|\.\/base))/,
        '@import "tailwindcss" source(none); ',
      ),
    );
    const auto = buildStyles({
      ...(await sources(join(root, 'src/site.css'), root)),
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
    ...(await sources(join(root, 'src/site.css'), root)),
    root,
    standalone: true,
    output: join(root, 'a.css'),
  });
  assert.equal(files, 3);
  // Naming the same folder from either side must include ignored and built templates.
  write('scan/project/.gitignore', 'index.php\n');
  write('scan/project/explicit.css', '@source "./";');
  write('scan/project/import.css', '@import "tailwindcss" source("./");');
  write('scan/project/automatic.css', '@import "tailwindcss";');
  const check = (cwd, input) => {
    const result = spawnSync(bin, ['check', '-i', input, '--json'], { ...options, cwd });
    assert.ifError(result.error);
    const { files, components } = JSON.parse(result.stdout);
    return { files, components };
  };
  const named = check(project, 'scan/project');
  assert.equal(named.files, 7);
  for (const input of ['.', 'explicit.css', 'import.css']) {
    assert.deepEqual(check(root, input), named);
    assert.deepEqual(check(project, join('scan/project', input)), named);
  }
  assert.equal(check(root, 'automatic.css').files, 1);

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

/** What a build does with the files that it finds in the folder of its output. */
function checkOutput() {
  write('output/page.html', dialog);
  const build = (input = 'output/page.html') => run(command(input, 'output/out'));
  const notices = 'output/out/forma-assets/THIRD-PARTY-NOTICES.md';
  build();
  const copied = readdirSync(file('output/out/forma-assets'), { recursive: true });
  assert.deepEqual(
    copied.filter((name) => name.endsWith('.woff2')),
    [],
  );
  const text = read(notices);
  // A new version brings new icons and notices.
  write(notices, 'The notices of an older version');
  build();
  assert.equal(read(notices), text);
  const forget = () => {
    for (const name of ['forma.min.css', 'forma.min.js']) rmSync(file('output/out/' + name));
  };
  // Git on Windows can change the line ends of a text.
  forget();
  write(notices, text.replaceAll('\n', '\r\n'));
  build();
  assert.equal(read(notices), text);
  forget();
  write(notices, 'My own notices');
  assert.match(run(command('output/page.html', 'output/out'), false), /Conflicting asset/);
  assert.equal(read(notices), 'My own notices');
  // The Tailwind import keeps a list of the assets that it wrote.
  const list = 'output/out/forma-assets/.fui-site.css.json';
  write(list, '{"generator":"formafui","assets":{}}');
  build();
  assert.equal(read(notices), text);

  // A build that was killed leaves a file. One that is still at work has a new one.
  for (const [name, age] of [
    ['.fui-old.tmp', 3600],
    ['forma-assets/src/.fui-old.tmp', 3600],
    ['.fui-new.tmp', 0],
  ]) {
    const time = Date.now() / 1000 - age;
    write('output/out/' + name, '');
    utimesSync(file('output/out/' + name), time, time);
  }
  build();
  assert.ok(!existsSync(file('output/out/.fui-old.tmp')));
  assert.ok(!existsSync(file('output/out/forma-assets/src/.fui-old.tmp')));
  assert.ok(existsSync(file('output/out/.fui-new.tmp')));

  // The last build wins, so two of them need a folder each.
  assert.doesNotMatch(build('./output/../output/page.html'), /other -i paths/);
  write('output/other.html', tabs);
  assert.match(build('output/other.html'), /output.out also had a build from other -i paths/);
  assert.doesNotMatch(build('output/other.html'), /other -i paths/);

  for (const name of ['site.css', 'site.JS']) {
    const wrong = run(command('output/page.html', 'output/' + name), false);
    assert.match(wrong, /-o takes a directory, such as output\. /);
    assert.ok(!existsSync(file('output/' + name)));
  }

  // One wrong path among several.
  const paths = ['-i', 'output/page.html', '-i', 'output/partails/**/*.html'];
  assert.match(run(['build', ...paths, '-o', 'output/some']), /Not found: output.partails/);
  const [absent] = JSON.parse(run(['check', '--json', ...paths])).diagnostics;
  assert.equal(absent.code, 'missing-source');
  assert.equal(absent.severity, 'warning');
}

/** `fui … | head` closes its end early. That is no fault, and keeps the exit code. */
async function checkPipes() {
  write('pipes/wrong.html', '<div data-fui="dailog"></div>\n'.repeat(5000));
  for (const [args, status] of [
    [['--help'], 0],
    [['skill'], 0],
    [['skill', '--json'], 0],
    [['check', '-i', 'pipes'], 1],
    [['check', '-i', 'pipes', '--json'], 1],
    [['build', '-i', 'pipes', '-o', 'pipes/out'], 0],
  ]) {
    const child = spawn(bin, args, options);
    let errors = '';
    child.stderr.on('data', (data) => (errors += data));
    child.stdout.destroy();
    const [code] = await once(child, 'close');
    assert.doesNotMatch(errors, /panicked/, args.join(' '));
    assert.equal(code, status, args.join(' '));
  }
}

/** A shell turns Ctrl+C off for what it starts with "&", as in "fui build … --watch & vite". */
async function checkInterrupt() {
  if (windows) return;
  write('interrupt/page.html', tabs);
  const args = [bin, ...command('interrupt', 'interrupt/out'), '--watch'];
  const shell = spawn('/bin/sh', ['-c', '"$0" "$@" & wait', ...args], {
    ...options,
    detached: true,
  });
  // The pipe closes when the last process that writes to it is gone.
  let closed = false;
  shell.once('close', () => (closed = true));
  try {
    let log = '';
    shell.stdout.on('data', (data) => (log += data));
    const until = async (test, message) => {
      const limit = Date.now() + patience;
      while (!test()) {
        assert.ok(Date.now() < limit, message + log);
        await sleep(50);
      }
    };
    await until(() => log.includes('Watching'), 'The watcher did not start. ');
    process.kill(-shell.pid, 'SIGINT');
    await until(() => closed, 'Ctrl+C left a watcher behind. ');
  } finally {
    if (!closed) process.kill(-shell.pid, 'SIGKILL');
  }
}

async function watch(input, verify) {
  const child = spawn(bin, [...command(input, 'live/public'), '--watch'], options);
  let log = '';
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (data) => (log += data));
  async function until(test) {
    const limit = Date.now() + patience;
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
  if (!windows) {
    // Replace a named link atomically, leaving the old target on disk.
    write('old/page.html', plain);
    write('new/page.html', dialog);
    mkdirSync(file('links'));
    symlinkSync('../old/page.html', file('links/page.html'));
    await watch('links/page.html', async (until) => {
      assert.match(read('live/public/forma.min.js'), staticOnly);
      symlinkSync('../new/page.html', file('links/next.html'));
      renameSync(file('links/next.html'), file('links/page.html'));
      await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
      write('new/page.html', tabs);
      await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
      assert.doesNotMatch(read('live/public/forma.min.js'), /dialogBehaviors/);
    });
  }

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

  // A typing mistake must not take the styles away from a site that has them.
  const before = read('live/public/forma.min.css');
  await watch('typos/*.html', async (until, log) => {
    assert.match(log(), /No templates matched/);
    assert.equal(read('live/public/forma.min.css'), before);
    write('typos/page.html', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
  });
  write('live/styles.css', '@source "./views/*.html";');
  write('live/views/home.html', tabs);
  await watch('live/styles.css', async (until, log) => {
    await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
    write('live/styles.css', '@source "./veiws/*.html";');
    await until(() => log().includes('No templates matched'));
    assert.match(read('live/public/forma.min.js'), /tabsBehaviors/);
  });

  await watch('future/nested', async (until, log) => {
    await until(() => log().includes('Source not found'));
    write('future/nested/index.html', dialog);
    await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
  });

  // A folder that nobody may read, such as the one of a database, does not stop what follows.
  if (!process.getuid?.()) return;
  write('shared/page.html', plain);
  write('shared/data/page.html', tabs);
  chmodSync(file('shared/data'), 0);
  try {
    assert.match(run(command('shared', 'shared-out')), /Cannot read .*data: /);
    assert.match(run(['check', '-i', 'shared']), /Cannot read it/);
    const seen = [];
    const { unreadable } = buildStyles({
      paths: [file('shared')],
      output: file('shared-out/tailwind.css'),
      onDirectory: (dir) => seen.push(dir),
    });
    assert.deepEqual(
      unreadable.map(({ path }) => path),
      [file('shared/data')],
    );
    assert.deepEqual(seen, [file('shared')], 'A watcher could not follow the other one');
    await watch('shared', async (until, log) => {
      assert.match(log(), /Cannot read .*data: /);
      write('shared/page.html', dialog);
      await until(() => read('live/public/forma.min.js').includes('dialogBehaviors'));
      chmodSync(file('shared/data'), 0o755);
      await until(() => read('live/public/forma.min.js').includes('tabsBehaviors'));
      assert.equal(log().match(/Cannot read/g).length, 1, 'It says so once');
    });
  } finally {
    chmodSync(file('shared/data'), 0o755);
  }
}

try {
  assert.match(run(['--version']), /^fui \d+\./);
  assert.match(run(['--help']), /fui build -i/);
  assert.match(run(['build', '-i', '-o', './public'], false), /Missing value/);
  write('component-downloads/page.html', '<main></main>');
  checkDownloads((names) => {
    run([...command('component-downloads/page.html', 'downloads'), '--include', names.join(',')]);
    return { css: read('downloads/forma.min.css'), js: read('downloads/forma.min.js') };
  });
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
  assert.doesNotMatch(
    js,
    /Object\.getOwnPropertyNames|performance\.getEntriesByType\("resource"\)/,
  );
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
  // Any button can show its tick, with data-done-tick, and then says a word that nobody sees.
  assert.match(css('out'), /data-tick/);
  assert.match(css('out'), /data-part=announcement\]\[data-for=copy\]/);
  assert.doesNotMatch(
    css('out'),
    /data-part=tip\]|data-placement=floating|data-typed|data-hide-below|--_bar-radius|--_none|--_frame-display|--_dropdown-wide/,
  );
  const baseline = [css('out'), read('out/forma.min.js')];
  write('views/a.html', plain + '\n<!-- <div data-fui="editor">old</div> -->');
  run(command('views/**/*.html', 'out'));
  assert.deepEqual([css('out'), read('out/forma.min.js')], baseline);
  write('views/a.html', plain);
  run([...command('views', 'out'), '-i', 'public/admin/index.php', '--include', 'dialog']);
  assert.match(read('out/forma.min.js'), /tabsBehaviors/);
  assert.match(read('out/forma.min.js'), /dialogBehaviors/);
  // The host can create these parts after the page arrives, without a template naming them.
  for (const host of ['composer', 'editor', 'input-group', 'segmented', 'sidebar', 'tooltip']) {
    run([...command('views', 'out'), '--include', host]);
    assert.match(css('out'), /\[data-part=tip\]/, host);
  }
  run([...command('views', 'out'), '--include', 'date-picker,chart,table-frame,gallery']);
  const generated = css('out');
  // The sticky column, unlike a bare button, needs an RTL rule.
  assert.ok(generated.includes(':dir(rtl)'));
  for (const selector of ['data-typed', 'data-placement=floating', 'data-hide-below', 'data-away'])
    assert.ok(generated.includes(selector), selector);
  for (const property of ['--_bar-radius', '--_stroke', '--_frame-bar', '--_none'])
    assert.ok(generated.includes('@property ' + property), property);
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
  assert.match(css('out'), /\[data-tick\]/);
  assert.match(css('out'), /\[data-part=tip\]/);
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
  await checkScans();
  checkOutput();
  await checkPipes();
  await checkInterrupt();
  await watchSources();
  console.log(
    'Verified native builds, isolated scopes, assets, safe writes, command forwarding and live updates.',
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
