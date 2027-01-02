import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { glob, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './engine.mjs';
import { selectLanguage, share, workers } from './catalog-browser.mjs';
import { expect, leave, patience, quietOf, watch } from './patience.mjs';

/*
  GitHub Pages puts the site below its own name, at /forma-ui/, and has nothing above that. This
  builds it for such a place, serves it in the same way and opens every page with all its examples.
  A link, a file or an example that still starts at the top of the host is then not there.
*/
const top = '/forma-ui/';
const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
};

/** The file at a path, as GitHub Pages finds it. */
function fileAt(site, path) {
  if (!path.startsWith(top)) return undefined;
  const file = join(site, decodeURIComponent(path.slice(top.length)));
  if (!existsSync(file)) return undefined;
  if (!statSync(file).isDirectory()) return file;
  const index = join(file, 'index.html');
  return path.endsWith('/') && existsSync(index) ? index : undefined;
}

const folder = await mkdtemp(join(tmpdir(), 'forma-public-check-'));
const site = join(folder, 'forma-ui');
const faults = new Set();
let browser;
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://host');
  const file = fileAt(site, pathname);
  if (!file && pathname !== top + 'not/there/')
    faults.add(`${pathname} is not there, for ${request.headers.referer ?? 'a page'}`);
  const type = types[file ? extname(file) : '.html'] ?? 'text/plain';
  response.writeHead(file ? 200 : 404, { 'content-type': type });
  response.end(await readFile(file ?? join(site, '404.html')));
});

/**
 * Sends every form of a page and of the examples in it, and stops what would leave. A page of such
 * a place can only be read, so a form may lead to another one, as a search does, and never post.
 */
async function send(page) {
  const sent = await Promise.all(
    page.frames().map((frame) =>
      frame
        .evaluate(async () => {
          // One that has come just now cannot be used before it takes the place of its picture.
          const preview = window.frameElement?.closest('.native-preview');
          while (preview?.isConnected && !preview.hasAttribute('data-drawn'))
            await new Promise((resolve) => setTimeout(resolve, 50));
          const leaves = [];
          // Hears of it last, after the page itself.
          const hear = (event) => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            const { target, submitter } = event;
            if (target.getAttribute('action') && target.method === 'get') return;
            leaves.push(submitter?.textContent.trim() || target.outerHTML.slice(0, 80));
          };
          window.addEventListener('submit', hear);
          for (const form of [...document.forms]) {
            if (form.closest('[inert]') || form.method === 'dialog') continue;
            form.noValidate = true;
            const buttons = [...form.elements].filter(
              ({ type, disabled, formMethod }) =>
                type === 'submit' && !disabled && formMethod !== 'dialog',
            );
            for (const button of buttons.length ? buttons : [null])
              if (form.isConnected && (!button || button.form === form)) form.requestSubmit(button);
          }
          window.removeEventListener('submit', hear);
          return leaves;
        })
        .catch((error) => {
          if (!frame.isDetached()) throw error;
          return [];
        }),
    ),
  );
  return sent.flat();
}

/** Every link of a page and of the examples in it, and what its code to copy says. */
async function look(page) {
  const seen = { links: [], code: [] };
  await Promise.all(
    page.frames().map(async (frame) => {
      const found = await frame
        .evaluate((top) => {
          const links = Array.from(
            document.querySelectorAll(
              'a[href], form[action], [data-command], [data-image], img[src]',
            ),
            (node) =>
              ['href', 'action', 'data-command', 'data-image', 'src']
                .map((name) => node.getAttribute(name))
                .find(Boolean),
          );
          const code = Array.from(document.querySelectorAll('pre'), (node) => node.textContent);
          return {
            links: links.filter((link) => /^\/(?!\/)/.test(link)),
            code: code.filter((text) => text.replace(/\w+\.\w+[\w/.@-]*/g, '').includes(top)),
          };
        }, top)
        .catch((error) => {
          if (!frame.isDetached()) throw error;
          return { links: [], code: [] };
        });
      seen.links.push(...found.links);
      seen.code.push(...found.code);
    }),
  );
  return seen;
}

