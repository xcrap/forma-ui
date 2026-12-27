import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { queueFullCheck } from './check-lock.mjs';
import { rustEnv } from './cli-environment.mjs';

// Start long checks first. Each queue slot belongs to a suite, not a second full build.
const cores = availableParallelism();
// Leave capacity for the package browser, Vite, Playwright and native compilation.
// An overloaded renderer makes both the wall time and the layout probes worse.
const budget = Math.max(1, Math.floor(cores * 0.75));
const lanes = Math.max(1, Math.min(3, Math.floor(budget / 3)));
// A busy workstation can cap each suite's browsers, just as in an individual check.
const limit = Number(process.env.FUI_CHECK_WORKERS ?? 4);
if (!Number.isInteger(limit) || limit < 1) throw new Error('Expected a positive worker count');
const pages = Math.min(4, limit, Math.floor(budget / lanes));
// A behavior worker spends part of its time waiting for real timers and network
// responses. Give this queue the remainder of the page budget first.
const behaviorPages = Math.min(4, limit, budget - (lanes - 1) * pages);
const initialPages = (lanes - 1) * pages + behaviorPages;
// Reclaim capacity once both packaging jobs and their browsers have finished.
// Keep a core for the Node processes and the preview servers.
const laterPages = Math.min(pages, cores - initialPages - 1);
const release = queueFullCheck();
const root = await mkdtemp(join(tmpdir(), 'forma-check-'));
const site = join(root, 'dist');
// Other engines are useful for focused runs. This gate includes Chromium-only coverage.
const env = {
  ...rustEnv,
  // A fresh Rust build shouldn't occupy every core while the browsers start.
  CARGO_BUILD_JOBS: rustEnv.CARGO_BUILD_JOBS || String(Math.max(1, cores - initialPages)),
  // Share compiled modules between Node processes in this run only. Every check still executes.
  NODE_COMPILE_CACHE: join(root, 'node'),
  PLAYWRIGHT_BROWSER: 'chromium',
  CHECK_PART: '1/1',
  FUI_CHECK_WORKERS: String(pages),
};
delete env.FUI_CHECK_SITE;
delete env.FUI_COMPONENT_EDIT;
delete env.FUI_CHECK_CACHE;
delete env.SCENE;
const start = performance.now();
const durations = [];
const seconds = (since) => ((performance.now() - since) / 1000).toFixed(1);
const node = process.execPath;
const cargo = env.CARGO || 'cargo';
const manifest = ['--manifest-path', 'cli/Cargo.toml'];
const vite = ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'];

async function run(label, command, args, extra) {
  console.log('Starting ' + label);
  const started = performance.now();
  const child = spawn(command, args, {
    cwd: new URL('../', import.meta.url),
    env: { ...env, ...extra },
    stdio: 'inherit',
  });
  const result = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve(signal ?? code));
  });
  const duration = seconds(started);
  durations.push({ label, duration });
  if (result !== 0) throw new Error(label + ' failed (' + result + ')');
  console.log('Passed ' + label + ' in ' + duration + 's');
}

const check = (name, extra) => run(name, node, ['scripts/check-' + name + '.mjs'], extra);
const bun = (name) => run(name, 'bun', ['run', name]);
async function native() {
  await run('rustfmt', cargo, ['fmt', ...manifest, '--check']);
  await run('build:cli', node, ['scripts/build-cli.mjs']);
  await run('rust tests', cargo, ['test', '--locked', ...manifest]);
  await run('clippy', cargo, [
    'clippy',
    '--locked',
    ...manifest,
    '--all-targets',
    '--',
    '-D',
    'warnings',
  ]);
  await bun('check:cli');
  await bun('pack:cli');
  // The release has different links from the production site under test.
  await run('release site', node, [...vite, '--mode', 'release']);
  await run('pack:release', node, ['scripts/pack-release.mjs']);
  await check('release');
}

async function consumers() {
  await check('detect');
  await check('select');
  await check('packages');
}

const failures = [];
async function collect(task) {
  try {
    await task();
  } catch (error) {
    failures.push(error);
    console.error(error.message);
  }
}

async function browsers(packaging) {
  console.log(`Starting ${lanes} browser suites with up to ${initialPages} workers in total`);
  await run('production site', node, [...vite, '--outDir', site]);
  const pending = [
    'behaviors',
    'playgrounds',
    'catalog',
    'loading',
    'a11y',
    'control',
    'public',
    'site',
    'advanced-forms',
    'theme',
  ];
  async function lane(count = pages) {
    while (pending.length) {
      const name = pending.shift();
      await collect(() =>
        check(name, {
          FUI_CHECK_WORKERS: String(name === 'behaviors' ? behaviorPages : count),
          FUI_CHECK_SITE: site,
          FUI_CHECK_SUITE: name,
          FUI_CHECK_CACHE: join(root, 'vite-' + name),
        }),
      );
    }
  }
  const active = Array.from({ length: lanes }, () => lane());
  if (laterPages >= 2) active.push(packaging.then(() => lane(laterPages)));
  await Promise.all(active);
}

try {
  // A clean emit is essential. TypeScript never removes obsolete components.
  await bun('build:library');
  const packaging = Promise.all([native, consumers].map(collect));
  await Promise.all([
    packaging,
    collect(() => bun('format:check')),
    collect(() => bun('typecheck:catalog')),
    collect(() => browsers(packaging)),
  ]);
  console.log('\nFull local check in ' + seconds(start) + 's. Times overlap.');
  for (const { label, duration } of durations.sort((a, b) => b.duration - a.duration))
    console.log(duration.padStart(7) + 's  ' + label);
  if (failures.length) throw new AggregateError(failures, failures.length + ' checks failed');
} finally {
  await rm(root, { recursive: true, force: true });
  release?.();
}
