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
const pages = Math.min(4, Math.floor(budget / lanes));
const release = queueFullCheck();
const root = await mkdtemp(join(tmpdir(), 'forma-check-'));
const site = join(root, 'dist');
// Other engines are useful for focused runs. This gate includes Chromium-only coverage.
const env = {
  ...rustEnv,
  // A fresh Rust build shouldn't occupy every core while the browsers start.
  CARGO_BUILD_JOBS: rustEnv.CARGO_BUILD_JOBS || String(Math.max(1, cores - lanes * pages)),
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

async function browsers() {
  console.log('Running ' + lanes + ' browser suites with up to ' + pages + ' workers each');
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
  async function lane() {
    while (pending.length) {
      const name = pending.shift();
      const suite = collect(() =>
        check(name, {
          FUI_CHECK_SITE: site,
          FUI_CHECK_SUITE: name,
          FUI_CHECK_CACHE: join(root, 'vite-' + name),
        }),
      );
      // Only single-worker checks remain after the site starts. Give them the
      // spare core, if there is one, while the other suites finish their pages.
      if (name === 'site' && lanes * pages < budget) await Promise.all([suite, lane()]);
      else await suite;
    }
  }
  await Promise.all(Array.from({ length: lanes }, lane));
}

try {
  // A clean emit is essential. TypeScript never removes obsolete components.
  await bun('build:library');
  await Promise.all(
    [() => bun('format:check'), () => bun('typecheck:catalog'), native, consumers, browsers].map(
      collect,
    ),
  );
  console.log('\nFull local check in ' + seconds(start) + 's. Times overlap.');
  for (const { label, duration } of durations.sort((a, b) => b.duration - a.duration))
    console.log(duration.padStart(7) + 's  ' + label);
  if (failures.length) throw new AggregateError(failures, failures.length + ' checks failed');
} finally {
  await rm(root, { recursive: true, force: true });
  release?.();
}
