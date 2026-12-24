/*
  Reads the types of the React props that the API reference names, and the names that `parts` takes,
  and writes them to catalog/prop-types.ts. Run it after a prop changes: node scripts/build-prop-types.mjs

  The compiler has no programming interface to ask, so a probe file assigns every type to a wrong
  one, and the errors say what the types are.
*/
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { entries } from './catalog/registry';
      export { reference } from './catalog/reference';
      export { exportsFor } from './catalog/exports';
      export { propsIn } from './catalog/components/reference-groups';`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
});
const { entries, reference, exportsFor, propsIn } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

const asked = [];
for (const entry of entries)
  for (const row of entry.api ?? reference[entry.id])
    for (const { name, path, component } of propsIn(row.react)) {
      const from = component ? [component] : exportsFor(entry.id);
      // In "items[].closable, onClose" the second name is a prop again, and "keywords" alone can be
      // a field of every option. The first place that has the name counts.
      const lists = ['options', 'items', 'suggestions'];
      const places =
        path.length > 1 ? [path, [name]] : [path, ...lists.map((list) => [list, name])];
      for (const place of places) asked.push({ id: entry.id, name, path: place, from });
    }
// The names that a component takes in `parts`, asked for in the same way.
const props = asked.length;
for (const { id } of entries) asked.push({ id, path: ['parts'], from: exportsFor(id), keys: true });

const folder = root + 'node_modules/.forma-prop-types/';
const lines = asked.map(({ from, path, keys }, index) => {
  const type = path.reduce(
    (inner, key) => `Member<${inner}, '${key}'>`,
    from.map((name) => `Of<typeof import('@forma-ui/react'), '${name}'>`).join(' | '),
  );
  return `export const p${index}: Wrong<${index}> = null! as Show<${keys ? `Keys<${type}>` : type}>;`;
});
mkdirSync(folder, { recursive: true });
writeFileSync(
  folder + 'tsconfig.json',
  JSON.stringify({
    extends: '../../tsconfig.json',
    compilerOptions: { paths: { '@forma-ui/react': ['../../packages/react/src/index.ts'] } },
    include: ['./probe.tsx'],
    exclude: [],
  }),
);
const head = `import type { ReactNode } from 'react';
type Wrong<Index extends number> = { wrong: Index };
type Of<All, Name> = Name extends keyof All
  ? All[Name] extends (props: infer Props, ...rest: never[]) => unknown
    ? Props
    : never
  : never;
type Item<T> = T extends readonly (infer One)[] ? One : T;
type Member<T, Key extends PropertyKey> =
  Item<T> extends infer One
    ? One extends unknown
      ? Key extends keyof One
        ? Exclude<One[Key], undefined>
        : never
      : never
    : never;
type Keys<T> = T extends unknown ? keyof T : never;
type Each<T> = T extends unknown ? { is: T } : never;
type Show<T> = [T] extends [never] ? { none: 1 } : [Exclude<ReactNode, undefined | null>] extends [T] ? { node: 1 } : Each<T>;
`;
const first = head.split('\n').length;
writeFileSync(folder + 'probe.tsx', head + lines.join('\n'));
const { stdout } = spawnSync(
  root + 'node_modules/.bin/tsc',
  ['-p', folder, '--noErrorTruncation', '--pretty', 'false'],
  {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  },
);
if (process.env.KEEP) console.log(stdout);
rmSync(folder, { recursive: true });

/** Splits a union at its own bars, not at those inside brackets. */
function members(text) {
  const parts = [''];
  let depth = 0;
  for (const letter of text.replaceAll('=>', '\u21d2')) {
    if ('({[<'.includes(letter)) depth++;
    if (')}]>'.includes(letter)) depth--;
    if (letter === '|' && !depth) parts.push('');
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part) => part.replaceAll('\u21d2', '=>').trim()).filter(Boolean);
}
function readable(text) {
  if (text.startsWith('{ none')) return '';
  if (text.startsWith('{ node')) return 'ReactNode';
  const types = members(text).map((member) =>
    member
      .replace(/^\{ is: (.*); \}$/s, '$1')
      .replace(/import\("[^"]*"\)\./g, '')
      .replace(
        /^.*EventHandler<.*$|^\(event: .*\) => void$|^\{ bivarianceHack.*$/s,
        '(event) => void',
      )
      .replace(/^(\w+ & )?ReactElement<.*$/s, 'ReactElement')
      .replace(/^RefObject<(\w+).*$/, 'Ref<$1>')
      .replace(/^\(instance: .*$|^\(\(\) => Void.*$/, '')
      .replace(/ & Omit<DetailedHTMLProps<InputHTMLAttributes.*$/s, ' & InputHTMLAttributes')
      .replace(/\breadonly /g, '')
      // The names of the values are `string` until someone lists them.
      .replace(/\b(\w*(?:Choice|Option|Item))<string>/g, '$1')
      .replace(/"/g, "'"),
  );
  const wide = types.includes('string') ? types.filter((type) => !/^['`]/.test(type)) : types;
  const flags = wide.includes('true') && wide.includes('false');
  const kept = flags ? ['boolean', ...wide.filter((type) => !/^(true|false)$/.test(type))] : wide;
  const texts = kept.filter((type) => type.startsWith("'"));
  // The number is the attribute of the browser, which the row is not about.
  if (texts.includes("'md'") && kept.includes('number')) kept.splice(kept.indexOf('number'), 1);
  // A list this long says less than the word for it. The row itself says where to find the names.
  const short =
    texts.length > 12 ? ['string', ...kept.filter((type) => !texts.includes(type))] : kept;
  return [...new Set(short)]
    .filter((type) => type && type !== 'null' && type !== 'string & {}')
    .join(' | ');
}

const found = {};
const reached = {};
for (const [, line, type] of stdout.matchAll(
  /probe\.tsx\((\d+),\d+\): error TS\d+: (?:Type|Property 'wrong' is missing in type) '(.*?)' (?:is not assignable to|but required in) type 'Wrong<\d+>'/gs,
)) {
  const { id, name, keys } = asked[line - first];
  if (keys) {
    const names = [...type.matchAll(/is: "([\w-]+)"/g)].map(([, name]) => name);
    // A list, such as the segments of a meter, is another kind of parts.
    if (names.length && !names.includes('forEach')) reached[id] = names.sort();
    continue;
  }
  const text = readable(type);
  if (text) (found[id] ??= {})[name] ??= text;
}
const named = new Map(asked.slice(0, props).map((one) => [one.id + ' ' + one.name, one]));
const missing = [...named].filter(([, { id, name }]) => !found[id]?.[name]).map(([one]) => one);
const file = root + 'catalog/prop-types.ts';
writeFileSync(
  file,
  `// Written by scripts/build-prop-types.mjs from the types of the React package.
export const propTypes: Readonly<Record<string, Readonly<Record<string, string>>>> = ${JSON.stringify(found, null, 2)};

/** The names that a component takes in its parts. */
export const partProps: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(reached, null, 2)};
`,
);
spawnSync(root + 'node_modules/.bin/prettier', ['--write', file], { cwd: root });
console.log(named.size - missing.length + ' of ' + named.size + ' props have a type.');
if (missing.length) console.log('None for: ' + missing.join(', '));
