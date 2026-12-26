import { build, transform } from 'esbuild';

const react = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'formafui/react',
  'formafui/words',
];
const imports = {
  HTML: ['formafui'],
  React: react,
  Server: [...react, 'react-dom/server.browser'],
};
const define = { 'process.env.NODE_ENV': '"development"' };

// Compile dependencies once per preview. Each classic script still executes them from scratch,
// including React's hooks, Forma's generated ids and any listeners installed by the library.
async function bundle(names) {
  const contents = `
    ${names.map((name, i) => `import * as dep${i} from '${name}';`).join('\n')}
    const modules = new Map([${names.map((name, i) => `['${name}', dep${i}]`).join(',')}]);
    const run = window.__fuiScene;
    delete window.__fuiScene;
    run(name => {
      if (!modules.has(name)) throw new Error('Unknown fixture import ' + name);
      return modules.get(name);
    });`;
  const { outputFiles } = await build({
    stdin: { contents, resolveDir: import.meta.dirname },
    bundle: true,
    write: false,
    format: 'iife',
    minifyWhitespace: true,
    logOverride: { 'empty-import-meta': 'silent' },
    define,
  });
  return outputFiles[0].contents;
}

const path = (mode) => '/__scene-' + mode + '.js';
export const fixtureScripts = {
  name: 'behavior-scripts',
  configurePreviewServer(server) {
    for (const [mode, names] of Object.entries(imports)) {
      let script;
      server.middlewares.use(path(mode), (_request, response, next) => {
        response.setHeader('content-type', 'text/javascript; charset=utf-8');
        (script ??= bundle(names)).then((code) => response.end(code), next);
      });
    }
  },
};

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
  await page.addScriptTag({
    url: path(source.includes('react-dom/server.browser') ? 'Server' : mode),
  });
}
