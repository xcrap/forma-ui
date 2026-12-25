import { existsSync, globSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { buildStyles, isSource, unnamedNote } from './build.mjs';

/** The value of an option that the Tailwind CLI was started with. */
function argument(short, long) {
  const args = process.argv.slice(2);
  const at = args.findIndex((arg) => arg === short || arg === long || arg.startsWith(long + '='));
  return at < 0 ? undefined : (args[at].split('=')[1] ?? args[at + 1]);
}

/** What the stylesheet tells Tailwind to scan. A site and its admin can each have their own. */
function sources(input, root) {
  const sheets = new Set();
  const [files, excludeDirs, include] = [[], [], []];
  let automatic = root;

  function find(base, pattern, exclude) {
    const path = resolve(base, pattern);
    if (existsSync(path)) return [path];
    // An explicit extension opts in a custom template language. Broad globs still
    // skip binary files, and a matching directory must not widen a file glob.
    const explicit = /\.(?:[\w-]+|\{[\w,-]+\})$/.test(pattern);
    return globSync(pattern, { cwd: base, withFileTypes: true })
      .filter((entry) => exclude || (entry.isFile() && isSource(entry.name, false, explicit)))
      .map((entry) => resolve(entry.parentPath, entry.name));
  }

  function visit(file) {
    const id = realpathSync(file);
    if (sheets.has(id)) return;
    sheets.add(id);
    const base = dirname(file);
    const sheet = postcss.parse(readFileSync(file, 'utf8'), { from: file });
    sheet.walkAtRules('import', ({ params }) => {
      const name = params.match(/^['"]([^'"]+)['"]/)?.[1];
      if (!name) return;
      if (/^tailwindcss(?:\/utilities(?:\.css)?)?$/.test(name)) {
        const source = params.match(/\bsource\(\s*(?:['"](.+?)['"]|(none))\s*\)/);
        if (source) automatic = source[2] ? undefined : resolve(base, source[1]);
      } else if (
        name.startsWith('.') &&
        name.endsWith('.css') &&
        !name.split('/').includes('node_modules')
      ) {
        const imported = resolve(base, name);
        if (lstatSync(imported, { throwIfNoEntry: false })?.isFile()) visit(imported);
      }
    });
    sheet.walkAtRules('source', ({ params }) => {
      const path = params.match(/^(not\s+)?['"](.+?)['"]$/);
      if (path) {
        const paths = path[1] ? excludeDirs : files;
        for (const match of find(base, path[2], !!path[1])) paths.push(match);
      }
      const inline = params.match(/^inline\(\s*['"](.+)['"]\s*\)$/);
      for (const name of inline?.[1].split(/\s+/) ?? [])
        if (name.startsWith('fui-')) include.push(name.slice(4));
    });
  }

  visit(input);
  return { paths: automatic ? [automatic, ...files] : files, include, excludeDirs };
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

export default function forma({ addBase }) {
  const root = resolve(argument(undefined, '--cwd') ?? '.');
  const from = argument('-i', '--input');
  const to = argument('-o', '--output');
  const output = to && to !== '-' ? resolve(root, to) : undefined;
  const watch = process.argv.some((arg) => /^(?:-w|--watch(?:=.*)?)$/.test(arg));
  const all = watch || !from || from === '-';
  const { css, unnamed } = buildStyles({
    ...(all ? { all } : sources(resolve(root, from), root)),
    standalone: true,
    output: output ?? resolve(root, 'styles.css'),
    assetsDir: output && dirname(output),
  });
  // A bundler has no such options, and moves the fonts and icons itself.
  if (!from && !to)
    console.warn(
      "Forma UI: auto.css is for the Tailwind CLI. With a bundler, import '@forma-ui/tailwind'.",
    );
  if (unnamed.length)
    console.warn(unnamedNote(unnamed, root, '@source inline("fui-dialog fui-toast");'));
  addBase(rules(postcss.parse(css)));
}
