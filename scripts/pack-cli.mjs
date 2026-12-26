import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cliTarget,
  rustEnv,
  rustHost,
  notices as coreNotices,
  releaseBinary,
  sourceId,
} from './cli-environment.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const { version } = JSON.parse(await readFile('package.json', 'utf8'));

// The names of npm for the systems, and for the C library of Linux.
const systems = {
  'macos-arm64': { os: ['darwin'], cpu: ['arm64'] },
  'macos-x64': { os: ['darwin'], cpu: ['x64'] },
  'linux-x64': { os: ['linux'], cpu: ['x64'], libc: ['glibc'] },
  'windows-x64': { os: ['win32'], cpu: ['x64'] },
};
const targets = {
  'aarch64-apple-darwin': 'macos-arm64',
  'x86_64-apple-darwin': 'macos-x64',
  'x86_64-unknown-linux-gnu': 'linux-x64',
  'x86_64-pc-windows-msvc': 'windows-x64',
};
const target = cliTarget || rustHost();
const platform = targets[target];
assert.ok(platform, 'Unsupported CLI release target: ' + target);
if (process.env.FUI_PLATFORM) assert.equal(platform, process.env.FUI_PLATFORM);

const windows = platform === 'windows-x64';
const binary = releaseBinary();
const executable = basename(binary);
const name = `fui-${version}-${platform}` + (windows ? '.zip' : '.tar.gz');
const program = await readFile(binary);
assert.ok(!program.includes(homedir()), 'The program names the home folder of who built it');
// Read the exact locked crates used on this platform, including their license texts.
async function rustNotices() {
  const { packages } = JSON.parse(
    execFileSync(
      process.env.CARGO || 'cargo',
      [
        'metadata',
        '--locked',
        '--format-version',
        '1',
        '--manifest-path',
        'cli/Cargo.toml',
        '--filter-platform',
        target,
      ],
      { encoding: 'utf8', env: rustEnv, maxBuffer: 8 * 1024 * 1024 },
    ),
  );
  const notices = [];
  for (const pkg of packages) {
    if (!pkg.source) continue;
    const directory = dirname(pkg.manifest_path);
    const files = (await readdir(directory))
      .filter((file) => /^(license([-.].+)?|copyright|notice)$/i.test(file))
      .sort();
    notices.push(`${pkg.name} ${pkg.version} (${pkg.license})\n${pkg.repository}`);
    // Both Apple framework crates refer to the license in the upstream workspace.
    // Pin it to the revision recorded in each crate. Recheck on a dependency update.
    if (!files.length) {
      if (
        !['objc2-core-services', 'objc2-core-foundation'].includes(pkg.name) ||
        pkg.version !== '0.3.2' ||
        pkg.repository !== 'https://github.com/madsmtm/objc2'
      )
        throw new Error('Review notices for ' + pkg.name);
      const { git } = JSON.parse(await readFile(join(directory, '.cargo_vcs_info.json'), 'utf8'));
      assert.match(git.sha1, /^[a-f0-9]{40}$/);
      notices.push(`${pkg.repository}/blob/${git.sha1}/LICENSE.md`);
    }
    for (const file of files) notices.push((await readFile(join(directory, file), 'utf8')).trim());
  }
  return notices.join('\n\n') + '\n';
}

