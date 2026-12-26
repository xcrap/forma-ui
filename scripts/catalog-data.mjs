import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

/** What the pages of the docs are made from, for a check that needs no browser. */
export async function catalogData({ agent = false } = {}) {
  const agentExports = agent
    ? `
      export { addressOf } from './catalog/addresses';
      export { guides } from './catalog/registry';
      export { guideSections } from './catalog/guide-sections';
      export { recipes } from './catalog/recipes';
      export { exportsFor, allExportsFor } from './catalog/exports';
      export { searchWords } from './catalog/search-words';
      export { notes, overviewNames, titleFor } from './catalog/example-descriptions';
      export { keyboard } from './catalog/components/keyboard';
      export { propsIn } from './catalog/components/reference-groups';
      export { names as themeVariables } from './catalog/components/token-names';
      export { styling } from './catalog/styling';
      export { parts, selectorOf } from './catalog/styling/parts';
      export { partProps, propTypes } from './catalog/prop-types';
      export { packageImports, tailwindCode, tailwindFrameFor } from './catalog/tailwind';
      export { measureFrame, sampleSelector, withStyles } from './catalog/example-styles';`
    : '';
  const { outputFiles } = await build({
    stdin: {
      contents: `
        export { attributeOf, entries, isPattern } from './catalog/registry';
        export { reference } from './catalog/reference';
        export { everything, sections } from './catalog/destinations';
        export { find } from './catalog/search';
        export { variableOwners } from './catalog/variable-owners';
        export { attributeOwners, pageAttributes } from './catalog/documented-attributes';
        export { intros } from './catalog/intros';
        ${agentExports}`,
      resolveDir: fileURLToPath(new URL('..', import.meta.url)),
      loader: 'ts',
    },
    bundle: true,
    loader: { '.css': 'text' },
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
  });
  return import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
  );
}
