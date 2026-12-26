import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';

const react = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'formafui/react',
  'formafui/words',
];
const scripts = {
  HTML: dependencies(['formafui']),
  React: dependencies(react),
  Server: dependencies([...react, 'react-dom/server.browser']),
  reset: entry('reset'),
  'late-development': entry('late'),
  'late-production': entry('late', 'production'),
};
const define = { 'process.env.NODE_ENV': '"development"' };

function entry(name, env = 'development') {
  return {
    entryPoints: [fileURLToPath(new URL(`behaviors/${name}-scenes.jsx`, import.meta.url))],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': JSON.stringify(env) },
  };
}

function dependencies(names) {
  const contents = `
    ${names.map((name, i) => `import * as dep${i} from '${name}';`).join('\n')}
    const modules = new Map([${names.map((name, i) => `['${name}', dep${i}]`).join(',')}]);
    const run = window.__fuiScene;
    delete window.__fuiScene;
    run(name => {
      if (!modules.has(name)) throw new Error('Unknown fixture import ' + name);
      return modules.get(name);
    });`;
  return { stdin: { contents, resolveDir: import.meta.dirname } };
}

// Compile each script once per preview. Every page still executes it from scratch,
// including React's hooks, Forma's generated ids and any listeners installed by the library.
async function bundle(options) {
  const { outputFiles } = await build({
    bundle: true,
    write: false,
    format: 'iife',
    minifyWhitespace: true,
    logOverride: { 'empty-import-meta': 'silent' },
    define,
    ...options,
  });
  return outputFiles[0].contents;
}

const path = (mode) => '/__scene-' + mode + '.js';

// Playwright routes turn off HTTP caching for the whole page, including every stylesheet,
// font and script on the next visit. Give each document its own address on the preview
// server instead. Keep it until the tab closes so reload and Back can still fetch it.
const documents = new Map();
const tabs = new WeakMap();
let serial = 0;
export function openDocument(page, body, { origin, headers, until } = {}) {
  const path = '/__document-' + ++serial;
  if (!tabs.has(page)) {
    const paths = [];
    tabs.set(page, paths);
    page.once('close', () => {
      for (const address of paths) documents.delete(address);
    });
  }
  tabs.get(page).push(path);
  documents.set(path, { body, headers });
  return page.goto(new URL(path, origin ?? page.url()).href, { waitUntil: until });
}

export const fixtureScripts = {
  name: 'behavior-scripts',
  configurePreviewServer(server) {
    server.middlewares.use((request, response, next) => {
      const document = documents.get(request.url);
      if (!document) return next();
      response
        .writeHead(200, {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          ...document.headers,
        })
        .end(document.body);
    });
    for (const [mode, options] of Object.entries(scripts)) {
      let script;
      server.middlewares.use(path(mode), (_request, response, next) => {
        response.setHeader('content-type', 'text/javascript; charset=utf-8');
        response.setHeader('cache-control', 'private, max-age=3600');
        (script ??= bundle(options)).then((code) => response.end(code), next);
      });
    }
  },
};

export const loadScene = (page, name) => page.addScriptTag({ url: path(name) });

// Only the small scene goes through Playwright. Its imports and the automatic JSX runtime
// resolve against the very same React instance as the components.
export async function runScene(page, mode, source) {
  const { code } = await transform(source, {
    loader: 'jsx',
    jsx: 'automatic',
    format: 'cjs',
    define,
  });
  await page.addScriptTag({ content: `window.__fuiScene = (require) => {\n${code}\n};` });
  await loadScene(page, source.includes('react-dom/server.browser') ? 'Server' : mode);
}
