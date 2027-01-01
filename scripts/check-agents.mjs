import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { guideIds } from '../catalog/addresses.ts';
import { catalogData } from './catalog-data.mjs';
import { releaseBinary } from './cli-environment.mjs';
import { guidePages } from './guide-pages.mjs';
import { checkMcp } from './check-mcp.mjs';
import { patience } from './patience.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const dir = mkdtempSync(join(tmpdir(), 'forma agent '));
const bin = releaseBinary();
const proxy = resolve('packages/tailwind/cli.mjs');
const catalog = JSON.parse(gunzipSync(readFileSync('cli/generated/catalog.json.gz')));
const skill = readFileSync('skills/forma-ui/SKILL.md', 'utf8');

function run(args, { status = 0, viaPackage = false, cwd = dir } = {}) {
  const result = spawnSync(
    viaPackage ? process.execPath : bin,
    viaPackage ? [proxy, ...args] : args,
    {
      cwd,
      encoding: 'utf8',
      timeout: patience,
      env: { ...process.env, PATH: [resolve('node_modules/.bin'), dirname(bin)].join(delimiter) },
    },
  );
  assert.equal(
    result.status,
    status,
    args.join(' ') + '\n' + result.stderr + result.stdout.slice(0, 200),
  );
  return result.stdout;
}
const json = (args, options) => JSON.parse(run([...args, '--json'], options));
// The lists that the site uses.
const data = await catalogData({ agent: true });

/** Every name in the reference, and every word for a guide, leads to all that it belongs to. */
async function checkNames() {
  const { attributeOwners, entries, propsIn, reference, styling, themeVariables } = data;
  const owners = new Map(
    Object.entries(attributeOwners).map(([name, ids]) => [name, ids.map((id) => id.split('?')[0])]),
  );
  const add = (name, id) => owners.set(name, [...(owners.get(name) ?? []), id]);
  for (const [id, variables] of Object.entries(styling))
    for (const { name } of variables) add(name, id);
  for (const name of themeVariables) add('--fui-' + name, 'tokens');
  for (const { id } of catalog.guides) {
    const places = Object.keys(data.guideSections[id] ?? {}).map((part) => id + '?section=' + part);
    for (const place of [id, ...places])
      // "to" alone asks for nothing.
      for (const word of data.searchWords[place]?.split(' ') ?? [])
        if (word !== 'to') add(word, id);
  }
  for (const { id, api } of entries)
    for (const { react } of api ?? reference[id])
      for (const { name } of propsIn(react)) add(name, id);
  assert.ok(owners.size > 1200, 'The names were found: ' + owners.size);

  const waiting = [...owners];
  const ask = promisify(execFile);
  async function asking() {
    for (let next = waiting.pop(); next; next = waiting.pop()) {
      const [name, ids] = next;
      const { stdout } = await ask(bin, ['search', name, '--json'], { cwd: dir });
      const found = JSON.parse(stdout).results.map(({ id }) => id);
      assert.ok(
        ids.every((id) => found.includes(id)),
        `${name} is in ${ids}, not only in ${found}`,
      );
      // "summary" is a word for other things too. Nobody means one with pageSizes or data-format.
      if (/^(data-|fui:|--fui-)|[A-Z]|\[\]/.test(name))
        assert.ok(ids.includes(found[0]), `${name} finds ${found[0]} before ${ids}`);
    }
  }
  // The full check shares this machine with several browser suites.
  const workers = Number(process.env.FUI_CHECK_WORKERS ?? availableParallelism());
  assert.ok(Number.isInteger(workers) && workers > 0, 'Expected a positive worker count');
  await Promise.all(Array.from({ length: Math.min(workers, availableParallelism()) }, asking));
}

