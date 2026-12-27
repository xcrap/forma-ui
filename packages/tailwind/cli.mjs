#!/usr/bin/env node
import { spawn } from 'node:child_process';
import {
  accessSync,
  constants,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  watch,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const command = process.argv[2];
const help = ['help', '-h', '--help'].some((arg) => process.argv.slice(2).includes(arg));
if (!help && (command === 'install' || command === 'init')) {
  const setup = await import('./setup.mjs');
  try {
    setup[command](process.argv.slice(3));
  } catch (error) {
    // Such as a folder that nobody may write to.
    console.error('Forma UI: ' + error.message);
    process.exit(1);
  }
  process.exit();
}

// Hand over to the native program. It comes with this package, and an installed one
// serves where that has no copy for this computer.
const jsonHelp = help && process.argv.includes('--json');
if (
  jsonHelp ||
  !command ||
  ['build', 'search', 'docs', 'info', 'check', 'skill', 'mcp', '--version', '-v'].includes(command)
) {
  const self = realpathSync(fileURLToPath(import.meta.url));
  const filename = process.platform === 'win32' ? 'fui.exe' : 'fui';
  const own = (await import('./setup.mjs')).packaged();
  const directories = [...(process.env.PATH || '').split(delimiter), join(homedir(), '.local/bin')]
    .filter((dir) => dir && !/node_modules[/\\]\.bin[/\\]?$/.test(dir))
    .map((dir) => resolve(dir, filename));
  for (const path of own ? [own, ...directories] : directories) {
    try {
      accessSync(path, constants.X_OK);
      if (!statSync(path).isFile() || realpathSync(path) === self) continue;
    } catch {
      continue;
    }
    if (process.env.FUI_FORWARDED) break;
    const child = spawn(path, process.argv.slice(2), {
      env: { ...process.env, FUI_FORWARDED: '1' },
      stdio: 'inherit',
    });
    // A dev server may stop this launcher directly rather than signalling
    // the whole terminal group. Stop the file watcher with it.
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
    child.on('error', (error) => console.error(error.message));
    const status = await new Promise((done) => child.once('close', done));
    process.exit(status ?? 1);
  }
  if (command === '--version' || command === '-v') {
    const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
    console.log(name + ' ' + version + ' (CSS only)');
    process.exit(0);
  }
  const error =
    'There is no ready-made fui for this computer (' +
    process.platform +
    ' ' +
    process.arch +
    '). Build it from https://github.com/xcrap/forma-ui';
  if (process.argv.includes('--json'))
    console.log(JSON.stringify({ schemaVersion: 1, ok: false, error }));
  else console.error(error);
  process.exit(command === 'build' ? 1 : 2);
}

function stop(message) {
  console.error('Forma UI: ' + message);
  process.exit(1);
}

function find(name) {
  if (!existsSync(name))
    stop(
      `there is no command, file or folder with the name ${name}. Run fui help for all commands.`,
    );
}

function read() {
  // A typing mistake in the command, before the options that it would have.
  if (!help && !command.startsWith('-')) find(command);
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        include: { type: 'string', multiple: true },
        'public-dir': { type: 'string' },
        standalone: { type: 'boolean' },
        watch: { type: 'boolean', short: 'w' },
        all: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (error) {
    // The rest is about a file whose name starts with "-".
    const [reason] = error.message.split(/\.\s/);
    stop(`${reason}. Run fui help for all commands.`);
  }
}
const { values, positionals } = read();
const publicDir = values['public-dir'];
const standalone = values.standalone || (!values.out && !publicDir);
if (
  values.help ||
  command === 'help' ||
  (!standalone && (!values.out || (!values.all && !positionals.length && !values.include?.length)))
) {
  console.log(`For every folder on this computer
       bunx formafui install

For the project in this folder
       bunx formafui init

The fui command
       fui build -i ./sources/styles.css -o ./public/ [--watch]
       fui build -i "./templates/**/*.html" -o ./public/ [--include dialog,toast]
       fui search "confirm delete" [--json]
       fui docs alert-dialog --format html|tailwind|react [--example name] [--code|--json]
       fui check -i ./sources/styles.css [--json]
       fui info [--json]
       fui mcp
       fui skill [install [--claude]]

CSS only with formafui
       fui --standalone [--out public/forma.css] [--watch] [templates...]
       fui --out src/forma.css [--include dialog,toast] src templates
       fui --out src/forma.css [--public-dir public] --all

--standalone alone scans this project and writes public/forma.css and the adjacent
forma-assets/ directory. Use --watch to rebuild when your templates change.

For Tailwind, pass --out without --standalone. Import the generated stylesheet
after Tailwind. For the Tailwind CLI, set --public-dir to the site root to
serve icons under /forma-assets/.`);
  process.exit(values.help || command === 'help' ? 0 : 1);
}
const { buildStyles, isSource, signature, unknownNote, unnamedNote, unreadableNote } =
  await import('./build.mjs');
if (standalone && publicDir) stop('--standalone writes assets next to the CSS. Omit --public-dir.');
positionals.forEach(find);

const out = values.out ?? 'public/forma.css';
const output = resolve(out);
const assetsDir = standalone ? dirname(output) : undefined;
const automatic = standalone && !positionals.length;
const paths = automatic ? ['.'] : positionals;
const excludeDirs = [];
if (assetsDir || publicDir) excludeDirs.push(resolve(assetsDir || publicDir, 'forma-assets'));
if (automatic) excludeDirs.push(resolve('public/js'), resolve('out'));

const watchers = new Map();
let timer;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      build();
    } catch (error) {
      console.error('Forma UI: ' + error.message);
    }
  }, 100);
}

