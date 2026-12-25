import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runnerImport } from 'vite';
import { addressOf, linked, routeIn } from '../catalog/addresses.ts';
import { agentCatalog } from './agent-catalog.mjs';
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

/** A guide or a list, from the parts in catalog/without-script. */
const drawPlain = (page) =>
  renderToStaticMarkup(createElement(page))
    // The heading of the page is there already, and so is an address for each part of it.
    .replace(/<header class="doc-heading">[^]*?<\/header>/, '')
    // What a choice is answered with. Nothing can be chosen here.
    .replace(/<p[^>]* aria-live=[^>]*>[^]*?<\/p>/g, '')
    .replaceAll(' id="doc-', ' id="');

/** The Markdown version of a page, for a reader that asks for text. Not every page has one. */
const markdownOf = (route, { pages }) =>
  isComponent(route) || (route !== 'guides' && Object.hasOwn(pages, route))
    ? addressOf(route).slice(1, -1) + '.md'
    : undefined;

/** The example of a component, at work. It stands alone, so no rule for the text reaches it. */
const exampleOf = async (route) =>
  isComponent(route)
    ? `<div class="without-script-example">${await readSource(`catalog/snippets/${route}.html`)}</div>`
    : '';

/** What follows the heading while there is no JavaScript. */
async function withoutScript(route, { intros, pages, catalog }) {
  const list = '<a href="/components/">All components</a>';
  if (Object.hasOwn(pages, route)) return drawPlain(pages[route]);
  if (route === 'showcase') return readSource('catalog/without-script/showcase.html');
  if (route === 'components') {
    const links = Object.keys(intros)
      .filter(isComponent)
      .sort((left, right) => intros[left].name.localeCompare(intros[right].name))
      .map((id) => `<li><a href="${addressOf(id)}">${escape(intros[id].name)}</a></li>`);
    return `<ul>${links.join('')}</ul>`;
  }
  const { examples, api, keyboard } = catalog.components.find(({ id }) => id === route);
  const html = (await readSource(`catalog/snippets/${route}.html`)).trim();
  const code = (text) => text && `<code>${escape(text)}</code>`;
  const rows = api.map(
    (row) =>
      `<tr><th scope="row">${code(row.html)}</th><td>${code(row.react)}</td><td>${escape(row.detail)}</td></tr>`,
  );
  const others = examples
    .filter(({ id }) => id !== 'default')
    .map(({ id, name }) => `<li><a href="/components/${route}/${id}.md">${escape(name)}</a></li>`);
  return [
    `<pre tabindex="0"><code>${escape(html)}</code></pre>`,
    `<p>The same in Tailwind and React, and every part and variable, is in the <a href="/components/${route}.md">text version of this page</a>.</p>`,
    others.length && `<h2 id="examples">More examples, as text</h2><ul>${others.join('')}</ul>`,
    '<h2 id="reference">API reference</h2>',
    `<table><thead><tr><th scope="col">HTML</th><th scope="col">React</th><th scope="col">What it does</th></tr></thead><tbody>${rows.join('')}</tbody></table>`,
    keyboard.length &&
      `<h2 id="keyboard">Keyboard</h2><ul>${keyboard.map((text) => `<li>${escape(text)}</li>`).join('')}</ul>`,
    `<p>${list}</p>`,
  ]
    .filter(Boolean)
    .join('');
}

const notFound = {
  name: 'Page not found',
  frame: ['article.page-intro not-found', 'header.doc-heading'],
};

