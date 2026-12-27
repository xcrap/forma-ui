import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rustEnv } from './cli-environment.mjs';
import { parts, scan } from '../packages/tailwind/detect.mjs';
import { cases, propCases } from './scan-cases.mjs';
import { shapes } from './scan-shapes.mjs';

// Compare the native scanner to the Tailwind detector on the same live examples.
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const examples = globSync('catalog/{variants/*/*,snippets/*}.{html,tsx}');
assert.ok(examples.length > 800, 'Expected the HTML and React catalog examples');
const files = [
  ...examples.map((file) => [file, readFileSync(file, 'utf8')]),
  ...cases,
  ...shapes.map(([file, make]) => [file, make(20_000)]),
].map(([file, text]) => {
  const { names, lines } = scan(text, file);
  return { file, text, names: [...names].sort(), lines };
});
const directory = mkdtempSync(join(tmpdir(), 'fui-scan-'));
try {
  const fixture = join(directory, 'cases.json');
  writeFileSync(fixture, JSON.stringify({ aliases: parts, files, propCases }));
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
  console.log(`Matched native and Tailwind scanners on ${files.length} templates.`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