try {
  const built = ['node_modules/vite/bin/vite.js', 'build', '--outDir', site, '--logLevel', 'error'];
  execFileSync(process.execPath, built, {
    cwd: root,
    env: { ...process.env, SITE_URL: 'https://example.github.io' + top },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const map = await readFile(join(site, 'sitemap.xml'), 'utf8');
  const paths = Array.from(map.matchAll(/<loc>([^<]+)/g), ([, address]) => {
    assert.ok(address.startsWith('https://example.github.io' + top), address);
    return new URL(address).pathname;
  });
  assert.ok(paths.length > 80, paths.length + ' pages were found');
  const finished = await Array.fromAsync(
    glob('examples/{html,react}/**/index.html', { cwd: site }),
  );
  assert.ok(finished.length > 20, finished.length + ' pages of the showcase were found');
  paths.push(...finished.sort().map((file) => top + file.replace('index.html', '')));
  const start = await readFile(join(site, 'index.html'), 'utf8');
  for (const name of ['og:url', 'og:image'])
    assert.match(start, new RegExp(`${name}" content="https://example\\.github\\.io${top}`), name);

  browser = await launchChrome();
  const left = share(paths);
  const assigned = left.length;
  // Every occurrence is checked against the same immutable build. Resolve each
  // distinct pathname once while keeping the page and language of every bad link.
  const targets = new Map();
  let links = 0;
  async function worker() {
    // As tall as this, all examples are near enough to be drawn at once.
    const page = await browser.newPage({
      viewport: { width: 1366, height: 16_000 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(patience);
    page.on('pageerror', ({ message }) => faults.add(page.url() + ' ' + message));
    const watched = await watch(page);
    const quiet = quietOf(page);
    try {
      for (let path; (path = left.shift());) {
        await page.goto(origin + path);
        await expect(page.locator('main.still')).toHaveCount(0);
        const languages = await page.getByRole('group', { name: 'Example language' }).count();
        for (const language of languages ? ['HTML', 'React'] : ['']) {
          if (language) await selectLanguage(page, language);
          await quiet();
          // A sample cannot be used before it has taken the place of its picture.
          await expect(
            page
              .locator('.native-preview:not([data-drawn])')
              .filter({ has: page.locator('iframe') }),
          ).toHaveCount(0);
          const seen = await look(page);
          links += seen.links.length;
          for (const link of seen.links) {
            const { pathname } = new URL(link, origin);
            if (!targets.has(pathname)) targets.set(pathname, fileAt(site, pathname));
            if (!targets.get(pathname)) faults.add(`${path} ${language} leads to ${link}`);
          }
          for (const text of seen.code)
            faults.add(`${path} ${language} shows our own address: ${text.slice(0, 200)}`);
          // The finished examples are pages for a server of their own.
          if (!path.includes('/examples/'))
            for (const button of await send(page))
              faults.add(`${path} ${language} sends a form away: ${button}`);
        }
      }
    } catch (error) {
      const frozen = await watched.frozen();
      faults.add(page.url() + ' ' + (frozen ? 'the page ' + frozen : error.message));
    } finally {
      await leave(page);
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  assert.deepEqual([...faults], [], 'Below ' + top);
  assert.ok(links > 1000 || paths.length > assigned, links + ' links were found');

  // From page to page, from an address of before, and to one that never was.
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(patience);
  await page.goto(origin + top);
  // The static page also has this link. Verify in-page navigation once the app is ready.
  await expect(page.locator('#main-content:not(.still)')).toBeVisible();
  await page.evaluate(() => (window.same = true));
  await page.getByRole('link', { name: 'See the components' }).click();
  await expect(page).toHaveURL(origin + top + 'components/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Components');
  assert.ok(await page.evaluate(() => window.same), 'the next page is drawn, not loaded');
  await page.goto(origin + top + '#/button');
  await expect(page).toHaveURL(origin + top + 'components/button/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Button');
  await page.goto(origin + top + 'not/there/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await page.getByRole('link', { name: 'Forma UI home' }).click();
  await expect(page).toHaveURL(origin + top);

  assert.deepEqual([...faults], [], 'Below ' + top);
  console.log(`Opened the site below ${top} and followed ${links} links.`);
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(folder, { recursive: true, force: true });
}
