import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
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
  await watchSources();
  console.log(
    'Verified native builds, isolated scopes, assets, safe writes, command forwarding and live updates.',
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
