import { execFileSync } from 'node:child_process';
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