/** The file of one page. A route without an intro gets the page for unknown addresses. */
async function pageFrom(html, route, docs) {
  const { intros } = docs;
  const known = Object.hasOwn(intros, route);
  const { name, text: about, frame, wide, section } = known ? intros[route] : notFound;
  const words = about ? renderToStaticMarkup(createElement('p', null, about)) : '';
  const heading = frame.reduceRight(
    (inside, part) => {
      const [tag, names] = part.split('.');
      return `<${tag}${names ? ` class="${names}"` : ''}>${inside}</${tag}>`;
    },
    `<h1>${escape(name)}</h1>${words}`,
  );
  const plain = known
    ? `<noscript>${await exampleOf(route)}<div class="without-script">${await withoutScript(route, docs)}</div></noscript>`
    : '';
  let page = put(html, /()<!-- page -->[^]*<!-- \/page -->/, heading + plain);
  page = put(page, /(<main id="main-content" class="still")[^>]*/, wide ? ' data-wide="true"' : '');
  page = put(page, /(<title>)[^<]*/, escape(name) + ' · Forma UI');
  page = put(page, /(<meta\s+property="og:title"\s+content=")[^"]*/, escape(name));
  if (words) {
    const more = isComponent(route)
      ? ' With options and examples for Tailwind, HTML and React.'
      : '';
    const line = (words + more)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .replaceAll('"', '&quot;');
    page = put(page, /(<meta\s+name="description"\s+content=")[^"]*/, line);
    page = put(page, /(<meta\s+property="og:description"\s+content=")[^"]*/, line);
  }
  const text = known && markdownOf(route, docs);
  if (text)
    page = page.replace(
      '</head>',
      `<link rel="alternate" type="text/markdown" href="/${text}"></head>`,
    );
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

const plain = (name) =>
  fileURLToPath(new URL('../catalog/without-script/' + name, import.meta.url));
/** The guides are drawn with the parts that need no script, where they ask for the usual ones. */
const parts = [
  /^\.\/(?:CodeBlock|GuidePage|NativePreview|language)$/,
  /^\.\.\/(?:navigate|place)$/,
  // formafui/react, which has its real address by now.
  /[\\/]packages[\\/]react[\\/]src[\\/]index\.ts$/,
];
const plainParts = {
  name: 'forma-plain-parts',
  enforce: 'pre',
  resolveId(id, from = '') {
    // The page has its styles already.
    if (id.endsWith('.css')) return '\0no-styles';
    if (/[\\/]catalog[\\/]components[\\/]Guides\w*\.tsx$/.test(from))
      return parts.some((part) => part.test(id)) ? plain('parts.tsx') : undefined;
  },
  load: (id) => (id === '\0no-styles' ? '' : undefined),
};

export function docsPages(resolveOptions) {
  let drawn;
  let mode;
  let outDir;
  /** All that the pages are written from, and the files for agents. */
  const read = async () => {
    const [{ module }, catalog] = await Promise.all([
      runnerImport(plain('pages.tsx'), {
        configFile: false,
        mode,
        resolve: resolveOptions,
        plugins: [plainParts],
      }),
      agentCatalog(),
    ]);
    const { intros, pages, guides } = module;
    const docs = { intros, pages, catalog };
    const plainGuides = guides.flatMap(({ id, name, description }) => {
      const file = markdownOf(id, docs);
      return file ? [{ file, name, description, html: drawPlain(pages[id]) }] : [];
    });
    return { ...docs, files: await agentPages(catalog, plainGuides) };
  };
  return {
    name: 'forma-docs-pages',
    configResolved(config) {
      mode = config.mode;
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer({ watcher, middlewares }) {
      watcher.on('all', (_, path) => {
        if (/[\\/](catalog|skills)[\\/]/.test(path)) drawn = undefined;
      });
      middlewares.use(async (request, response, next) => {
        const path = request.url.split('?')[0].slice(1);
        if (
          !/^(?:llms\.txt|forma-ui-catalog\.json|skills\/forma-ui\/SKILL\.md|(?:components|guides|patterns)\/[\w-]+(?:\/[\w-]+)?\.md|(?:tokens|themes|patterns)\.md)$/.test(
            path,
          )
        )
          return next();
        try {
          const text = (await (drawn ??= read())).files.get(path);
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
          drawn = undefined;
          next(error);
        }
      });
    },
    // While developing, the server answers every unknown address with index.html.
    async transformIndexHtml(html, { path, originalUrl, server }) {
      if (path !== '/index.html') return;
      const { version } = JSON.parse(await readSource('package.json'));
      html = html.replaceAll('{{version}}', version.split('.').slice(0, 2).join('.'));
      if (!server) return html;
      const route = routeIn((originalUrl ?? '/').split(/[?#]/)[0].replace(/index\.html$/, ''));
      if (route === 'overview') return html;
      return pageFrom(html, route, (drawn ??= await read()));
    },
    async writeBundle() {
      const site = siteOf(process.env.SITE_URL);
      const start = await readFile(join(outDir, 'index.html'), 'utf8');
      const all = await read();
      const write = async (file, page) => {
        await mkdir(dirname(join(outDir, file)), { recursive: true });
        await writeFile(join(outDir, file), page);
      };
      await Promise.all([
        ...Array.from(all.files, ([path, text]) => write(path, text)),
        write('index.html', withSite(start, 'overview', site)),
        // Most hosts answer an unknown address with this file.
        write('404.html', startingAt(site.top, await pageFrom(start, '', all))),
        ...Object.keys(all.intros).map(async (route) =>
          write(
            addressOf(route).slice(1) + 'index.html',
            withSite(await pageFrom(start, route, all), route, site),
          ),
        ),
      ]);
      if (!site.full) return;
      const places = ['overview', ...Object.keys(all.intros)]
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
