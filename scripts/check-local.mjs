import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rustEnv } from './cli-environment.mjs';

// Keep one production catalog for the browser checks. Each build replaces dist/.
// A local run covers all partitions, even in a shell used for a single CI job.
const env = { ...rustEnv, CHECK_PART: '1/1' };
const cwd = fileURLToPath(new URL('../', import.meta.url));
function run(command, ...args) {
  console.log('\n' + [command, ...args].join(' '));
  execFileSync(command, args, { cwd, env, stdio: 'inherit' });
}

run('bun', 'run', 'format:check');
run('bun', 'run', 'check:packages');
run('bun', 'run', 'check:catalog');
const suites = ['playgrounds', 'a11y', 'behaviors', 'control', 'theme', 'advanced-forms', 'public'];
for (const suite of suites) {
  run(process.execPath, 'scripts/check-' + suite + '.mjs');
}

const cargo = env.CARGO || 'cargo';
const manifest = ['--manifest-path', 'cli/Cargo.toml'];
run(cargo, 'fmt', ...manifest, '--check');
run('bun', 'run', 'build:cli');
run(cargo, 'test', '--locked', ...manifest);
run(cargo, 'clippy', '--locked', ...manifest, '--all-targets', '--', '-D', 'warnings');
for (const task of ['check:cli', 'pack:cli', 'pack:release', 'check:release']) {
  run('bun', 'run', task);
}
