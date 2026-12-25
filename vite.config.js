import { globSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { buildStyles } from './scripts/build-styles.mjs';
import { defineConfig } from 'vite';
import { browsers, buildForma } from './scripts/build-forma.mjs';
import { linked } from './catalog/addresses.ts';
import { docsPages, siteOf, unknownPage } from './scripts/build-pages.mjs';
import { catalogData } from './scripts/catalog-data.mjs';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));

// Every index.html under examples/html is a showcase page of its own, at any depth.
const showcase = Object.fromEntries(
  globSync('examples/html/**/index.html', { cwd: local('./') }).map((page) => [
    page.split(/[\\/]/).slice(1, -1).join('-'),
    local('./' + page),
  ]),
);

/*
  Previews and snippets load /forma/, the paths in the HTML installation guide. A build has the
  ready-made files there. While developing, they are the sources, so a change shows at once.
*/
function nativeDistribution() {
  let outDir;
  return {
    name: 'forma-native-distribution',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir, 'forma');
    },
    async configureServer(server) {
      await buildStyles();
      server.watcher.on('change', async (file) => {
        if (
          file.includes('/packages/core/tailwind/') ||
          file.endsWith('/packages/tailwind/tokens.css')
        )
          await buildStyles();
      });
      server.middlewares.use((request, _response, next) => {
        if (request.url?.startsWith('/forma/'))
          request.url = request.url.replace('/forma/', '/packages/core/');
        next();
      });
    },
    async writeBundle() {
      // Standalone examples and copyable snippets use this same public media path.
      await cp(local('./examples/html/art'), resolve(outDir, '../examples/html/art'), {
        recursive: true,
      });
      await buildForma(outDir);
    },
  };
}

/*
  The examples of the docs, by component: `virtual:examples` lists them, and has one file each for
  their HTML, their React source and their React components. So the page of a component asks for a
  single file and is drawn in one piece.
*/
function exampleFiles() {
  const name = 'virtual:examples';
  const catalog = local('./catalog');
  const endings = { html: '.html?raw', tsx: '.tsx?raw', react: '.tsx' };
  // The index and every component module share the same list of example files.
  let examples;
  function list() {
    const found = {};
    for (const file of globSync('{snippets/*,variants/*/*}.html', { cwd: catalog }).sort()) {
      const [folder, id, slug] = file.slice(0, -'.html'.length).split(/[\\/]/);
      (found[id] ??= []).push(folder === 'variants' ? slug : '');
    }
    return found;
  }
  return {
    name: 'forma-example-files',
    buildStart() {
      examples = undefined;
    },
    resolveId: (id) => (id === name || id.startsWith(name + '/') ? '\0' + id : undefined),
    load(id) {
      if (!id.startsWith('\0' + name)) return;
      const all = (examples ??= list());
      const [, component, kind] = id.match(/\/(.+)-(html|tsx|react)$/) ?? [];
      if (!component) {
        const parts = Object.entries(all).map(([id, names]) => {
          const loads = Object.keys(endings).map(
            (kind) => `${kind}: () => import('${name}/${id}-${kind}').then((file) => file.default)`,
          );
          return `'${id}': { names: ${JSON.stringify(names)}, ${loads.join(', ')} }`;
        });
        return `export default { ${parts.join(',\n')} };`;
      }
      const lines = all[component].map((slug, index) => {
        const file = slug ? `variants/${component}/${slug}` : `snippets/${component}`;
        return `import part${index} from ${JSON.stringify(`${catalog}/${file}${endings[kind]}`)};`;
      });
      const parts = all[component].map((slug, index) => `${JSON.stringify(slug)}: part${index}`);
      return `${lines.join('\n')}\nexport default { ${parts.join(', ')} };`;
    },
    configureServer({ watcher, moduleGraph, ws }) {
      // A new example, or one that is gone, changes the list itself.
      const renew = (file) => {
        if (!/catalog[\\/](snippets|variants)[\\/]/.test(file)) return;
        examples = undefined;
        for (const [id, module] of moduleGraph.idToModuleMap)
          if (id.startsWith('\0' + name)) moduleGraph.invalidateModule(module);
        ws.send({ type: 'full-reload' });
      };
      watcher.on('add', renew).on('unlink', renew);
    },
  };
}

/*
  The site and its examples write addresses from the top of a host: /components/button/. A build for
  a place below that, such as GitHub Pages, puts its own start in front. A file that is asked for as
  text (?raw) is code to copy, and stays.
*/
const ownLinks = (top) => ({
  name: 'forma-own-links',
  apply: 'build',
  enforce: 'pre',
  transform: {
    filter: { id: /[\\/]catalog[\\/].+\.tsx?$/ },
    handler: (code) => (top === '/' ? null : { code: linked(code, top), map: null }),
  },
});

const { top } = siteOf(process.env.SITE_URL);
const alias = [{ find: /^formafui\/react$/, replacement: local('./packages/react/src/index.ts') }];

export default defineConfig(({ command, isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  base: command === 'build' ? top : '/',
  plugins: [
    tailwindcss({ optimize: false }),
    {
      name: 'forma-search-variables',
      async load(id) {
        if (!id.endsWith('/catalog/variable-owners.ts')) return;
        // Keep the styling controls and descriptions out of the initial page.
        for (const file of globSync('catalog/styling/*.ts')) this.addWatchFile(resolve(file));
        const { variableOwners } = await catalogData();
        return 'export const variableOwners = ' + JSON.stringify(variableOwners);
      },
    },
    nativeDistribution(),
    exampleFiles(),
    ownLinks(top),
    docsPages({ alias }),
    unknownPage(),
  ],
  resolve: { alias },
  // The "Vary: Origin" that CORS adds makes Safari fetch a preloaded font a second time.
  server: { cors: false },
  build: {
    // The looks are files of their own. As addresses in the script a strict site would refuse them.
    assetsInlineLimit: (file) => (file.endsWith('.css') ? false : undefined),
    // Older targets rewrite :dir(rtl) as a list of languages, so dir="rtl" alone stops matching.
    cssTarget: browsers,
    rolldownOptions: {
      input: {
        catalog: local('./index.html'),
        ...showcase,
      },
    },
  },
}));
