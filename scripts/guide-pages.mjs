import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizePath, runnerImport } from 'vite';

// Vite names every file with forward slashes, also on Windows.
const local = (path) => normalizePath(fileURLToPath(new URL('../' + path, import.meta.url)));
/** The React package from its sources. The pages are also drawn before it has been built. */
export const alias = [
  { find: /^formafui\/react$/, replacement: local('packages/react/src/index.ts') },
];

const plain = (name) => local('catalog/without-script/' + name);
/** The guides are drawn with the parts that need no script, where they ask for the usual ones. */
const parts = [
  /^\.\/(?:CodeBlock|GuidePage|NativePreview|language)$/,
  /^\.\.\/(?:navigate|place)$/,
  // formafui/react, which has its real address by now.
  /[\\/]packages[\\/]react[\\/]src[\\/]index\.ts$/,
];
const plainParts = {
  name: 'forma-plain-parts',
  enforce: 'pre',
  resolveId(id, from = '') {
    // The page has its styles already.
    if (id.endsWith('.css')) return '\0no-styles';
    if (/[\\/]catalog[\\/]components[\\/]Guides\w*\.tsx$/.test(from))
      return parts.some((part) => part.test(id)) ? plain('parts.tsx') : undefined;
  },
  load: (id) => (id === '\0no-styles' ? '' : undefined),
};

/** A guide or a list, from the parts in catalog/without-script. */
const drawPlain = (page) =>
  renderToStaticMarkup(createElement(page))
    // The heading of the page is there already, and so is an address for each part of it.
    .replace(/<header class="doc-heading">[^]*?<\/header>/, '')
    // What a choice is answered with. Nothing can be chosen here.
    .replace(/<p[^>]* aria-live=[^>]*>[^]*?<\/p>/g, '')
    .replaceAll(' id="doc-', ' id="');

/**
 * What the pages are called, and the HTML of the guides and lists as they are without a script. And
 * the files that were read for it, without those that Node keeps.
 */
export async function guidePages(mode = 'production') {
  const { module, dependencies } = await runnerImport(plain('pages.tsx'), {
    configFile: false,
    mode,
    resolve: { alias },
    // Read from the files each time. Node keeps what it imports, so a server that runs for days would
    // draw the pages with the library as it was when it started.
    environments: { inline: { resolve: { noExternal: [/^formafui(?:\/|$)/] } } },
    plugins: [plainParts],
  });
  const { intros, guides, pages, shortPages } = module;
  const drawn = (all) =>
    Object.fromEntries(Object.entries(all).map(([id, page]) => [id, drawPlain(page)]));
  return {
    intros,
    guides,
    files: dependencies,
    pages: drawn(pages),
    shortPages: drawn(shortPages),
  };
}
