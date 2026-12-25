import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, lstat, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Run after the catalog build. Work in a fresh directory so an older ZIP can never
// contribute a file that has since been removed from the library.
const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const output = join(dist, 'release');
const readManifest = async (dir) => JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
const { version } = await readManifest(root);
assert.match(version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/);

if (process.env.GITHUB_REF_TYPE === 'tag')
  assert.equal(
    process.env.GITHUB_REF_NAME,
    'v' + version,
    'Tag must match the complete package version',
  );

const names = ['core', 'react', 'tailwind'];
const required = new Map();
function entryFiles(value) {
  if (typeof value === 'string') return value.includes('*') ? [] : [value.replace(/^\.\//, '')];
  return Object.values(value ?? {}).flatMap(entryFiles);
}
for (const name of names) {
  const pkg = await readManifest(join(root, 'packages', name));
  assert.equal(pkg.name, '@forma-ui/' + name);
  assert.equal(pkg.version, version, pkg.name + ' must match the workspace version');
  required.set(pkg.name, [
    'README.md',
    'LICENSE',
    ...entryFiles(pkg.exports),
    ...entryFiles(pkg.bin),
  ]);
  for (const [dependency, target] of Object.entries(pkg.dependencies ?? {})) {
    if (dependency.startsWith('@forma-ui/'))
      assert.equal(target, version, pkg.name + ' must depend on ' + dependency + '@' + version);
  }
}

for (const dir of [dist, join(dist, 'forma')]) {
  assert.ok((await lstat(dir)).isDirectory(), 'Expected a directory at ' + dir);
}
const files = await readdir(join(dist, 'forma'), { recursive: true, withFileTypes: true });
assert.ok(
  files.every((file) => file.isDirectory() || file.isFile()),
  'Unexpected file in forma/',
);
for (const name of ['LICENSE', 'THIRD-PARTY-NOTICES.md', 'src/index.js', 'styles/index.css']) {
  assert.ok((await lstat(join(dist, 'forma', name))).size > 0, 'Empty ' + name);
}

const staging = await mkdtemp(join(dist, '.release-'));
try {
  const args = ['pack', '--json', '--pack-destination', staging];
  for (const name of names) args.push('--workspace', '@forma-ui/' + name);
  const packages = JSON.parse(execFileSync('npm', args, { cwd: root, encoding: 'utf8' }));
  assert.equal(packages.length, names.length);
  for (const pkg of packages) {
    for (const path of required.get(pkg.name)) {
      assert.ok(
        pkg.files.some((file) => file.path === path && file.size),
        pkg.name + '/' + path,
      );
    }
  }

  const zip = 'forma-ui-standalone-' + version + '.zip';
  execFileSync('zip', ['-q', '-X', '-r', join(staging, zip), 'forma'], { cwd: dist });
  // Keep the downloadable reference complete and separate from the browser runtime.
  const docs = 'forma-ui-docs-' + version + '.zip';
  const catalog = JSON.parse(await readFile(join(dist, 'forma-ui-catalog.json'), 'utf8'));
  assert.equal(catalog.version, version);
  const pages = catalog.components.flatMap(({ id, examples }) =>
    examples.map(
      ({ id: example }) =>
        'components/' + id + (example === 'default' ? '' : '/' + example) + '.md',
    ),
  );
  const reference = [
    'llms.txt',
    'forma-ui-catalog.json',
    'skills/forma-ui/SKILL.md',
    'forma/LICENSE',
    ...pages,
  ];
  execFileSync('zip', ['-q', '-X', '-MM', join(staging, docs), '-@'], {
    cwd: dist,
    input: reference.join('\n') + '\n',
  });
  const artifacts = [...names.map((name) => `forma-ui-${name}-${version}.tgz`), zip, docs].sort();
  assert.deepEqual((await readdir(staging)).sort(), artifacts);
  let sums = '';
  for (const name of artifacts) {
    const bytes = await readFile(join(staging, name));
    sums += createHash('sha256').update(bytes).digest('hex') + '  ' + name + '\n';
  }
  await writeFile(join(staging, 'SHA256SUMS'), sums);
  await chmod(staging, 0o755);
  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
  console.log('Created dist/release/SHA256SUMS and the following files:\n' + sums);
} finally {
  await rm(staging, { recursive: true, force: true });
}
