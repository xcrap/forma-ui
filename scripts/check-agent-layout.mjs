import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { agentCatalog } from './agent-catalog.mjs';

const root = new URL('../', import.meta.url);
const catalog = await agentCatalog();
const snapshot = JSON.stringify(catalog);
const embedded = await readFile(new URL('cli/generated/catalog.json.gz', root));
assert.ok(
  gunzipSync(embedded).toString() === snapshot,
  'Stale embedded examples. Run bun run build:cli.',
);
assert.ok(
  !snapshot.includes(JSON.stringify(fileURLToPath(root)).slice(1, -1)),
  'Build directory in snapshot',
);
assert.ok(
  !/(?:file:\/\/\/|\/Users\/|\/home\/runner\/|[A-Za-z]:\\\\Users\\\\)/.test(snapshot),
  'Machine path in snapshot',
);

// Work from the original documents, independently of the generator's selector engine.
// Never mount a live example or execute scripts from a sample.
const examples = await Promise.all(
  catalog.components.flatMap(({ id, examples }) =>
    examples.map(async (example) => {
      const name =
        example.id === 'default' ? 'snippets/' + id : 'variants/' + id + '/' + example.id;
      const source = await readFile(new URL('catalog/' + name + '.html', root), 'utf8');
      return {
        name,
        source: source.replaceAll('\r\n', '\n').trim() + '\n',
        html: example.html,
        css: example.css,
        tailwind: example.tailwind,
      };
    }),
  ),
);
const { outputFiles } = await build({
  stdin: {
    contents: `
      export {stylesFor, withStyles} from './catalog/example-styles';
      export {tailwindCode, tailwindFrame} from './catalog/tailwind';`,
    resolveDir: fileURLToPath(root),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'formatters',
  loader: { '.css': 'text' },
});

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
try {
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.abort());
  await page.addScriptTag({ content: outputFiles[0].text });
  const errors = await page.evaluate((examples) => {
    const { stylesFor, withStyles, tailwindCode, tailwindFrame } = window.formatters;
    // Chromium serializes selectors and declaration values differently from PostCSS.
    const normalize = (css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      return Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n');
    };
    const errors = [];
    for (const { name, source, html, css, tailwind } of examples) {
      if (normalize(stylesFor(source)) !== normalize(css)) errors.push(name + ' layout CSS');
      if (html !== withStyles(source, css)) errors.push(name + ' HTML');
      if (tailwind !== withStyles(tailwindCode(source, tailwindFrame(source)), css))
        errors.push(name + ' Tailwind');
    }
    return errors;
  }, examples);
  assert.deepEqual(errors, [], 'The offline examples differ from the browser copy button');
  console.log(`Matched layout styles, HTML and Tailwind for ${examples.length} offline examples.`);
} finally {
  await browser.close();
}
