import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmod,
  copyFile,
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceId } from './cli-environment.mjs';

// Run after the catalog build. Work in a fresh directory so an older ZIP can never
// contribute a file that has since been removed from the library.
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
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

const pkg = await readManifest(join(root, 'packages'));
assert.equal(pkg.name, 'formafui');
assert.equal(pkg.version, version, 'formafui must match the workspace version');
function entryFiles(value) {
  if (typeof value === 'string') return value.includes('*') ? [] : [value.replace(/^\.\//, '')];
  return Object.values(value ?? {}).flatMap(entryFiles);
}
const required = ['README.md', 'LICENSE', ...entryFiles(pkg.exports), ...entryFiles(pkg.bin)];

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
  const catalog = JSON.parse(await readFile(join(dist, 'forma-ui-catalog.json'), 'utf8'));
  assert.equal(catalog.version, version);

  // The fui programs that bun run pack:cli has made, each in a package of its own. The library
  // names only these, so an install never asks npm for a package that is not there.
  const programs = [];
  const sources = sourceId();
  const built = join(root, 'cli/target/artifacts');
  for (const file of await readdir(built).catch(() => [])) {
    if (!/^formafui-.*\.tgz$/.test(file)) continue;
    const text = execFileSync('tar', ['-xOf', join(built, file), 'package/package.json']);
    const program = JSON.parse(text);
    if (program.version !== version) continue;
    assert.equal(
      program.formaBuild,
      sources,
      file + ' is from other sources. Run bun run build:cli and bun run pack:cli again.',
    );
    await copyFile(join(built, file), join(staging, file));
    programs.push({ name: program.name, file });
  }

  // The same package twice: first the files it takes, then with the programs in its manifest.
  const pack = (cwd, to) => {
    const args = ['pack', '--json', '--ignore-scripts', '--pack-destination', to];
    return JSON.parse(execFileSync('npm', args, { cwd, encoding: 'utf8' }))[0];
  };
  const work = join(staging, 'work');
  await mkdir(work);
  const plain = pack(join(root, 'packages'), work);
  execFileSync('tar', ['-xf', join(work, plain.filename), '-C', work]);
  // The ready-made files for a page without a build step, as in the ZIP.
  await cp(join(dist, 'forma'), join(work, 'package/forma'), { recursive: true });
  const manifest = join(work, 'package/package.json');
  const optionalDependencies = Object.fromEntries(programs.map(({ name }) => [name, version]));
  await writeFile(
    manifest,
    JSON.stringify({ ...pkg, files: [...pkg.files, 'forma'], optionalDependencies }, null, 2) +
      '\n',
  );
  const library = pack(join(work, 'package'), staging);
  const paths = (list) => list.files.map(({ path }) => path).sort();
  assert.deepEqual(
    paths(library).filter((path) => !path.startsWith('forma/')),
    paths(plain),
  );
  for (const path of [...required, 'forma/styles/index.css', 'forma/src/index.js'])
    assert.ok(
      library.files.some((file) => file.path === path && file.size),
      'formafui/' + path,
    );
  await rm(work, { recursive: true });

  const zip = 'forma-ui-standalone-' + version + '.zip';
  execFileSync('zip', ['-q', '-X', '-r', join(staging, zip), 'forma'], { cwd: dist });
  // Keep the downloadable reference complete and separate from the browser runtime.
  const docs = 'forma-ui-docs-' + version + '.zip';
  const examples = catalog.components.flatMap(({ id, examples }) =>
    examples
      .filter((example) => example.id !== 'default')
      .map((example) => 'components/' + id + '/' + example.id + '.md'),
  );
  // Whatever the index leads to: the guides, the components and the patterns.
  const index = await readFile(join(dist, 'llms.txt'), 'utf8');
  const pages = Array.from(index.matchAll(/\]\(\.\/([\w/-]+\.md)\)/g), ([, name]) => name);
  const reference = ['llms.txt', 'forma-ui-catalog.json', 'forma/LICENSE', ...pages, ...examples];
  for (const name of ['guides/installation.md', 'components/button.md', 'patterns/sign-in.md'])
    assert.ok(reference.includes(name), 'The docs ZIP has ' + name);
  execFileSync('zip', ['-q', '-X', '-MM', join(staging, docs), '-@'], {
    cwd: dist,
    input: reference.join('\n') + '\n',
  });
  const artifacts = [library.filename, ...programs.map(({ file }) => file), zip, docs].sort();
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
  console.log(
    'fui comes along for: ' + (programs.map(({ name }) => name.slice(9)).join(', ') || 'nobody'),
  );
} finally {
  await rm(staging, { recursive: true, force: true });
}
