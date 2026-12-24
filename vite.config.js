import { globSync } from 'node:fs';
import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));

// Every index.html under examples/html is a showcase page of its own, at any depth.
const showcase = Object.fromEntries(
  globSync('examples/html/**/index.html', { cwd: local('./') }).map((page) => [
    page.split(/[\\/]/).slice(1, -1).join('-'),
    local('./' + page),
  ]),
);

// Serve exactly the same unbundled modules and CSS demonstrated in the HTML installation guide.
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
      await mkdir(outDir, { recursive: true });
      // Standalone examples and copyable snippets use this same public media path.
      await cp(local('./examples/html/art'), resolve(outDir, '../examples/html/art'), {
        recursive: true,
      });
      for (const directory of ['src', 'styles', 'admin']) {
        await cp(local('./packages/core/' + directory), resolve(outDir, directory), {
          recursive: true,
        });
      }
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
    cssTarget: ['chrome123', 'edge123', 'firefox121', 'safari17.5'],
    rolldownOptions: {
      input: {
        catalog: local('./index.html'),
        ...showcase,
      },
    },
  },
});
