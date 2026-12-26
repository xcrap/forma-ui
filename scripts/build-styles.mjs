import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { compile } from 'tailwindcss';

const core = new URL('../packages/core/', import.meta.url);
const read = (file) => readFile(new URL(file, core), 'utf8');

/**
 * Compile the same Tailwind definitions to ordinary CSS for <link>, npm and Shadow DOM.
 * Keep the original module boundaries and asset locations, including optional stylesheets.
 * The standalone package supplies its own tokens and never installs a page reset.
 */
export async function buildStyles() {
  const tokens = await read('../tailwind/tokens.css');
  const importsOf = async (path) =>
    Array.from((await read(path)).matchAll(/@import '\.\/([\w-]+\.css)'/g), (m) => m[1]);
  const files = await importsOf('tailwind/index.css');
  assert.deepEqual(
    await importsOf('styles/index.css'),
    ['typography.css', 'tokens.css', ...files],
    'Keep the standalone and Tailwind components in the same cascade order',
  );
  if (!files.length) throw new Error('No Forma component styles found');
  for (const name of files) {
    const source = await read('tailwind/' + name);
    // Keep references to the icon and flag atlases in the same place in the cascade.
    const imports = source.match(/^(?:@import [^;]+;\s*)+/)?.[0] ?? '';
    const sheet = await compile(tokens + '\n' + source.slice(imports.length));
    // Where @property is missing, as in Firefox before 128, Tailwind gives each of these variables
    // its first value in a layer of its own. After ours that layer would win over every component.
    const css = (imports + sheet.build([]))
      .replace(/^@layer properties;\n/m, '')
      .replace(/^@layer properties \{/gm, '@layer fui.tokens {');
    const file = new URL('styles/' + name, core);
    const previous = await readFile(file, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (previous !== css) await writeFile(file, css);
  }
}

if (process.argv[1] === import.meta.filename) await buildStyles();
