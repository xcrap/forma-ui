import { createHash } from 'node:crypto';
import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import postcss from 'postcss';
import { catalogData } from './catalog-data.mjs';
import { guidePages } from './guide-pages.mjs';
import { markdown } from './markdown.mjs';

const root = new URL('../', import.meta.url);
const read = async (name) => (await readFile(new URL(name, root), 'utf8')).replaceAll('\r\n', '\n');
const unique = (values) => [...new Set(values)];

// Search for a feature even when the example uses the name of a task.
const features = {
  form: 'form submit',
  '[data-clearable]': 'clearable clear button',
  '[data-copyable], [data-copy], [data-copy-from]': 'copyable copy button clipboard',
  '[data-busy], [data-loading], [aria-busy="true"]': 'busy loading spinner',
  '[data-search], input[type="search"]': 'search searchable',
  '[data-sortable]': 'sortable sort',
  '[data-full-width]': 'full width',
  '[data-icon-only]': 'icon only',
  '[required], [data-required]': 'required validation',
  '[aria-invalid="true"], [data-part="error"]': 'error invalid validation',
  '[disabled], [data-disabled], [aria-disabled="true"]': 'disabled',
  '[readonly], [data-readonly]': 'readonly read only',
  '[multiple]': 'multiple',
};
function keywords(frame) {
  const words = [];
  for (const [selector, names] of Object.entries(features)) {
    if (frame.querySelector(selector)) words.push(...names.split(' '));
  }
  for (const key of ['appearance', 'tone', 'variant', 'orientation', 'layout']) {
    for (const node of frame.querySelectorAll('[data-' + key + ']'))
      words.push(node.getAttribute('data-' + key));
  }
  return unique(words.filter(Boolean)).sort();
}

// Native release runners build the executable before a browser or React dist exists.
// A detached document handles selectors. It never loads an image or runs sample scripts.
function layoutFor(preview, { sampleSelector, measureFrame }) {
  const { document } = parseHTML('<html></html>');
  const sheet = postcss.parse(preview);
  const widths = [];
  for (const rule of sheet.nodes) {
    if (rule.type !== 'rule' || !rule.selector.startsWith('[data-preview-content]')) continue;
    const style = {};
    for (const node of rule.nodes) {
      if (node.prop === 'inline-size') style.inlineSize = node.value;
      if (node.prop === 'max-inline-size') style.maxInlineSize = node.value;
    }
    if (Object.keys(style).length) widths.push({ selectorText: rule.selector, style });
  }

  function matching(nodes, sample) {
    const styles = [];
    for (const node of nodes) {
      if (node.type === 'rule') {
        const selector = sampleSelector(node.selector);
        if (selector && sample.querySelector(selector)) styles.push(node.toString());
      } else if (node.type === 'atrule' && node.nodes) {
        const body = matching(node.nodes, sample);
        if (body) styles.push(`@${node.name} ${node.params} {\n${body}\n}`);
      }
    }
    return styles.join('\n');
  }
  return (html) => {
    const frame = document.createElement('main');
    frame.setAttribute('data-preview-content', '');
    frame.innerHTML = html;
    return {
      css: matching(sheet.nodes, frame),
      width: measureFrame(frame, widths),
      keywords: keywords(frame),
    };
  };
}

const page =
  'Give the body the theme with background: var(--fui-bg), color: var(--fui-text) and font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif).';
const native =
  'Link forma.min.css from fui build and keep forma-assets beside it. If fui check lists behaviors, load forma.min.js with defer. Otherwise omit the script. ' +
  page;
const standalone =
  'This example imports the ready-made files. Copy node_modules/formafui/forma to the site root as /forma/, load /forma/styles/index.css and call enhance() from /forma/src/index.js once. ' +
  page;
const utilities =
  "Compile the wrapper classes with Tailwind CSS 4. Write @import 'formafui' after the Tailwind import. If the page links forma.min.css from fui build, write @import 'formafui/tokens.css' instead.";
