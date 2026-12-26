// Fast feedback while editing. Only check-local can verify a whole revision.
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { detect, expand } from '../packages/tailwind/detect.mjs';

const env = { ...process.env, CHECK_PART: '1/1' };
delete env.FUI_CHECK_SITE;
const run = (program, ...args) => execFileSync(program, args, { stdio: 'inherit', env });
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
const ids = new Set(
  globSync('catalog/snippets/*.html').map((file) => file.split(/[\\/]/).at(-1).slice(0, -5)),
);
const requested = process.argv.slice(2);
if (requested.includes('--watch'))
  assert.ok(
    requested[0] === '--suite' && requested[1] === 'narrow',
    'For CSS changes use --suite narrow --watch',
  );

function affected() {
  const changed = [
    ...git('diff', '--name-only', '--no-renames', '-z', 'HEAD'),
    ...git('ls-files', '--others', '--exclude-standard', '-z'),
  ];
  const selected = new Set();
  for (const file of changed) {
    if (file === 'packages/core/typescript/src/inputs/text.ts') return null;
    const id =
      file.match(/^catalog\/(?:snippets|variants)\/([\w-]+)[./]/)?.[1] ??
      file.match(
        /^packages\/(?:core(?:\/typescript)?|react)\/src\/(?:[\w-]+\/)*([\w-]+)\.(?:js|tsx?)$/,
      )?.[1];
    if (!ids.has(id)) return null;
    selected.add(id);
  }
  if (!selected.size) return [];
  // Include components that consume the changed behavior or show it in a real example.
  const uses = new Map([...ids].map((id) => [id, expand([id])]));
  for (const file of globSync('catalog/{snippets/*,variants/*/*}.{html,tsx}')) {
    const id = file.split(/[\\/]/)[2].split('.')[0];
    const used = uses.get(id);
    if (!used) return null;
    for (const name of detect(readFileSync(file, 'utf8'), file)) used.add(name);
  }
  for (const id of selected) {
    for (const [owner, names] of uses) if (names.has(id)) selected.add(owner);
    // The form integration exercises Tags Input under the Action Bar test ID.
    if (id === 'tags-input') selected.add('action-bar');
    if (id === 'date-picker') selected.add('filter-bar');
    if (id === 'tooltip') selected.add('button');
  }
  return [...selected];
}

if (requested[0] === '--suite') {
  // Read only a known suite, without executing its top-level code before the build.
  const directory = new URL('./behaviors/', import.meta.url);
  const file = requested[1] + '.mjs';
  assert.ok(
    readdirSync(directory, { withFileTypes: true }).some(
      (entry) => entry.isFile() && entry.name === file,
    ),
    'Unknown behavior suite ' + requested[1],
  );
  const { parseAst } = await import('vite');
  const ast = parseAst(readFileSync(new URL(file, directory), 'utf8'));
  const standalone = ast.body.some(
    ({ type, declaration }) =>
      type === 'ExportNamedDeclaration' &&
      declaration?.kind === 'const' &&
      declaration.declarations.some(
        ({ id, init }) =>
          id.name === 'fixture' && (init?.value === true || init?.value === 'blank'),
      ),
  );
  if (!standalone) run('bun', 'run', 'build');
  else if (requested[1] === 'narrow') run('bun', 'run', 'build:forma');
  else {
    // React fixtures import the compiled package. Never read a previous TypeScript build.
    run('bun', 'run', 'build:library');
    run(process.execPath, 'scripts/build-forma.mjs');
    cpSync('examples/html/art', 'dist/examples/html/art', { recursive: true });
  }
  env.FUI_CHECK_SITE = resolve('dist');
  run(process.execPath, 'scripts/check-behaviors.mjs', ...requested);
} else {
  const owners = requested.length ? requested : affected();
  if (!owners) {
    console.log('Shared or unknown inputs changed. Running the complete check.');
    run('bun', 'run', 'check');
  } else if (!owners.length) console.log('No local changes to check.');
  else {
    for (const name of owners) assert.ok(ids.has(name), 'Unknown component ' + name);
    console.log('Focused component checks for ' + owners.join(', '));
    run('bun', 'run', 'build');
    env.FUI_CHECK_SITE = resolve('dist');
    env.FUI_COMPONENT_EDIT = '1';
    const pending = ['behaviors', 'playgrounds', 'catalog', 'control', 'a11y'];
    const cores = availableParallelism();
    const lanes = Math.max(1, Math.min(pending.length, Math.floor(cores / 2)));
    env.FUI_CHECK_WORKERS = String(Math.min(4, Math.ceil(cores / lanes)));
    async function lane() {
      while (pending.length) {
        const suite = pending.shift();
        const child = spawn(process.execPath, ['scripts/check-' + suite + '.mjs', ...owners], {
          env,
          stdio: 'inherit',
        });
        const code = await new Promise((resolve, reject) => {
          child.once('error', reject);
          child.once('close', resolve);
        });
        if (code !== 0) {
          console.error('Failed ' + suite);
          process.exitCode = 1;
        }
      }
    }
    await Promise.all(Array.from({ length: lanes }, lane));
  }
}
