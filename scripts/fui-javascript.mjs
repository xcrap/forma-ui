import { build, transform } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst, parseSync } from 'vite';
import * as behaviors from '../packages/core/src/behaviors.js';
import { browsers } from './build-forma.mjs';

const source = fileURLToPath(new URL('../packages/core/src/', import.meta.url));
const options = {
  absWorkingDir: source,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: browsers,
  minify: true,
  write: false,
};

// Tree-shake each behavior list on its own first. Splitting directly from behaviors.js
// would put all the lists in common.js, including their implementations, in one chunk.
async function entry(name) {
  const run =
    name === 'enhanceWith'
      ? 'enhanceWith([...new Set(__fuiBehaviors)]);'
      : `__fuiBehaviors.push(...${name});`;
  const result = await build({
    ...options,
    stdin: {
      contents: `import { ${name} } from './behaviors.js'; ${run}`,
      resolveDir: source,
    },
    plugins: [
      {
        name: 'behavior-lists',
        setup(builder) {
          builder.onResolve({ filter: /\.js$/ }, ({ path, resolveDir }) => {
            // Follow the list definitions. Leave implementation imports for the shared build.
            if (/(?:^|\/)(?:behaviors|common|index|on-demand\/dates)\.js$/.test(path)) return;
            return { path: resolve(resolveDir, path), external: true, sideEffects: false };
          });
        },
      },
    ],
  });
  return [name, result.outputFiles[0].text];
}

const id = (path) => './' + basename(path);

// All modules here already expose live ESM bindings. Keep the microtask boundary of
// import(), but skip the CommonJS namespace adapter in every chunk with a lazy import.
function lazyImports(source, info) {
  if (!info.imports.some((item) => item.kind === 'dynamic-import')) return source;
  const { dynamicImports } = parseSync('chunk.js', source).module;
  for (const { start, end, moduleRequest } of dynamicImports.reverse()) {
    const request = source.slice(moduleRequest.start, moduleRequest.end);
    source =
      source.slice(0, start) +
      `Promise.resolve().then(()=>require(${request}))` +
      source.slice(end);
  }
  return source;
}

// esbuild otherwise emits the entire CommonJS export helper in every shared chunk.
// The CLI supplies one helper for the bundle. Keep live bindings and let esbuild
// handle anything other than a simple, local list of named exports.
function sharedExports(source, info) {
  if (!info.exports.length) return source;
  const list = parseAst(source).body.at(-1);
  if (
    list?.type !== 'ExportNamedDeclaration' ||
    list.source ||
    list.declaration ||
    list.specifiers.length !== info.exports.length ||
    !list.specifiers.every(
      ({ local, exported }) =>
        local.type === 'Identifier' &&
        exported.type === 'Identifier' &&
        exported.name !== '__proto__',
    )
  )
    return source;
  const getters = list.specifiers.map(
    ({ local, exported }) => `${exported.name}:()=>${local.name}`,
  );
  return (
    `__fuiExport(exports,{${getters.join(',')}});` +
    source.slice(0, list.start) +
    source.slice(list.end)
  );
}

// This graph is embedded in the native executable. Only the reachable chunks are
// written to the user's JS file. Even dynamic imports resolve inside that file.
export async function javascript() {
  const names = Object.keys(behaviors).filter((name) => name.endsWith('Behaviors'));
  const stubs = Object.fromEntries(await Promise.all([...names, 'enhanceWith'].map(entry)));
  const { metafile, outputFiles } = await build({
    ...options,
    entryPoints: Object.fromEntries(Object.keys(stubs).map((name) => [name, 'fui:' + name])),
    outdir: 'chunks',
    splitting: true,
    metafile: true,
    plugins: [
      {
        name: 'behavior-entries',
        setup(builder) {
          // A bundled import can only ask the in-memory module cache. It never needs
          // retry.js's network repair for a browser that cached a failed HTTP request.
          builder.onLoad({ filter: /[/\\]retry\.js$/ }, ({ path }) => {
            if (path !== resolve(source, 'retry.js')) return;
            return {
              contents: `export function retry(load) {
                let pending;
                return () => pending ??= load().catch(error => {
                  pending = undefined;
                  throw error;
                });
              }`,
            };
          });
          builder.onResolve({ filter: /^fui:/ }, ({ path }) => ({
            path: path.slice(4),
            namespace: 'fui',
          }));
          builder.onLoad({ filter: /.*/, namespace: 'fui' }, ({ path }) => ({
            contents: stubs[path],
            resolveDir: source,
          }));
        },
      },
    ],
  });

  const files = new Map(outputFiles.map((file) => [id(file.path), file.text]));
  const chunks = await Promise.all(
    Object.entries(metafile.outputs).map(async ([path, info]) => {
      const key = id(path);
      const deps = info.imports.map((item) => {
        if (item.external) throw new Error(`Unexpected external import in ${path}: ${item.path}`);
        return id(item.path);
      });
      const sourceCode = lazyImports(files.get(key), info);
      let { code } = await transform(sharedExports(sourceCode, info), {
        format: 'cjs',
        target: options.target,
        minify: true,
        supported: { 'dynamic-import': false },
      });
      if ('rich/editor-engine.js' in info.inputs) {
        const license = await readFile(resolve(source, 'rich/editor-engine.LICENSE.txt'), 'utf8');
        code = code.replace('in editor-engine.LICENSE.txt.', 'included below.');
        code += `/*!\n${license.replaceAll('*/', '* /')}\n*/\n`;
      }
      return [key, { deps, code }];
    }),
  );

  const entries = Object.fromEntries(
    names.map((name) => [
      name.replace(/Behaviors$/, '').replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()),
      id(name + '.js'),
    ]),
  );
  for (const name of ['settings-row', 'radio-group', 'checkbox-group'])
    entries[name] = entries.field;
  entries['table-scroll'] = entries.table;
  entries['rolling-text'] = entries['rolling-number'];
  entries['card-pile'] = entries['card-stack'];
  const start = id('enhanceWith.js');
  for (const key of [
    start,
    ...Object.values(entries),
    ...chunks.flatMap(([, chunk]) => chunk.deps),
  ]) {
    if (!files.has(key)) throw new Error(`Missing Forma JavaScript chunk: ${key}`);
  }
  return { entries, start, chunks: Object.fromEntries(chunks) };
}