const bundled = 'Bundle this script with formafui and call enhance() once.';
const reactSetup =
  "Use React 19 and formafui/react. Without Tailwind, import 'formafui/styles.css' once. With Tailwind, write @import 'formafui' after the Tailwind import instead. React attaches its own behavior. " +
  page;

function guidance(html, react, styles) {
  const module = html.includes("from '/forma/src/");
  // A local .map() or a useId() call does not turn a server example into a client one.
  const client =
    /\buse(?:Effect|Ref|State)\b|\bon[A-Z]\w*\s*[:=]|=\{\s*(?:\w+|\([^)]*\))\s*=>/.test(react) &&
    !/^['"]use client['"]/.test(react);
  return {
    html: [module ? standalone : native],
    tailwind: [module ? bundled : native, utilities],
    react: [
      reactSetup,
      ...(client
        ? [
            "In a Server Components app, add 'use client' before these imports or place this example within a client boundary.",
          ]
        : []),
      ...(styles ? ['Include the accompanying CSS in your page stylesheet.'] : []),
    ],
  };
}

const notesFor = (sources) =>
  /\bsetTimeout\(/.test(sources)
    ? [
        'This example simulates a request. Handle failed requests and restore controls in a finally block.',
      ]
    : [];

async function example(data, layout, entry, slug, path) {
  const [html, react] = await Promise.all(
    ['html', 'tsx'].map(async (ext) => (await read(path + '.' + ext)).trim() + '\n'),
  );
  if (!html.trim() || !react.trim()) throw new Error('Empty example in ' + path);
  const { css, width, keywords } = layout(html);
  const key = entry.id + '/' + slug;
  const notes = [];
  if (data.notes[key]) notes.push(data.notes[key]);
  const sources = html + react;
  const assets = unique(
    Array.from(sources.matchAll(/\/examples\/html\/art\/[\w.-]+/g), (match) => match[0]),
  );
  if (assets.length) notes.push('Replace the sample images with your own files.');
  if (/\/(?:components|examples\/html)\/(?!art\/)/.test(sources))
    notes.push('Replace demonstration URLs with routes in your project.');
  notes.push(...notesFor(sources));
  if (key === 'dialog/closes-after-saving')
    notes.push(
      'Close only after a successful save. Keep the dialog open and show the error if saving fails.',
    );
  if (key === 'alert-dialog/')
    notes.push('Connect the confirmation to your own action. The example does not delete data.');

  return {
    id: slug || 'default',
    name: slug ? data.titleFor(slug) : (data.overviewNames[entry.id] ?? entry.name),
    url: data.addressOf(entry.id + '?section=' + (slug || 'introduction')),
    keywords,
    notes,
    guidance: guidance(html, react, css),
    assets,
    css,
    html: data.withStyles(html, css),
    tailwind: data.withStyles(data.tailwindCode(html, data.tailwindFrameFor(width)), css),
    react: (css && '// Include the accompanying CSS in your page stylesheet.\n') + react,
  };
}

// Read both sets of sources, so a deleted or misspelled counterpart cannot silently disappear.
function pathsByComponent(entries) {
  const files = globSync('catalog/{snippets/*,variants/*/*}.{html,tsx}', {
    cwd: fileURLToPath(root),
  })
    .map((file) => file.replaceAll('\\', '/'))
    .sort();
  const paths = new Map(entries.map(({ id }) => [id, new Map()]));
  if (paths.size !== entries.length) throw new Error('Duplicate component id in the catalog');
  for (const path of unique(files.map((file) => file.replace(/\.(?:html|tsx)$/, '')))) {
    const [, , id, slug = ''] = path.split('/');
    const examples = paths.get(id);
    if (!examples || slug === 'default') throw new Error('Unexpected catalog example ' + path);
    examples.set(slug, path);
  }
  return paths;
}

/** The guides of the site as text, with links that work outside it. */
function guideTexts(data, pages, homepage) {
  const list = (items) =>
    `<ul>${items.map(({ id, name, text }) => `<li><code>fui docs ${id}</code> ${name}. ${text}</li>`).join('')}</ul>`;
  const guides = data.guides
    .filter(({ id }) => id !== 'guides' && pages[id])
    .map(({ description, ...guide }) => ({ ...guide, text: description }));
  // A list says how to get what is on it. The code of each pattern is an entry of its own.
  const texts = { ...pages, guides: list(guides), patterns: list(data.recipes) };
  const top = homepage.replace(/\/$/, '');
  const linkTo = (href) => (href.startsWith('/') ? top + href : href);
  for (const id of Object.keys(texts))
    texts[id] = markdown(texts[id], linkTo).replaceAll('\r\n', '\n');
  return texts;
}

// Every page of the site that explains something. Helpers live in guides too, separate from the
// component and pattern counts. Reuse their published examples and point each export to the section
// that explains it.
async function guideReferences(data, texts) {
  const helpers = {
    stack: [
      [
        'stack',
        'stack',
        'Stack',
        'Stack places children in one column. Set --fui-stack-gap to change the spacing.',
      ],
      [
        'cluster',
        'cluster',
        'Cluster',
        'Cluster wraps a row. Set align to "between" or "end" to position its children.',
      ],
    ],
    theming: [
      [
        'looks',
        'look',
        'Theme',
        'Theme scopes a look, appearance or density to its children. Load the stylesheet for the chosen look.',
      ],
      [
        'modes',
        'mode',
        'useAppearance',
        'useAppearance() returns appearance, dark and setAppearance. The choices are light, dark and system.',
        ['darkmode', 'lightmode'],
      ],
    ],
    control: [
      [
        'words',
        'words',
        'Words',
        'Words supplies translations. Set the same lang on the page. In a child, useWords("select-menu") returns a function that reads a label by name.',
      ],
    ],
  };
  const wordsOf = (place) => (data.searchWords[place] ?? '').split(' ').filter(Boolean);
  const guides = [];
  for (const { id, name, description } of data.guides) {
    if (!texts[id]) continue;
    const examples = [];
    for (const [section, file, title, , keywords = []] of helpers[id] ?? []) {
      const source = 'catalog/guides/' + file;
      const react = await read(source + '.tsx');
      const html =
        file === 'words'
          ? '<script type="module">\n' + (await read(source + '.js')) + '</script>\n'
          : await read(source + '.html');
      const guidanceFor = guidance(html, react, '');
      if (file === 'mode' && guidanceFor.react.length === 1)
        guidanceFor.react.push(
          "In a Server Components app, add 'use client' before these imports.",
        );
      examples.push({
        id: examples.length ? section : 'default',
        name: title,
        url: data.addressOf(id + '?section=' + section),
        keywords,
        notes: [],
        guidance: guidanceFor,
        assets: [],
        css: '',
        html,
        react,
        tailwind: data.packageImports(html),
      });
    }
    guides.push({
      id,
      name,
      category: 'Guide',
      pattern: false,
      exports: data.allExportsFor(id),
      url: data.addressOf(id),
      description: [description, ...(helpers[id] ?? []).map((helper) => helper[3])].join(' '),
      aliases: examples.flatMap((example) => example.keywords),
      words: wordsOf(id),
      sections: Object.entries(data.guideSections[id] ?? {}).map(([section, title]) => ({
        id: section,
        name: title,
        words: wordsOf(id + '?section=' + section),
      })),
      text: texts[id],
      // What belongs to no component is set for the whole theme, or for the whole page.
      names:
        id === 'tokens'
          ? data.themeVariables.map((variable) => '--fui-' + variable)
          : Object.keys(data.pageAttributes).filter((name) =>
              data.pageAttributes[name].startsWith(id + '?'),
            ),
      api: [],
      parts: [],
      tokens: [],
      keyboard: [],
      attribute: '',
      examples,
    });
  }
  return guides;
}

/** Finished pieces of a page, made of several components. They are written in React alone. */
const patternReferences = (data) =>
  Promise.all(
    data.recipes.map(async ({ id, name, text, uses }) => {
      const place = 'patterns?section=' + id;
      const url = data.addressOf(place);
      const react = (await read(`catalog/patterns/${id}.tsx`)).trim() + '\n';
      return {
        id,
        name,
        category: 'Pattern',
        pattern: true,
        description: text,
        url,
        aliases: (data.searchWords[place] ?? '').split(' ').filter(Boolean),
        exports: [],
        attribute: '',
        uses,
        api: [],
        parts: [],
        tokens: [],
        keyboard: [],
        examples: [
          {
            id: 'default',
            name,
            url,
            keywords: [],
            notes: notesFor(react),
            assets: [],
            css: '',
            react,
            guidance: { react: guidance('', react, '').react },
          },
        ],
      };
    }),
  );

/** The attributes, events and props in the reference of a component, for the search. */
const namesIn = ({ attributeOwners, propsIn }, id, api) =>
  unique([
    ...Object.keys(attributeOwners).filter((name) => attributeOwners[name].includes(id)),
    ...api.flatMap(({ react }) => propsIn(react).map(({ name }) => name)),
  ]);

/**
 * The native CLI and published Markdown read the same versioned snapshot. `drawn` are the pages of
 * guidePages(), when they have been drawn already.
 */
export async function agentCatalog(drawn) {
  const [data, preview, manifest, published, pages] = await Promise.all([
    catalogData({ agent: true }),
    read('catalog/styles/preview.css'),
    read('package.json'),
    read('packages/package.json'),
    drawn ?? guidePages().then(({ pages }) => pages),
  ]);
  const layout = layoutFor(preview, data);
  const paths = pathsByComponent(data.entries);
  for (const section of ['overviewNames', 'reference', 'styling', 'parts', 'keyboard']) {
    for (const id of Object.keys(data[section])) {
      if (!paths.has(id)) throw new Error('Stale ' + section + ' entry for ' + id);
    }
  }
  for (const key of Object.keys(data.notes)) {
    const [id, slug] = key.split('/');
    if (!paths.get(id)?.has(slug)) throw new Error('Stale example note for ' + key);
  }
  const components = [];
  for (const entry of data.entries) {
    const { id, name, category, description } = entry;
    const api = entry.api ?? data.reference[id];
    if (!api?.length || !paths.get(id).has(''))
      throw new Error('Missing API or default example for ' + id);
    const examples = await Promise.all(
      Array.from(paths.get(id), ([slug, file]) => example(data, layout, entry, slug, file)),
    );
    const attribute = data.attributeOf(entry);
    if (!examples[0].html.includes(attribute))
      throw new Error('Default example missing ' + attribute);
    components.push({
      id,
      name,
      category,
      description,
      attribute,
      pattern: data.isPattern(entry),
      aliases: unique((data.searchWords[id] ?? '').split(/\s+/).filter(Boolean)),
      exports: unique([...data.exportsFor(id), ...data.allExportsFor(id)]),
      url: data.addressOf(id),
      names: namesIn(data, id, api),
      api,
      keyboard: (data.keyboard[id] ?? []).map(([keys, action]) => keys + '. ' + action),
      parts: (data.parts[id] ?? []).map((part) => ({
        name: part.name,
        detail: part.detail,
        selector: data.selectorOf(id, part),
        ...(part.script && { generated: true }),
      })),
      tokens: (data.styling[id] ?? []).map(({ name, detail, initial }) => ({
        name,
        detail,
        initial,
      })),
      examples,
    });
  }
  const texts = guideTexts(data, pages, JSON.parse(published).homepage);
  const [guides, patterns] = await Promise.all([
    guideReferences(data, texts),
    patternReferences(data),
  ]);
  const { version } = JSON.parse(manifest);
  const schemaVersion = 1;
  const buildId = createHash('sha256')
    .update(JSON.stringify({ schemaVersion, version, components, guides, patterns }))
    .digest('hex')
    .slice(0, 16);
  return { schemaVersion, version, buildId, components, guides, patterns };
}
