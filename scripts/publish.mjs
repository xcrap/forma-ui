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

/** Installs it as everybody does, in an empty folder, and asks fui for its version. */
async function install(...what) {
  const place = await mkdtemp(join(tmpdir(), 'formafui-'));
  try {
    const cache = join(place, 'cache');
    run('npm', [
      'install',
      '--prefix',
      place,
      '--cache',
      cache,
      '--no-audit',
      '--no-fund',
      ...what,
    ]);
    const said = execFileSync(join(place, 'node_modules/.bin/fui'), ['--version'], {
      encoding: 'utf8',
    });
    assert.equal(said.trim(), 'fui ' + version);
  } finally {
    await rm(place, { recursive: true, force: true });
  }
}
if (only) {
  const system = { linux: 'linux', darwin: 'macos', win32: 'windows' }[process.platform];
  const here = [`formafui-${system}-${process.arch}`, 'formafui'];
  await install(...here.map((name) => join(release, fileOf(name))));
  console.log('Everything is ready for npm. Nothing was published.');
} else {
  // npm takes some minutes until it gives a new version to everybody.
  for (const end = Date.now() + 30 * 60_000; ; await wait(20_000)) {
    try {
      await install('formafui@' + version);
      break;
    } catch (error) {
      if (Date.now() > end) throw error;
    }
  }
  console.log(`formafui ${version} is on npm`);
}
