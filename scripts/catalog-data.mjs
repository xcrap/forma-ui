import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

/** What the pages of the docs are made from, for a check that needs no browser. */
export async function catalogData() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        export { attributeOf, entries, isPattern } from './catalog/registry';
        export { reference } from './catalog/reference';
        export { everything, sections } from './catalog/destinations';
        export { find } from './catalog/search';
        export { intros } from './catalog/intros';`,
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
  });
  return import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
}
