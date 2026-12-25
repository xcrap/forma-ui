import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rustEnv } from './cli-environment.mjs';
import { detect, parts } from '../packages/tailwind/detect.mjs';

// Compare the native scanner to the Tailwind detector on the same live examples.
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const files = globSync('catalog/{variants/*/*,snippets/*}.{html,tsx}').map((file) => {
  const text = readFileSync(file, 'utf8');
  return { file, text, names: [...detect(text, file)].sort() };
});
assert.ok(files.length > 800, 'Expected the HTML and React catalog examples');
const directory = mkdtempSync(join(tmpdir(), 'fui-scan-'));
try {
  const fixture = join(directory, 'cases.json');
  writeFileSync(fixture, JSON.stringify({ aliases: parts, files }));
  execFileSync(
    process.env.CARGO || 'cargo',
    [
      'test',
      '--locked',
      '--manifest-path',
      'cli/Cargo.toml',
      '--bin',
      'fui',
      'scan::tests::catalog',
      '--',
      '--ignored',
      '--exact',
    ],
    {
      stdio: 'inherit',
      env: {
        ...rustEnv,
        FUI_SCAN_FIXTURES: fixture,
      },
    },
  );
  console.log(`Matched native and Tailwind scanners on ${files.length} catalog examples.`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
