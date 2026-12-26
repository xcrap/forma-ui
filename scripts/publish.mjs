/*
  Puts what `bun run pack:release` has made on npm: the programs first, then formafui, which names
  them. What is there already is left out, so a run that stopped halfway can start again.
  With --try it publishes nothing.
*/
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const only = process.argv.includes('--try');
const { version } = JSON.parse(await readFile('packages/package.json', 'utf8'));
const release = resolve('dist/release');
const systems = ['linux-x64', 'windows-x64', 'macos-x64', 'macos-arm64'];
const names = [...systems.map((system) => 'formafui-' + system), 'formafui'];
const fileOf = (name) => `${name}-${version}.tgz`;

// Nobody can take a version back. So everything has to be here before the first one goes out.
const packed = (await readdir(release)).filter((file) => /^formafui.*\.tgz$/.test(file));
assert.deepEqual(
  packed.sort(),
  names.map(fileOf).sort(),
  'One package for each system, and formafui',
);
const log = await readFile('CHANGELOG.md', 'utf8');
assert.match(
  log,
  new RegExp(`^## ${version.replaceAll('.', '\\.')} \\(`, 'm'),
  'The changelog has ' + version,
);

async function isThere(name) {
  const { status } = await fetch(`https://registry.npmjs.org/${name}/${version}`);
  assert.ok(status === 200 || status === 404, `npm answers ${status} for ${name}`);
  return status === 200;
}
const run = (command, args, options) =>
  execFileSync(command, args, { stdio: 'inherit', ...options });

for (const name of names) {
  if (await isThere(name)) console.log(`${name} ${version} is on npm already`);
  else if (only) console.log(`${name} ${version} would go to npm now`);
  else run('npm', ['publish', './' + fileOf(name), '--access', 'public'], { cwd: release });
}

// npm takes some minutes before it gives a new package to anybody. Then install it as everybody does.
if (!only)
  for (const end = Date.now() + 30 * 60_000; ; await wait(15_000)) {
    if ((await Promise.all(names.map(isThere))).every(Boolean)) break;
    assert.ok(Date.now() < end, 'npm still does not give out ' + version);
  }
const system = { linux: 'linux', darwin: 'macos', win32: 'windows' }[process.platform];
const here = ['formafui-' + system + '-' + process.arch, 'formafui'];
const what = only ? here.map((name) => join(release, fileOf(name))) : ['formafui@' + version];
const place = await mkdtemp(join(tmpdir(), 'formafui-'));
try {
  run('npm', ['install', '--prefix', place, '--no-audit', '--no-fund', ...what]);
  const said = execFileSync(join(place, 'node_modules/.bin/fui'), ['--version'], {
    encoding: 'utf8',
  });
  assert.equal(said.trim(), 'fui ' + version);
} finally {
  await rm(place, { recursive: true, force: true });
}
console.log(
  only ? 'Everything is ready for npm. Nothing was published.' : `formafui ${version} is on npm`,
);