try {
  checkMcp(bin, catalog);
  await checkNames();
  const info = json(['info']);
  assert.equal(info.schemaVersion, 1);
  assert.equal(info.buildId, catalog.buildId);
  assert.equal(info.version, catalog.version);
  for (const command of ['', 'check', 'skill', 'docs', 'search', 'info', 'build', 'mcp']) {
    const prefix = command ? [command] : [];
    const help = run([...prefix, '--help']).trimEnd();
    for (const args of [
      ['--help', '--json'],
      ['--json', '-h'],
    ]) {
      for (const viaPackage of [false, true]) {
        assert.deepEqual(JSON.parse(run([...prefix, ...args], { viaPackage })), {
          schemaVersion: 1,
          help,
        });
      }
    }
  }
  assert.equal(info.componentCount, catalog.components.length);
  assert.equal(
    info.exampleCount,
    catalog.components.reduce((n, entry) => n + entry.examples.length, 0),
  );
  for (const [query, id, example] of [
    ['confirm delete', 'alert-dialog'],
    ['add a confirmation before deleting an article', 'alert-dialog'],
    ['hold to delete', 'hold-button'],
    ['countdown', 'timer'],
    ['dynamic island', 'live-activity'],
    ['thermostat', 'knob'],
    ['timetable', 'week-planner'],
    ['streaming answer', 'work-steps'],
    ['table of contents', 'contents-rail'],
    ['speedometer', 'dial'],
    ['swipe to delete', 'swipe-list'],
    ['animated counter', 'rolling-number'],
    ['modal', 'dialog'],
    ['notification', 'toast'],
    ['searchable select', 'select', 'searchable-list'],
    ['save dialog', 'dialog', 'closes-after-saving'],
    ['react save form dialog', 'dialog', 'closes-after-saving'],
    ['form dialog', 'dialog', 'closes-after-saving'],
    // A short word is only the whole word: "stat" is not "status".
    ['tab bar', 'tabs'],
    ['stat card', 'stat'],
    ['tag input', 'tags-input'],
    ['sign a contract', 'signature'],
    ['one time code', 'otp-input'],
    ['collapsible', 'accordion'],
    ['sign in', 'sign-in'],
    ['login form', 'sign-in'],
    ['photo form', 'photo-form'],
    ['dark mode', 'theming', 'modes'],
    ['nav', 'navbar'],
    ['range slider', 'slider', 'price-range'],
    ['disabled slider', 'slider', 'disabled-range'],
    // A name is followed to an example that shows it, also as it stands in the code.
    ['pageSizes', 'pagination', 'large-result-list'],
    ['data-format="iso"', 'date-picker', 'year-first'],
    ['var(--fui-gallery-gap)', 'gallery'],
    ['data-icon', 'icon'],
    ['data-look', 'theming', 'default'],
    ['data-theme', 'theming'],
    ['data-density', 'theming'],
    // A task comes before what a guide says of it.
    ['form validation', 'field', 'validation-message'],
  ]) {
    const first = json(['search', query]).results[0];
    assert.equal(first?.id, id, query);
    if (example) assert.equal(first.examples[0]?.id, example, query);
  }
  assert.equal(json(['search', 'aabsnook']).results.length, 0);
  // Every page of the site that explains something is here as the same text.
  const { pages, files } = await guidePages();
  // A dev server that runs while the library is updated draws the pages with the new one.
  assert.ok(
    files.some((file) => file.replaceAll('\\', '/').endsWith('/packages/core/src/behaviors.js')),
    'The library is read again for the pages',
  );
  assert.ok(guideIds.every((id) => Object.hasOwn(pages, id)));
  for (const id of Object.keys(pages)) {
    const { name, description } = data.guides.find((guide) => guide.id === id);
    const guide = json(['docs', id]);
    assert.equal(guide.name, name);
    assert.equal(guide.category, 'Guide');
    assert.equal(guide.url, data.addressOf(id));
    const shown = run(['docs', id]);
    assert.ok(shown.includes(description) && shown.includes(guide.text.trimEnd()), id);
    for (const [, heading] of id === 'guides' ? [] : pages[id].matchAll(/<h2[^>]*>([^<]+)</g))
      assert.ok(guide.text.includes(heading), id + ' has ' + heading);
    // Its links lead to the site, from wherever it is read.
    assert.doesNotMatch(guide.text, /\]\([/.]/, id);
    for (const query of [id, name]) assert.equal(json(['search', query]).results[0].id, id, query);
    for (const [section, title] of Object.entries(data.guideSections[id] ?? {})) {
      const urls = json(['search', title]).results.map(({ url }) => url);
      const own = [guide.url, data.addressOf(id + '?section=' + section)];
      assert.ok(
        urls.some((url) => own.includes(url)),
        title + ' is in ' + id,
      );
    }
    if (!guide.examples.length)
      assert.match(json(['docs', id, '--format', 'react'], { status: 2 }).error, /Run fui docs/);
    assert.ok(json(['docs', 'guides']).text.includes(id === 'guides' ? '' : 'fui docs ' + id));
  }
  // The patterns are whole parts of a page. They are only written in React.
  assert.ok(catalog.patterns.length > 0);
  for (const { id, examples } of catalog.patterns) {
    assert.equal(json(['search', id]).results[0].id, id);
    const [{ react, notes, guidance }] = examples;
    const pattern = json(['docs', id]);
    assert.equal(pattern.format, 'react');
    assert.equal(pattern.code, react);
    assert.deepEqual(pattern.notes, [...notes, ...guidance.react]);
    assert.equal(run(['docs', id, '--code']), react);
    assert.match(json(['docs', id, '--format', 'html'], { status: 2 }).error, /--format react/);
  }
  const forms = json(['search', 'form']).results.map(({ id }) => id);
  assert.ok(forms.includes('field') && !forms.includes('toggle'), 'form is not formatting');
  for (const [asked, meant] of [
    ['modal', 'dialog'],
    ['dilog', 'dialog'],
    ['stak', 'stack'],
    ['htmx', 'server-html'],
  ])
    assert.match(json(['docs', asked], { status: 2 }).error, new RegExp(`fui docs ${meant}\\?`));
  assert.match(json(['docs', 'data-format'], { status: 2 }).error, /Run fui search data-format/);
  for (const [name, id, section, example] of [
    ['Stack', 'stack', 'stack', 'default'],
    ['Cluster', 'stack', 'cluster', 'cluster'],
    ['Theme', 'theming', 'looks', 'default'],
    ['useAppearance', 'theming', 'modes', 'modes'],
    ['Words', 'control', 'words', 'default'],
    ['useWords', 'control', 'words', 'default'],
  ]) {
    const first = json(['search', name]).results[0];
    assert.equal(first?.id, id, name);
    assert.equal(first.category, 'Guide');
    assert.equal(first.url, '/guides/' + id + '/#' + section);
    assert.equal(first.examples[0].id, example);
    const args = ['docs', id, ...(example === 'default' ? [] : ['--example', example])];
    assert.ok(run(['search', name]).includes('fui ' + args.join(' ')));
    const guide = json(['docs', name, '--format', 'react']);
    assert.equal(guide.example.url, first.url);
    assert.ok(guide.exports.includes(name));
    assert.ok(guide.description.includes(name));
    assert.equal(guide.code, run([...args, '--format', 'react', '--code']));
  }
  const articleCard = json(['search', 'article card']).results[0];
  assert.equal(articleCard.id, 'card');
  assert.equal(articleCard.nameOnly, true);
  assert.deepEqual(articleCard.examples, []);
  assert.match(run(['docs', 'card']), /omit the script/);
  assert.match(run(['search', 'confirm', 'delete']), /fui docs alert-dialog/);
  assert.equal(run(['search', '--', '--fui-gallery-gap']), run(['search', '--fui-gallery-gap']));

  for (const [id, format, example] of [
    ['alert-dialog', 'html'],
    ['dialog', 'react', 'closes-after-saving'],
    ['toast', 'tailwind'],
    ['toast', 'html', 'progress-and-result'],
    ['number-input', 'tailwind'],
  ]) {
    const args = ['docs', id, '--format', format, ...(example ? ['--example', example] : [])];
    const entry = catalog.components.find((row) => row.id === id);
    const ex = entry.examples.find((item) => item.id === (example || 'default'));
    const docs = json(args);
    assert.equal(docs.buildId, info.buildId);
    assert.equal(docs.code, ex[format]);
    assert.deepEqual(docs.api, entry.api);
    assert.deepEqual(docs.notes, [...ex.notes, ...ex.guidance[format]]);
    assert.equal(run([...args, '--code']), docs.code);
    assert.ok(!docs.examples.some((item) => item.code || item.html || item.react));
  }
  for (const args of [
    ['docs', 'unknown'],
    ['docs', 'dialog', '--format', 'foo'],
    ['docs', 'dialog', '--example', 'bogus'],
    ['search'],
    ['info', '--install'],
    ['skill', 'install', '--force'],
  ]) {
    const response = json(args, { status: 2 });
    assert.equal(response.ok, false);
    assert.ok(response.error);
  }
  assert.equal(run(['skill']), skill);
  assert.deepEqual(readdirSync(dir), [], 'Lookup commands must never write to the project');

  writeFileSync(join(dir, 'AGENTS.md'), 'Existing project guidance');
  writeFileSync(join(dir, 'post.php'), run(['docs', 'alert-dialog', '--code']));
  const moduleDir = join(dir, 'node_modules/formafui');
  mkdirSync(moduleDir, { recursive: true });
  writeFileSync(
    join(moduleDir, 'package.json'),
    // The first four preview packages used the same base version.
    JSON.stringify({
      name: 'formafui',
      version: info.version === '0.1.0' ? '0.1.0-preview.4' : '0.1.0',
    }),
  );
  const mismatch = json(['info']);
  assert.deepEqual(mismatch.mismatches, ['formafui']);
  // An older fui on the PATH must not work for a newer project without a word.
  const inside = join(dir, 'views/deep');
  mkdirSync(inside, { recursive: true });
  for (const [args, told] of [
    [['build', '-i', dir + '/post.php', '-o', dir + '/public'], true],
    [['check', '-i', dir + '/post.php'], true],
    [['docs', 'card'], true],
    [['check', '-i', dir + '/post.php', '--json'], false],
    [['docs', '--help'], false],
  ]) {
    const { stdout, stderr } = spawnSync(bin, args, { cwd: inside, encoding: 'utf8' });
    const name = args.join(' ');
    assert.ok(!stdout.includes('bunx fui here'), name);
    assert.equal(stderr.trim().split('\n').length, 1, name);
    assert.equal(stderr.includes('Use bunx fui here'), told, name);
    if (told)
      for (const version of [info.version, mismatch.packages.formafui])
        assert.ok(
          stderr.includes('formafui ' + version) || stderr.includes('fui ' + version),
          name,
        );
  }
  writeFileSync(
    join(moduleDir, 'package.json'),
    JSON.stringify({ name: 'formafui', version: info.version }),
  );
  assert.deepEqual(json(['info']).mismatches, []);
  assert.equal(spawnSync(bin, ['docs', 'card'], { cwd: inside, encoding: 'utf8' }).stderr, '');
  for (const args of [
    ['docs', 'alert-dialog'],
    ['search', 'confirm delete'],
    ['info'],
    ['check', '-i', 'post.php'],
    ['skill'],
  ]) {
    assert.deepEqual(json(args, { viaPackage: true }), json(args));
  }
  assert.equal(json(['docs', 'unknown'], { viaPackage: true, status: 2 }).ok, false);
  for (const [flag, path] of [
    [[], '.agents/skills/forma-ui/SKILL.md'],
    [['--claude'], '.claude/skills/forma-ui/SKILL.md'],
  ]) {
    const args = ['skill', 'install', ...flag];
    const installed = json(args, { viaPackage: true });
    assert.equal(installed.path, path);
    assert.equal(installed.created, true);
    assert.equal(readFileSync(join(dir, path), 'utf8'), skill);
    assert.equal(json(args).created, false);
    if (process.platform !== 'win32') assert.equal(statSync(join(dir, path)).mode & 0o777, 0o644);
    // A skill that nobody has edited goes along with a new version. Its last line is the
    // FNV-1a hash of the text before it.
    const text = '# Forma UI\n\nThe text of an older version.\n';
    let hash = 0xcbf29ce484222325n;
    for (const byte of Buffer.from(text))
      hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
    const older = `${text}\n<!-- fui ${hash.toString(16).padStart(16, '0')} -->\n`;
    writeFileSync(join(dir, path), older.replaceAll('\n', '\r\n'));
    const { created, updated } = json(args);
    assert.deepEqual([created, updated], [false, true]);
    assert.equal(readFileSync(join(dir, path), 'utf8'), skill);
    writeFileSync(join(dir, path), skill.replace('Forma', 'My'));
    assert.equal(json(args, { status: 2 }).ok, false);
    writeFileSync(join(dir, path), 'My custom skill');
    assert.equal(json(args, { status: 2 }).ok, false);
    assert.equal(readFileSync(join(dir, path), 'utf8'), 'My custom skill');
  }
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), 'Existing project guidance');
  const nested = join(dir, 'nested');
  mkdirSync(nested);
  symlinkSync(moduleDir, join(nested, '.agents'), 'junction');
  const linked = json(['skill', 'install'], { cwd: nested, status: 2 });
  assert.equal(linked.ok, false);
  assert.match(linked.error, /\.agents is a link/);
  assert.deepEqual(readdirSync(moduleDir), ['package.json']);
  console.log(
    'Verified offline discovery, exact examples, package forwarding and opt-in skill installation.',
  );
} finally {
  rmSync(dir, { force: true, recursive: true });
}
