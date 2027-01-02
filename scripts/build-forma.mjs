/*
  The ready-made files for plain HTML pages, in dist/forma: node scripts/build-forma.mjs [folder]

  A page names src/index.js and styles/index.css, and the code of the components is in src/parts.
  Beside them is every other file under the name it has in packages/core, for a page that loads
  single components.
*/
import { globSync } from 'node:fs';
import { cp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as buildFiles } from 'esbuild';
import { build as buildEntry } from 'vite';

/** The oldest browsers that the library supports. For older ones `:dir(rtl)` would be rewritten. */
export const browsers = ['chrome123', 'edge123', 'firefox125', 'safari17.5'];

const core = fileURLToPath(new URL('../packages/core', import.meta.url));
const find = (name) =>
  globSync('{src,styles,admin}/**/' + name, {
    cwd: core,
    exclude: ['**/editor-engine-source/**'],
  });

function settings(outdir) {
  return {
    absWorkingDir: core,
    outdir,
    outbase: core,
    minify: true,
    target: browsers,
    tsconfigRaw: {},
  };
}

export async function buildSheets(folder) {
  await buildFiles({
    ...settings(resolve(folder)),
    entryPoints: find('*.css'),
    bundle: true,
    // Only the spaces: it would turn `* 0.25rem` into `/ 4rem`, which no browser accepts.
    minify: false,
    minifyWhitespace: true,
    // Files of their own, so a page only loads the icons and the letters that it shows.
    external: ['*.svg', '*.woff2'],
  });
}

export async function buildForma(folder) {
  const outdir = resolve(folder);
  await rm(outdir, { recursive: true, force: true });
  for (const file of ['LICENSE', 'THIRD-PARTY-NOTICES.md', ...find('*.{svg,woff2,txt}')])
    await cp(resolve(core, file), resolve(outdir, file));

  await buildFiles({ ...settings(outdir), entryPoints: find('*.js') });
  await buildSheets(outdir);

  // Takes the place of the small src/index.js. Its parts come when a page needs them.
  await buildEntry({
    configFile: false,
    root: core,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: outdir,
      emptyOutDir: false,
      target: browsers,
      lib: { entry: 'src/index.js', formats: ['es'] },
      rolldownOptions: {
        // Its address may get a version or a fingerprint, so no part imports it: that would be a second
        // copy. What they share is a part of its own, and is there only once.
        preserveEntrySignatures: 'strict',
        output: {
          entryFileNames: 'src/index.js',
          chunkFileNames: 'src/parts/[name]-[hash].js',
          minify: true,
          comments: { legal: true, annotation: false, jsdoc: false },
          codeSplitting: {
            // All that index.js imports, and six tiny files that only parts share. One request a part.
            groups: [
              {
                name: 'shared',
                test: /[\\/](common|enhance|command-open|direction-icon|edge-scroll|flip|ignore-click|number-text|sway)\.js$/,
              },
              // Together, or the springs would only be asked for once the rest has come.
              { name: 'coast', test: /[\\/](coast|springs)\.js$/ },
            ],
          },
        },
      },
    },
  });
}

if (process.argv[1] === import.meta.filename) {
  const folder = process.argv[2] ?? fileURLToPath(new URL('../dist/forma', import.meta.url));
  await buildForma(folder);
  // index.js needs this one at once, and its name changes with its content.
  const [shared] = globSync('src/parts/shared-*.js', { cwd: folder });
  console.log(`For the head of a page: <link rel="modulepreload" href="/forma/${shared}" />`);
}
