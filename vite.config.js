import { globSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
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

export default defineConfig({
  plugins: [nativeDistribution()],
  resolve: {
    alias: [{ find: /^@forma-ui\/react$/, replacement: local('./packages/react/src/index.ts') }],
  },
  // The "Vary: Origin" that CORS adds makes Safari fetch a preloaded font a second time.
  server: { cors: false },
  build: {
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