// Watch scanned directories only, including empty ones, so new templates and
// atomic saves register without watching node_modules or our own asset copies.
function updateWatchers(dirs) {
  for (const [dir, watcher] of watchers) {
    if (dirs.has(dir)) continue;
    watcher.close();
    watchers.delete(dir);
  }
  for (const dir of dirs) {
    if (watchers.has(dir)) continue;
    const watcher = watch(dir, (_, name) => {
      if (!name) return schedule();
      const path = resolve(dir, name);
      if (path === output || excludeDirs.includes(path)) return;
      if (
        watchers.has(path) ||
        isSource(path, statSync(path, { throwIfNoEntry: false })?.isDirectory())
      )
        schedule();
    });
    watchers.set(dir, watcher);
  }
}

function build() {
  const current = lstatSync(output, { throwIfNoEntry: false });
  const previous =
    output.endsWith('.css') && current?.isFile() ? readFileSync(output, 'utf8') : undefined;
  if (!output.endsWith('.css') || (current && !previous?.startsWith(signature))) {
    throw new Error('Choose a new .css path. Refusing to overwrite ' + output);
  }

  // A new public/ directory can itself contain templates on the next save.
  mkdirSync(dirname(output), { recursive: true });
  const dirs = new Set();
  const { css, names, found, files, unknown, unnamed, unreadable } = buildStyles({
    paths,
    include: values.include,
    all: values.all,
    output,
    publicDir,
    standalone,
    assetsDir,
    excludeDirs,
    onDirectory: values.watch ? (dir) => dirs.add(dir) : undefined,
    onFile: values.watch ? (file) => dirs.add(dirname(file)) : undefined,
  });
  if (css !== previous) writeFileSync(output, css);
  if (values.watch) updateWatchers(dirs);
  if (!values.all && !found.length)
    console.warn(`Forma UI: no components found in ${files} ${files === 1 ? 'file' : 'files'}.`);
  if (unreadable.length) console.warn(unreadableNote(unreadable, resolve('.')));
  if (unnamed.length) console.warn(unnamedNote(unnamed, resolve('.'), '--include dialog,toast'));
  if (unknown.length) console.warn(unknownNote(unknown, '--include'));
  console.log(
    'Forma UI: ' +
      (values.all ? 'all components' : [...names].sort().join(', ') || 'shared styles only') +
      ' → ' +
      out,
  );
}

try {
  build();
} catch (error) {
  // Such as a folder that nobody may write to.
  stop(error.message);
}
