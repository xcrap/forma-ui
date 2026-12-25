import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, resolve, sep } from 'node:path';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { buildStyles, isWanted, unknownNote, unnamedNote, unreadableNote } from './build.mjs';
import { least, outdated } from './setup.mjs';

/** The value of an option that the Tailwind CLI was started with. */
function argument(short, long) {
  const args = process.argv.slice(2);
  const at = args.findIndex((arg) => [short, long].includes(arg.split('=')[0]));
  if (at < 0) return;
  return args[at].includes('=') ? args[at].slice(args[at].indexOf('=') + 1) : args[at + 1];
}

/** "fui-{dialog,toast}" is short for both, as in any @source inline(). */
function braces(text) {
  const [, before, choices, after] = text.match(/^(.*?)\{([^{}]*)\}(.*)$/) ?? [];
  if (choices === undefined) return [text];
  return choices.split(',').flatMap((choice) => braces(before + choice + after));
}

/**
 * The files that Tailwind reads for this stylesheet, and the components that it names. Tailwind
 * itself answers, so imports, @source, @config, links and .gitignore mean the same to both. Its CLI
 * brings the two packages for that. The standalone CLI has them inside, where nobody can ask.
 */
export async function sources(input, root) {
  const require = createRequire(realpathSync(process.argv[1]));
  const { compile } = require('@tailwindcss/node');
  const { Scanner } = require('@tailwindcss/oxide');
  const sheets = [input];
  const { root: automatic, sources } = await compile(readFileSync(input, 'utf8'), {
    base: dirname(input),
    onDependency: (path) => sheets.push(path),
  });

  const include = [];
  for (const sheet of new Set(sheets)) {
    if (!sheet.endsWith('.css')) continue;
    postcss.parse(readFileSync(sheet, 'utf8')).walkAtRules('source', ({ params }) => {
      const inline = params.match(/^inline\(\s*['"]([^]+)['"]\s*\)$/);
      for (const name of inline?.[1].split(/\s+/).flatMap(braces) ?? [])
        if (name.startsWith('fui-')) include.push(name.slice(4));
    });
  }

  const project = { base: root, pattern: '**/*' };
  if (automatic === undefined) throw new Error('It does not name the folder that it scans.');
  if (automatic !== 'none') sources.unshift(automatic ?? project);
  const patterns = sources.filter(({ negated }) => !negated);
  // A type that is left out otherwise is wanted when a pattern names it.
  const types = new Set(patterns.flatMap(({ pattern }) => pattern.split(/[.{},]/).slice(1)));
  // Where each one starts. Brackets in the name of a folder that exists are no pattern.
  const starts = patterns.map((source) => {
    let start = resolve(source.base, source.pattern);
    while (!existsSync(start)) start = dirname(start);
    return { start: realpathSync(start), project: source === project };
  });
  const { files } = new Scanner({
    sources: sources.map((source) => ({ ...source, negated: !!source.negated })),
  });
  const gone = files.find((file) => !existsSync(file));
  if (gone) throw new Error(`There is no ${gone}.`);
  const paths = files.filter((file) => {
    const explicit = types.has(extname(file).slice(1));
    const from = starts.filter(({ start }) => file === start || file.startsWith(start + sep));
    // Through a link to a folder above, a file can be outside of all of them.
    if (!from.length) from.push({ start: dirname(file) });
    return from.some((source) => isWanted({ ...source, file, explicit }));
  });
  // No page has no template. Rather all components than none, until the path is right.
  return { paths, include, all: patterns.length > 0 && !paths.length };
}

/*
  A plugin can only write to the base layer, and there the reset of Tailwind names elements, which
  is more than the :where() of a component. So each of our layers becomes a weight instead: an id
  that no element has, once for the tokens, twice for the looks and three times for the
  components. Between themselves they keep their order, and utilities still come after all of them.
*/
const weights = { 'fui.tokens': 1, 'fui.looks': 2, 'fui.components': 3 };
const nobody = ':not(#\\#)';

function weigh(selector, times) {
  const weight = nobody.repeat(times);
  return selectorParser((list) => {
    for (const branch of list.nodes) {
      const first = branch.first;
      const text = (value) => selectorParser.pseudo({ value });
      if (first.type === 'pseudo' && first.value === ':host') {
        // Nothing can stand beside :host, so the weight goes inside.
        if (first.nodes.length) for (const inner of first.nodes) inner.append(text(weight));
        else first.replaceWith(text(`:host(${weight})`));
      } else if (first.type === 'tag' || first.type === 'universal') {
        branch.insertAfter(first, text(weight));
      } else {
        const { before } = first.spaces;
        first.spaces.before = '';
        branch.prepend(text(before + weight));
      }
    }
  }).processSync(selector);
}

/** The rules as the objects that Tailwind takes, in the order they were written. */
function rules(node, weight = 0) {
  const result = [];
  // Two entries with one name cannot be in the same object, so the second one starts another.
  function add(name, value) {
    const last = result.at(-1);
    if (last && !Object.hasOwn(last, name)) last[name] = value;
    else result.push({ [name]: value });
  }
  for (const entry of node.nodes) {
    if (entry.type === 'decl') {
      add(entry.prop, entry.value.trim() + (entry.important ? ' !important' : ''));
    } else if (entry.type === 'rule') {
      // What is nested in a rule already has the weight of its parent.
      add(weight ? weigh(entry.selector, weight) : entry.selector, rules(entry));
    } else if (entry.type === 'atrule' && entry.nodes) {
      const layer = entry.name === 'layer' && weights[entry.params];
      if (layer) for (const part of rules(entry, layer)) result.push(part);
      else {
        const plain = /keyframes$|^(?:font-face|property|position-try)$/.test(entry.name);
        const name = '@' + entry.name + (entry.params && ' ' + entry.params);
        add(name, rules(entry, plain ? 0 : weight));
      }
    }
  }
  return result;
}

const root = resolve(argument(undefined, '--cwd') ?? '.');
const from = argument('-i', '--input');
const to = argument('-o', '--output');
const output = to && to !== '-' ? resolve(root, to) : undefined;
const watch = process.argv.some((arg) => /^(?:-w|--watch(?:=.*)?)$/.test(arg));
// To answer, Tailwind reads the stylesheet once more, and with it this file. That copy does nothing.
const asking = Symbol.for('formafui.asking');
const copy = globalThis[asking];
// Tailwind does not wait for a plugin, but it does wait for its file. Watch mode has every component.
let templates = { all: true };
const cli = from || to;
const old = !copy && ((!cli && outdated('package.json')) || outdated(process.argv[1]));
if (cli && old) console.warn('Forma UI: ' + old);
let scanned = !copy && from && from !== '-' && !watch;
if (scanned)
  try {
    globalThis[asking] = true;
    // Node has nothing left to do when an answer never comes.
    const silence = new Promise((_, reject) =>
      process.once('beforeExit', () => reject(new Error('It does not answer.'))),
    );
    templates = await Promise.race([sources(resolve(root, from), root), silence]);
  } catch (error) {
    scanned = false;
    const [reason] = String(error?.message ?? error).split('\n');
    console.warn(
      'Forma UI: this Tailwind does not say which files it reads, so the stylesheet has every ' +
        `component.${old ? '' : ' ' + reason}`,
    );
  } finally {
    delete globalThis[asking];
  }

export default function forma({ addBase }) {
  if (copy) return;
  // PostCSS has no such options, and has to move the fonts and icons itself. Vite only comes here
  // when its plugin is too old: package.json gives the others the full stylesheet.
  if (!cli)
    throw new Error(
      `Forma UI: ${old ? old + '\n' : ''}Tailwind runs through PostCSS here, or through a Vite plugin ` +
        `of Tailwind before ${least}. Import 'formafui/full.css' in place of 'formafui'.`,
    );
  const { css, found, files, unknown, unnamed, unreadable } = buildStyles({
    ...templates,
    root,
    standalone: true,
    output: output ?? resolve(root, 'styles.css'),
    assetsDir: output && dirname(output),
  });
  if (!output)
    console.warn(
      'Forma UI: icons and fonts are only copied beside a file. Name it with -o, or they are missing.',
    );
  // One line for a build, so a template that was left out does not go unnoticed.
  if (scanned) {
    const read = files + (files === 1 ? ' file' : ' files');
    const names = found.length + (found.length === 1 ? ' component' : ' components');
    console.warn(
      templates.all || !found.length
        ? `Forma UI: no components found in ${read}. Check the @source paths in ${from}.` +
            (templates.all ? ' Until then the stylesheet has every component.' : '')
        : `Forma UI: ${names} from ${read}.`,
    );
  }
  if (unknown.length) console.warn(unknownNote(unknown, '@source inline()'));
  if (unreadable.length) console.warn(unreadableNote(unreadable, root));
  if (unnamed.length)
    console.warn(unnamedNote(unnamed, root, '@source inline("fui-dialog fui-toast");'));
  addBase(rules(postcss.parse(css)));
}
