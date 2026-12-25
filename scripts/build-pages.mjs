import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runnerImport } from 'vite';
import { addressOf, linked, routeIn } from '../catalog/addresses.ts';
import { agentPages } from './agent-pages.mjs';

/*
  A file for every page of the docs, made from index.html: with its own title and description, and
  with its heading where the script draws it later. So a search engine, a preview of a link and a
  browser without JavaScript get the page itself, and nothing moves when the script arrives.
*/
const readSource = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const isComponent = (route) =>
  addressOf(route).startsWith('/components/') && route !== 'components';

/** Puts a text after the first group of a pattern, in place of the rest that it finds. */
function put(html, pattern, text) {
  if (!pattern.test(html)) throw new Error('index.html has no place for ' + pattern);
  return html.replace(pattern, (_, before) => before + text);
}

/** What follows the heading while there is no JavaScript. */
async function withoutScript(route, intros, release) {
  const list = '<a href="/components/">All components</a>';
  const note = (text) => `<p data-fui="text">${text} ${list}</p>`;
  if (route === 'installation') {
    const { version } = JSON.parse(await readSource('package.json'));
    const template = await readSource('catalog/without-script/installation.html');
    return template
      .replaceAll('{{version}}', version)
      .replace(/<!-- downloads -->([^]*?)<!-- end downloads -->/, release ? '$1' : '');
  }
  if (route === 'showcase') return readSource('catalog/without-script/showcase.html');
  if (route === 'components') {
    const links = Object.keys(intros)
      .filter(isComponent)
      .sort((left, right) => intros[left].name.localeCompare(intros[right].name))
      .map((id) => `<li><a href="${addressOf(id)}">${escape(intros[id].name)}</a></li>`);
    return `<ul>${links.join('')}</ul>`;
  }
  if (!isComponent(route))
    return note('The rest of this page is drawn with JavaScript, which is off here.');
  const html = (await readSource(`catalog/snippets/${route}.html`)).trim();
  return (
    `<div class="without-script-example">${html}</div>` +
    `<pre tabindex="0"><code>${escape(html)}</code></pre>` +
    note('The options and the other examples are drawn with JavaScript, which is off here.')
  );
}

const notFound = {
  name: 'Page not found',
  frame: ['article.page-intro not-found', 'header.doc-heading'],
};

/** The file of one page. A route without an intro gets the page for unknown addresses. */
async function pageFrom(html, route, intros, release = false) {
  const known = Object.hasOwn(intros, route);
  const { name, text, frame, wide, section } = known ? intros[route] : notFound;
  const words = text ? renderToStaticMarkup(createElement('p', null, text)) : '';
  const heading = frame.reduceRight(
    (inside, part) => {
      const [tag, names] = part.split('.');
      return `<${tag}${names ? ` class="${names}"` : ''}>${inside}</${tag}>`;
    },
    `<h1>${escape(name)}</h1>${words}`,
  );
  const plain = known
    ? `<noscript><div class="without-script">${await withoutScript(route, intros, release)}</div></noscript>`
    : '';
  let page = put(html, /()<!-- page -->[^]*<!-- \/page -->/, heading + plain);
  page = put(page, /(<main id="main-content" class="still")[^>]*/, wide ? ' data-wide="true"' : '');
  page = put(page, /(<title>)[^<]*/, escape(name) + ' · Forma UI');
  page = put(page, /(<meta\s+property="og:title"\s+content=")[^"]*/, escape(name));
  if (words) {
    const more = isComponent(route)
      ? ' With options and examples for Tailwind, HTML and React.'
      : '';
    const about = (words + more)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .replaceAll('"', '&quot;');
    page = put(page, /(<meta\s+name="description"\s+content=")[^"]*/, about);
    page = put(page, /(<meta\s+property="og:description"\s+content=")[^"]*/, about);
  }
  if (section)
    page = put(
      page,
      new RegExp(`(<nav class="top-links"[^]*?<a href="${addressOf(section)}")`),
      ' aria-current="true"',
    );
  return page;
}

/**
 * SITE_URL is where a build will stand: https://example.com or https://example.github.io/forma-ui.
 * Without it nothing in the pages names a host, and they stand at the top of one.
 */
