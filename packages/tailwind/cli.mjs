#!/usr/bin/env node
import { lstatSync, mkdirSync, readFileSync, statSync, watch, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildStyles, isSource, signature, unnamedNote } from './build.mjs';

const { values, positionals } = parseArgs({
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
const publicDir = values['public-dir'];
const standalone = values.standalone || (!values.out && !publicDir);
if (
  values.help ||
  (!standalone && (!values.out || (!values.all && !positionals.length && !values.include?.length)))
) {
  console.log(`Usage: fui [--watch]
       fui --standalone [--out public/forma.css] [--watch] [templates...]
       fui --out src/forma.css [--include dialog,toast] src templates
       fui --out src/forma.css [--public-dir public] --all

With no options, scan this project and write public/forma.css and the adjacent
forma-assets/ directory. Use --watch to rebuild when your templates change.

For Tailwind, pass --out without --standalone. Import the generated stylesheet
after Tailwind. For the Tailwind CLI, set --public-dir to the site root to
serve fonts and icons under /forma-assets/.`);
  process.exit(values.help ? 0 : 1);
}
if (standalone && publicDir)
  throw new Error('--standalone writes assets next to the CSS. Omit --public-dir.');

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
        isSource(name, statSync(path, { throwIfNoEntry: false })?.isDirectory())
      )
        schedule();
    });
    watchers.set(dir, watcher);
  }
}

function build() {
  const current = lstatSync(output, { throwIfNoEntry: false });
  if (
    !output.endsWith('.css') ||
    (current && (!current.isFile() || !readFileSync(output, 'utf8').startsWith(signature)))
  ) {
    throw new Error('Choose a new .css path. Refusing to overwrite ' + output);
  }

  // A new public/ directory can itself contain templates on the next save.
  mkdirSync(dirname(output), { recursive: true });
  const dirs = new Set();
  const { css, names, unnamed } = buildStyles({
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
  writeFileSync(output, css);
  if (values.watch) updateWatchers(dirs);
  if (unnamed.length) console.warn(unnamedNote(unnamed, resolve('.'), '--include dialog,toast'));
  console.log(
    'Forma UI: ' +
      (values.all ? 'all components' : [...names].sort().join(', ') || 'shared styles only') +
      ' → ' +
      out,
  );
}

build();
