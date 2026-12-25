import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { releaseBinary } from './cli-environment.mjs';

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
      timeout: 10000,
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

try {
  const info = json(['info']);
  assert.equal(info.schemaVersion, 1);
  assert.equal(info.buildId, catalog.buildId);
  assert.equal(info.version, catalog.version);
  for (const command of ['', 'check', 'skill', 'docs', 'search', 'info', 'build']) {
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
    ['modal', 'dialog'],
    ['notification', 'toast'],
    ['searchable select', 'select', 'searchable-list'],
    ['save dialog', 'dialog', 'closes-after-saving'],
    ['react save form dialog', 'dialog', 'closes-after-saving'],
    ['form dialog', 'dialog', 'closes-after-saving'],
  ]) {
    const first = json(['search', query]).results[0];
    assert.equal(first?.id, id, query);
    if (example) assert.equal(first.examples[0]?.id, example, query);
  }
  assert.equal(json(['search', 'aabsnook']).results.length, 0);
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
  const moduleDir = join(dir, 'node_modules/@forma-ui/core');
  mkdirSync(moduleDir, { recursive: true });
  writeFileSync(
    join(moduleDir, 'package.json'),
    // The first four preview packages used the same base version.
    JSON.stringify({
      name: '@forma-ui/core',
      version: info.version === '0.1.0' ? '0.1.0-preview.4' : '0.1.0',
    }),
  );
  const mismatch = json(['info']);
  assert.deepEqual(mismatch.mismatches, ['@forma-ui/core']);
  writeFileSync(
    join(moduleDir, 'package.json'),
    JSON.stringify({ name: '@forma-ui/core', version: info.version }),
  );
  assert.deepEqual(json(['info']).mismatches, []);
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
    writeFileSync(join(dir, path), 'My custom skill');
    assert.equal(json(args, { status: 2 }).ok, false);
    assert.equal(readFileSync(join(dir, path), 'utf8'), 'My custom skill');
  }
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), 'Existing project guidance');
  const nested = join(dir, 'nested');
  mkdirSync(nested);
  symlinkSync(moduleDir, join(nested, '.agents'), 'junction');
  assert.equal(json(['skill', 'install'], { cwd: nested, status: 2 }).ok, false);
  assert.deepEqual(readdirSync(moduleDir), ['package.json']);
  console.log(
    'Verified offline discovery, exact examples, package forwarding and opt-in skill installation.',
  );
} finally {
  rmSync(dir, { force: true, recursive: true });
}