export function siteOf(address) {
  if (!address) return { top: '/' };
  const site = new URL(address.replace(/\/*$/, '/'));
  return { top: site.pathname, full: (path) => new URL(path.replace(/^\//, ''), site).href };
}

/** The links of a page start where the site does. The code to copy in it does not. */
const startingAt = (top, page) =>
  page
    .split(/(<pre\b[^]*?<\/pre>)/)
    .map((part, index) =>
      index % 2 ? part : linked(part, top).replaceAll(' href="/"', ` href="${top}"`),
    )
    .join('');

/** With SITE_URL, the full addresses that search engines and previews of links ask for. */
function withSite(page, route, { top, full }) {
  if (!full) return page;
  const address = escape(full(addressOf(route)));
  const links = `<link rel="canonical" href="${address}"><meta property="og:url" content="${address}">`;
  const image = /(<meta property="og:image" content=")(?=\/)/;
  return put(startingAt(top, page), image, new URL(address).origin).replace(
    '</head>',
    links + '</head>',
  );
}

/** `vite preview` answers an unknown address with 404.html, as hosts do. */
export const unknownPage = () => ({
  name: 'forma-unknown-page',
  configurePreviewServer({ config, middlewares }) {
    const file = join(resolve(config.root, config.build.outDir), '404.html');
    // By now the address of a page that exists has become the name of its file.
    return () =>
      middlewares.use(async (request, response, next) => {
        if (request.url.split('?')[0].endsWith('.html')) return next();
        response.writeHead(404, { 'content-type': 'text/html' });
        response.end(await readFile(file));
      });
  },
});

export function docsPages(resolveOptions) {
  let intros;
  let release;
  let outDir;
  const read = async () => {
    const { module } = await runnerImport(
      fileURLToPath(new URL('../catalog/intros.tsx', import.meta.url)),
      { configFile: false, resolve: resolveOptions },
    );
    return module.intros;
  };
  return {
    name: 'forma-docs-pages',
    configResolved(config) {
      release = config.mode === 'release';
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer({ watcher, middlewares }) {
      let docs;
      watcher.on('all', (_, path) => {
        if (/[\\/](catalog|skills)[\\/]/.test(path)) docs = undefined;
      });
      middlewares.use(async (request, response, next) => {
        const path = request.url.split('?')[0].slice(1);
        if (
          !/^(?:llms\.txt|forma-ui-catalog\.json|skills\/forma-ui\/SKILL\.md|components\/[\w-]+(?:\/[\w-]+)?\.md)$/.test(
            path,
          )
        )
          return next();
        try {
          const text = (await (docs ??= agentPages())).get(path);
          if (!text) {
            response.writeHead(404);
            return response.end();
          }
          const type = path.endsWith('.json')
            ? 'application/json'
            : path.endsWith('.md')
              ? 'text/markdown'
              : 'text/plain';
          response.setHeader('Content-Type', type + '; charset=utf-8');
          response.end(text);
        } catch (error) {
          docs = undefined;
          next(error);
        }
      });
      watcher.on('change', (file) => {
        if (/catalog[\\/](intros|registry|families|addresses)/.test(file)) intros = undefined;
      });
    },
    // While developing, the server answers every unknown address with index.html.
    async transformIndexHtml(html, { path, originalUrl, server }) {
      if (!server || path !== '/index.html') return;
      const route = routeIn((originalUrl ?? '/').split(/[?#]/)[0].replace(/index\.html$/, ''));
      if (route === 'overview') return;
      return pageFrom(html, route, (intros ??= await read()));
    },
    async writeBundle() {
      const site = siteOf(process.env.SITE_URL);
      const start = await readFile(join(outDir, 'index.html'), 'utf8');
      const [all, docs] = await Promise.all([read(), agentPages()]);
      const write = async (file, page) => {
        await mkdir(dirname(join(outDir, file)), { recursive: true });
        await writeFile(join(outDir, file), page);
      };
      await Promise.all([
        ...Array.from(docs, ([path, text]) => write(path, text)),
        write('index.html', withSite(start, 'overview', site)),
        // Most hosts answer an unknown address with this file.
        write('404.html', startingAt(site.top, await pageFrom(start, '', all))),
        ...Object.keys(all).map(async (route) =>
          write(
            addressOf(route).slice(1) + 'index.html',
            withSite(await pageFrom(start, route, all, release), route, site),
          ),
        ),
      ]);
      if (!site.full) return;
      const places = ['overview', ...Object.keys(all)]
        .map((route) => `<url><loc>${escape(site.full(addressOf(route)))}</loc></url>`)
        .join('\n');
      await write(
        'sitemap.xml',
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${places}\n</urlset>\n`,
      );
      await write('robots.txt', `Sitemap: ${site.full('sitemap.xml')}\n`);
    },
  };
}
