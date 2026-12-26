import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

// A shell started by an editor may not have loaded rustup's PATH entry.
export const rustEnv = {
  ...process.env,
  // Use the same build location for Cargo and every consumer of its binary.
  // Otherwise a global build.target-dir can leave an older local binary in use.
  CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR || 'cli/target',
  PATH: [process.env.PATH, join(process.env.CARGO_HOME || join(homedir(), '.cargo'), 'bin')]
    .filter(Boolean)
    .join(delimiter),
};

const cargoHome = process.env.CARGO_HOME || join(homedir(), '.cargo');
const asked = process.env.RUSTFLAGS?.split(' ').filter(Boolean) ?? [];
/** For the program that is published: its messages must not name the folders of who built it. */
export const releaseEnv = {
  ...rustEnv,
  CARGO_ENCODED_RUSTFLAGS: [
    ...(process.env.CARGO_ENCODED_RUSTFLAGS?.split('\x1f') ?? asked),
    `--remap-path-prefix=${cargoHome}=/cargo`,
    `--remap-path-prefix=${resolve('.')}=/forma-ui`,
  ].join('\x1f'),
};

export const cliTarget = process.env.FUI_TARGET || process.env.CARGO_BUILD_TARGET;

export function rustHost() {
  const info = execFileSync(process.env.RUSTC || 'rustc', ['-vV'], {
    encoding: 'utf8',
    env: rustEnv,
  });
  return info.match(/^host: (\S+)/m)?.[1];
}

export function releaseBinary() {
  const windows = cliTarget ? cliTarget.includes('windows') : process.platform === 'win32';
  return resolve(
    rustEnv.CARGO_TARGET_DIR,
    cliTarget || '.',
    'release',
    windows ? 'fui.exe' : 'fui',
  );
}

/** What a program is made from. native.yml starts for the same files. */
export const programSources = [
  'cli',
  'packages/core',
  'packages/tailwind',
  'skills',
  'catalog',
  'CHANGELOG.md',
  'package.json',
  'packages/package.json',
  'package-lock.json',
  'scripts/agent-catalog.mjs',
  'scripts/build-cli.mjs',
  'scripts/build-forma.mjs',
  'scripts/catalog-data.mjs',
  'scripts/cli-environment.mjs',
  'scripts/fui-css.mjs',
  'scripts/fui-javascript.mjs',
  'scripts/guide-pages.mjs',
  'scripts/markdown.mjs',
];

/**
 * Says which sources a program was made from: every file that Git knows of the program and of the
 * library in it. The same on every system, also where Git writes other line ends.
 */
export function sourceId() {
  // Also what has not been committed yet, without what is ignored.
  const which = ['ls-files', '-z', '--cached', '--others', '--exclude-standard'];
  const list = execFileSync('git', [...which, ...programSources], { encoding: 'utf8' });
  const hash = createHash('sha256');
  for (const file of [...new Set(list.split('\0'))].sort()) {
    if (!file || !existsSync(file)) continue;
    const data = readFileSync(file);
    const text = data.includes(0) ? data : data.toString('utf8').replaceAll('\r\n', '\n');
    hash.update(file + '\0').update(text);
  }
  return hash.digest('hex').slice(0, 16);
}

// Keep the same licenses in the distributed CLI and the files it generates.
export const notices = [
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'styles/Tailwind-LICENSE.txt',
  'styles/fonts/DM-Sans-LICENSE.txt',
  'src/essentials/assets/LICENSE-lucide.txt',
  'src/essentials/assets/LICENSE-country-flag-icons.txt',
  'src/rich/editor-engine.LICENSE.txt',
];