const output = resolve('cli/target/artifacts');
await mkdir(output, { recursive: true });
const staging = await mkdtemp(join(output, '.pack-'));
try {
  const contents = join(staging, 'contents');
  const unpacked = join(staging, 'unpacked');
  await mkdir(contents);
  await mkdir(unpacked);
  await copyFile(binary, join(contents, executable));
  if (!windows) await chmod(join(contents, executable), 0o755);
  for (const file of coreNotices) {
    const destination = join(contents, file);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(join('packages/core', file), destination);
  }
  await writeFile(join(contents, 'RUST-NOTICES.txt'), await rustNotices());
  await writeFile(
    join(contents, 'README.txt'),
    [
      'Forma UI ' + version,
      'Made by Cesar Couto (www.cesarcouto.com)',
      '',
      'Place ' + executable + ' on your PATH, then run fui --help.',
      'fui build -i ./sources/styles.css -o ./public/',
      'fui search "confirm delete"',
      'fui docs alert-dialog --format html',
      'fui check -i ./sources/styles.css --json',
      'fui skill install',
      '',
      'https://github.com/xcrap/forma-ui',
      '',
    ].join('\n'),
  );

  const archive = join(staging, name);
  // Windows ships bsdtar, which chooses ZIP from the extension with -a.
  const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  execFileSync(tar, [windows ? '-acf' : '-czf', archive, ...(await readdir(contents))], {
    cwd: contents,
    env: { ...process.env, COPYFILE_DISABLE: '1' },
  });
  execFileSync(tar, ['-xf', archive], { cwd: unpacked });
  const extracted = join(unpacked, executable);
  assert.deepEqual(await readFile(extracted), await readFile(binary));
  assert.equal(
    execFileSync(extracted, ['--version'], { encoding: 'utf8' }).trim(),
    'fui ' + version,
  );
  await writeFile(
    join(staging, 'page.html'),
    '<button data-fui="button" data-dialog-open="review">Review</button><dialog data-fui="dialog" id="review"></dialog>',
  );
  const query = (...args) =>
    JSON.parse(execFileSync(extracted, [...args, '--json'], { cwd: staging, encoding: 'utf8' }));
  const info = query('info');
  assert.equal(info.version, version);
  assert.ok(info.exampleCount > 400);
  const found = query('search', 'confirm delete').results[0];
  assert.equal(found.id, 'alert-dialog');
  assert.match(query('docs', found.id, '--format', 'html').code, /data-fui="alert-dialog"/);
  assert.ok(query('check', '-i', 'page.html').behaviors.includes('dialog'));
  assert.match(query('skill').content, /name: forma-ui/);
  execFileSync(extracted, ['build', '-i', 'page.html', '-o', 'public'], { cwd: staging });
  // Empty output still carries a copyright comment. Check actual component code.
  const readOutput = (name) => readFile(join(staging, 'public', name), 'utf8');
  assert.match(await readOutput('forma.min.css'), /\[data-fui=["']?dialog["']?\]/);
  assert.match(await readOutput('forma.min.js'), /dialogBehaviors/);

  // The same files for npm. Installing formafui brings the one for the computer it runs on.
  const { author, license, homepage, repository } = JSON.parse(
    await readFile('packages/package.json', 'utf8'),
  );
  await rm(join(contents, 'README.txt'));
  await writeFile(
    join(contents, 'README.md'),
    `# fui for ${platform}\n\nThe command of [Forma UI](${homepage}). It comes with \`formafui\`, so install that one.\n`,
  );
  await writeFile(
    join(contents, 'package.json'),
    JSON.stringify(
      {
        name: 'formafui-' + platform,
        version,
        description: `The fui command of Forma UI for ${platform}`,
        license,
        author,
        homepage,
        repository: { ...repository, directory: 'cli' },
        ...systems[platform],
        preferUnplugged: true,
        formaBuild: sourceId(),
      },
      null,
      2,
    ) + '\n',
  );
  const [program] = JSON.parse(
    execFileSync(
      windows ? 'npm.cmd' : 'npm',
      ['pack', '--json', '--ignore-scripts', '--pack-destination', staging],
      { cwd: contents, encoding: 'utf8', shell: windows },
    ),
  );
  assert.ok(program.files.some(({ path }) => path === executable));
  await rename(join(staging, program.filename), join(output, program.filename));

  const digest = createHash('sha256')
    .update(await readFile(archive))
    .digest('hex');
  const checksum = digest + '  ' + name + '\n';
  await writeFile(archive + '.sha256', checksum);
  await rename(archive, join(output, name));
  await rename(archive + '.sha256', join(output, name + '.sha256'));
  console.log('Verified cli/target/artifacts/' + name + '\n' + checksum + program.filename);
} finally {
  await rm(staging, { recursive: true, force: true });
}
