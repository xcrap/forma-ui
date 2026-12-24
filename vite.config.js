import { globSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defineConfig, runnerImport } from 'vite';
import { browsers, buildForma } from './scripts/build-forma.mjs';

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
    configureServer(server) {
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
    resolveId: (id) => (id === name || id.startsWith(name + '/') ? '\0' + id : undefined),
    load(id) {
      if (!id.startsWith('\0' + name)) return;
      const all = list();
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
        for (const [id, module] of moduleGraph.idToModuleMap)
          if (id.startsWith('\0' + name)) moduleGraph.invalidateModule(module);
        ws.send({ type: 'full-reload' });
      };
      watcher.on('add', renew).on('unlink', renew);
    },
  };
}

/*
  The title of every page, for index.html. Its script shows the one of the address before the first
  paint, so the largest text of a page does not wait for the script that draws the page.
*/
function pageTitles() {
  let titles;
  const read = async () => {
    const { module } = await runnerImport(local('./catalog/intros.tsx'), {
      configFile: false,
      resolve: config.resolve,
    });
    const Fragment = ({ children }) => children;
    const written = Object.entries(module.intros).map(([id, { name, text, frame, wide }]) => [
      id,
      [name, renderToStaticMarkup(createElement(Fragment, null, text)), frame, wide ? 1 : 0],
    ]);
    // Inside a script, a tag in a text must not look like the end of it.
    return JSON.stringify(Object.fromEntries(written)).replaceAll('<', '\\u003c');
  };
  return {
    name: 'forma-page-titles',
    async transformIndexHtml(html, { path }) {
      if (path !== '/index.html') return;
      titles ??= await read();
      const attrs = { type: 'application/json', id: 'page-titles' };
      return [{ tag: 'script', attrs, children: titles, injectTo: 'head' }];
    },
    configureServer({ watcher }) {
      watcher.on('change', (file) => {
        if (/catalog[\\/](intros|registry|families)/.test(file)) titles = undefined;
      });
    },
  };
}

const config = defineConfig({
  plugins: [nativeDistribution(), exampleFiles(), pageTitles()],
  resolve: {
    alias: [{ find: /^@forma-ui\/react$/, replacement: local('./packages/react/src/index.ts') }],
  },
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
});
export default config;
