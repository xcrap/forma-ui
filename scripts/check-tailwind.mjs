import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect } from '@playwright/test';
import tailwind from '@tailwindcss/vite';
import { build, preview } from 'vite';
import { browsers } from './build-forma.mjs';

// Exercise installed packages from the consuming directory. No aliases back to the workspace.
export async function checkTailwind(root, browser) {
  const write = (file, text) => writeFile(join(root, file), text);
  const read = (file) => readFile(join(root, file), 'utf8');
  const run = (binary, ...args) => execFileSync(binary, args, { cwd: root, encoding: 'utf8' });
  const fui = join(root, 'node_modules/.bin/fui');
  const cli = join(import.meta.dirname, '../node_modules/.bin/tailwindcss');
  const entry = (
    name,
  ) => `@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;
@import "tailwindcss" source(none);
@import "${name}";
@source "./templates";`;
  const markup = `<!doctype html><html data-fui="page" data-theme="light">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <link rel="icon" href="data:,"><link rel="stylesheet" href="/app.css">
    <main class="bg-fui-surface">
      <button type="button" class="rounded-fui-full px-8 w-full sm:w-auto" data-fui="button" data-dialog-open="review">Review</button>
      <dialog data-fui="dialog" id="review" aria-label="Review"><button type="button" data-fui="button" data-dialog-close>Done</button></dialog>
      <span data-fui="icon" data-icon="calendar"></span>
      <p class="text-fui-muted">Note</p>
    </main>
    <script type="module">import {enhance} from '@forma-ui/core'; enhance();</script>`;
  await mkdir(join(root, 'templates'));
  await write('templates/page.php', '<button type="button" data-fui="button">Save</button>');
  await write('app.css', entry('@forma-ui/tailwind'));
  const compile = (output) => run(cli, '-i', 'app.css', '-o', output, '--minify');
  compile('full.css');
  run(fui, '--out', 'forma.css', 'templates');
  await write('app.css', entry('./forma.css'));
  compile('small.css');
  // The host may prefix all utilities or clear its palette. Neither option
  // should affect the library's own component declarations.
  for (const sheet of ['@forma-ui/tailwind', './forma.css']) {
    await write(
      'app.css',
      entry(sheet).replace('source(none)', 'prefix(tw) source(none)') +
        '\n@source inline("tw:bg-fui-surface");',
    );
    compile('prefix.css');
    const prefixed = await read('prefix.css');
    assert.match(prefixed, /tw\\:bg-fui-surface/);
    assert.match(prefixed, /data-fui=.?button/);
    await write('app.css', entry(sheet) + '\n@theme { --color-*: initial; }');
    compile('reset.css');
    assert.match(await read('reset.css'), /data-fui=.?button/);
  }
  await write('app.css', entry('./forma.css'));
  const full = await read('full.css');
  const small = await read('small.css');
  assert.match(full, /data-fui=.?kanban/);
  // The shared density reset excludes charts and tables even when neither is present.
  assert.doesNotMatch(
    small.replaceAll(/:not\([^()]*\)/g, ''),
    /data-fui=.?(kanban|editor|date-picker|chart)\b/,
  );
  assert.ok(small.length < full.length / 4);
  console.log(
    `Tailwind CLI gzip: full ${gzipSync(full).length} bytes, button ${gzipSync(small).length} bytes.`,
  );

  await write('templates/page.php', markup);
  await write('templates/component.tsx', "import { DatePicker as Day } from '@forma-ui/react';");
  run(fui, '--out', 'forma.css', '--include', 'toast', '--public-dir', 'public', 'templates');
  compile('public/cli.css');
  const css = await read('public/cli.css');
  for (const name of ['button', 'calendar', 'date-picker', 'toast', 'dialog'])
    assert.match(css, new RegExp('data-fui=.?' + name + '\\b'));
  const urls = Array.from(css.matchAll(/url\(["']?(\/forma-assets\/[^"')]+)["']?\)/g), (m) => m[1]);
  assert.ok(
    urls.some((path) => path.endsWith('.woff2')) && urls.some((path) => path.endsWith('.svg')),
  );
  for (const url of urls) assert.ok((await readFile(join(root, 'public', url))).length > 0, url);
  await write('index.html', markup);
  run(fui, '--out', 'forma.css', 'templates');
  const config = {
    root,
    configFile: false,
    logLevel: 'error',
    build: { cssTarget: browsers, outDir: 'tailwind-dist' },
  };
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  const capture = async (origin) => {
    await page.goto(origin);
    const button = page.getByRole('button', { name: 'Review' });
    await expect(button).toHaveCSS('padding-left', '32px');
    await expect(button).toHaveCSS('display', 'inline-flex');
    await expect(page.locator('[data-fui=icon]')).not.toHaveCSS('mask-image', 'none');
    await button.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByText('Done').click();
    await expect(button).toBeFocused();
    await page.mouse.move(0, 700);
    const result = [];
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const mode of ['light', 'dark']) {
        await page.evaluate((mode) => (document.documentElement.dataset.theme = mode), mode);
        await page.evaluate(() => document.fonts.ready);
        result.push(
          await page.evaluate(() => {
            const button = document.querySelector('button');
            const style = getComputedStyle(button);
            for (const animation of button.getAnimations()) animation.finish();
            return [
              button.offsetWidth,
              style.backgroundColor,
              style.color,
              style.borderRadius,
              getComputedStyle(document.querySelector('p')).color,
              getComputedStyle(document.querySelector('main')).backgroundColor,
            ];
          }),
        );
      }
    }
    assert.equal(result[0][0], 390);
    assert.ok(result[2][0] < 390);
    assert.notEqual(result[0][1], result[1][1]);
    assert.notEqual(result[0][4], result[1][4]);
    return result;
  };
  let reference;
  for (const file of ['@forma-ui/tailwind', './forma.css']) {
    await write('app.css', entry(file));
    await build({ ...config, plugins: [tailwind()] });
    const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } });
    try {
      const result = await capture(server.resolvedUrls.local[0]);
      if (reference) assert.deepEqual(result, reference);
      reference = result;
    } finally {
      await server.close();
    }
  }
  await page.close();
  assert.deepEqual(errors, []);
  console.log(
    'Packed Tailwind styles passed CLI, assets, Vite, theme, utility and interaction checks.',
  );
}
