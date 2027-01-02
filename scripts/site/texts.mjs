/* What the texts say: the numbers, names and versions in them, and what the search answers. */
import assert from 'node:assert/strict';
import { browsers } from '../build-forma.mjs';
import { catalogData } from '../catalog-data.mjs';
import { files, read } from './files.mjs';

/** The numbers and names in the README and on the pages are those of the files. */
async function checkTexts() {
  // Tailwind directives belong to the compiler input, never to a browser stylesheet.
  for (const file of files('dist/assets/*.css'))
    assert.doesNotMatch(
      await read(file),
      /@(?:theme|custom-variant|reference|source|apply)\b/,
      file,
    );

  // What only the examples of the docs use stays out of the library.
  const partsOf = (css) => new Set(css.match(/(?<=\[data-part=')[\w-]+/g));
  const ours = partsOf(
    (await Promise.all(files('packages/core/styles/**/*.css').map(read))).join('\n'),
  );
  for (const part of [
    ...['edition-list', 'icon-samples', 'icon-size-list', 'locale-list', 'photo-proof'],
    ...['photograph', 'proof', 'sample', 'sent-messages', 'skeleton-article', 'skeleton-profile'],
    ...['slider-fields', 'speeds'],
  ])
    assert.ok(!ours.has(part), part + ' belongs to the docs');

  const { attributeOf, entries, isPattern, reference } = await catalogData({ agent: true });

  // The numbers and names in the texts are those of the files.
  const readme = await read('README.md');
  const families = entries.filter((entry) => !isPattern(entry));
  const examples = files('catalog/{snippets,variants/*}/*.html').length;
  assert.ok(
    readme.includes(`**${families.length} component families and two admin patterns**`),
    'README: there are ' + families.length + ' components',
  );
  assert.equal(entries.length - families.length, 2, 'README: two patterns');
  assert.ok(readme.includes(`**${examples} examples**`), 'README: there are ' + examples);
  assert.deepEqual(
    (await read('index.html')).match(/\d+(?= components)/g),
    [String(families.length), String(families.length)],
    'index.html: there are ' + families.length + ' components',
  );
  for (const [area, all] of Map.groupBy(families, ({ category }) => category)) {
    const names = all.map(({ name }) => name).sort((left, right) => left.localeCompare(right));
    const [, listed] = readme.match(new RegExp(`^\\| ${area} +\\| (.*?) *\\|$`, 'm')) ?? [];
    assert.equal(listed, names.join(', '), 'README: the components of ' + area);
  }
  const [chrome, edge, firefox, safari] = browsers.map((name) => name.replace(/^[a-z]+/, ''));
  assert.equal(edge, chrome);
  const supported = `Chrome and Edge ${chrome}, Firefox ${firefox}, Safari ${safari}`;
  const installation = await read('catalog/components/Guides.tsx');
  for (const text of [readme, installation, await read('packages/README.md')])
    assert.ok(text.replace(/\s+/g, ' ').includes(supported), 'The browsers are ' + supported);
  // The address of the ready-made files names one version, as in the guides.
  const { version } = JSON.parse(await read('package.json'));
  for (const file of ['README.md', 'packages/README.md'])
    assert.deepEqual(
      new Set((await read(file)).match(/(?<=formafui@)[\d.]+(?=\/)/g)),
      new Set([version]),
      file + ' names another version',
    );
  // A head to copy gives the page the type and the colors of the theme too.
  for (const file of ['README.md', 'packages/README.md'])
    for (const [head] of (await read(file)).matchAll(/```html\n<link rel="stylesheet"[^]*?```/g))
      assert.match(
        head,
        /body \{\s+background: var\(--fui-bg\)/,
        file + ' leaves out the page itself',
      );
  assert.ok(installation.includes(':dir(rtl)') && installation.includes('dir="rtl"'));

  // Every event has a row. The ones left out are how our own React components talk to the scripts.
  const rows = entries.flatMap((entry) => entry.api ?? reference[entry.id]);
  const told = rows.flatMap(({ html, react, detail }) => [html, react, detail]).join('\n');
  const sources = files('packages/core/src/**/*.js').filter((file) => !/editor-engine/.test(file));
  const events = new Set(
    (await Promise.all(sources.map(read))).join('\n').match(/(?<=')fui:[\w-]+(?=')/g),
  );
  assert.ok(events.size > 40, 'the events were found');
  for (const name of events)
    if (
      !['fui:refresh', 'fui:set-open', 'fui:put-away', 'fui:hydrated', 'fui:answered'].includes(
        name,
      )
    )
      assert.match(told, new RegExp(name + '(?![\\w-])'), name + ' is not in the reference');

  // The line to copy on the page of a component is in its first example.
  for (const entry of entries)
    assert.ok(
      (await read(`catalog/snippets/${entry.id}.html`)).includes(attributeOf(entry)),
      attributeOf(entry) + ' does not make the first example of ' + entry.id,
    );
}

/** The search answers to our names, and to the words that people know from elsewhere. */
async function checkSearchWords() {
  const { attributeOwners, everything, find, sections, styling } = await catalogData({
    agent: true,
  });
  // The search knows every name of the React package, and what people ask for in other words.
  const answers = (query) => find([...everything, ...sections], query).map(({ item }) => item.id);
  const exported = files('packages/react/src/**/*.tsx').map(read);
  const components = (await Promise.all(exported))
    .join('\n')
    .matchAll(/^export (?:function|const) ([A-Z]\w+)/gm);
  const published = await import('formafui/react');
  for (const [, name] of components)
    if (name in published) assert.ok(answers(name).length, 'The search finds nothing for ' + name);
  for (const [query, id] of Object.entries({
    typography: 'text',
    fonts: 'theming?section=font',
    'font family': 'theming?section=font',
    'DM Sans': 'theming?section=font',
    'Waka Sans': 'theming?section=font',
    'Use your color': 'theming?section=accent',
    rtl: 'accessibility',
    translation: 'control?section=words',
    rust: 'installation',
    bun: 'installation',
    bunx: 'installation',
    'browser support': 'installation?section=browsers',
    tailwind: 'installation?section=tailwind',
    cli: 'installation',
    'fui build': 'installation',
    'coding agents': 'installation?section=agents',
    codex: 'installation?section=agents',
    'confirm delete': 'alert-dialog',
    'searchable select': 'select',
    'css reset': 'installation?section=reset',
    cluster: 'stack?section=cluster',
    datatable: 'table',
    title: 'heading',
    linen: 'themes',
    'data-density': 'theming?section=density',
    'data-theme': 'theming?section=modes',
    'data-look': 'theming?section=looks',
    'data-fui="badge"': 'badge',
    '--fui-radius': 'tokens',
    '--fui-button-radius': 'button',
    '--fui-button-group-radius': 'button-group',
    '--fui-panel-width': 'card',
    '--fui-field-width': 'input',
    '--fui-term-text': 'description-list',
    // What somebody types first who does not know our names yet.
    modal: 'dialog',
    drawer: 'dialog',
    sheet: 'dialog',
    'bottom sheet': 'dialog',
    popup: 'popover',
    menu: 'dropdown',
    'user menu': 'profile',
    combobox: 'autocomplete',
    multiselect: 'pillbox',
    datepicker: 'date-picker',
    'date range': 'date-picker',
    loader: 'progress',
    spinner: 'progress',
    loading: 'skeleton',
    chip: 'badge',
    tag: 'tags-input',
    keywords: 'tags-input',
    login: 'patterns?section=sign-in',
    'sign in': 'patterns?section=sign-in',
    settings: 'patterns?section=settings-page',
    treeview: 'tree',
    snackbar: 'toast',
    search: 'command',
    grid: 'stack',
    container: 'card',
    colors: 'tokens',
    animation: 'tokens',
    css: 'control',
    'dark mode': 'theming?section=modes',
    install: 'installation',
    download: 'installation',
    zip: 'installation',
    bundle: 'installation',
    cdn: 'installation?section=html',
    docs: 'guides',
    ssr: 'server-html',
    'resumable upload': 'file-upload',
    webp: 'file-upload',
    tus: 'uploads?section=protocol',
    'text alignment': 'editor',
    'clickable stat': 'stat',
    'military time': 'time-picker',
    '24 hours': 'datetime-picker',
    lightbox: 'gallery',
    album: 'gallery',
    'title of a table': 'table',
    'fui:transform': 'file-upload',
    csrf: 'uploads?section=more',
  }))
    assert.equal(answers(query)[0], id, 'The search for ' + query);
  const owners = new Map();
  for (const [id, variables] of Object.entries(styling)) {
    for (const { name } of variables) {
      if (!owners.has(name)) owners.set(name, []);
      owners.get(name).push(id);
    }
  }
  for (const [name, ids] of owners) assert.deepEqual(answers(name), ids, name);
  for (const [name, ids] of Object.entries(attributeOwners)) {
    const found = answers(name);
    assert.ok(
      ids.every((id) => found.includes(id)),
      `The search for ${name} finds ${ids.join(' and ')}`,
    );
  }
  // A short word that nothing answers to is not taken for a slip of another one.
  assert.deepEqual(answers('zone'), []);
  // Two words that meet are not a third one: "css reset" has no "ssr" in it.
  assert.ok(!answers('ssr').includes('installation?section=reset'));
  // The part of a word still finds it, after everything that answers better.
  for (const id of ['navbar', 'sidebar']) assert.ok(answers('bar').includes(id), id);
}

/** The reference says of each event that asks first whether a page can stop it. */
async function checkEvents() {
  const { entries, reference } = await catalogData();
  const rows = entries.flatMap(({ id, api = reference[id] }) => api);
  const types = await read('packages/core/src/events.d.ts');
  const [asks] = types.match(/Some ask first[^]*?\*\//);
  const silent = asks.match(/fui:[\w-]+/g).filter(
    (name) =>
      !rows.some(({ html, detail }) => {
        const text = html + ' ' + detail;
        return text.split(/[^\w:-]+/).includes(name) && /prevent/i.test(detail);
      }),
  );
  assert.deepEqual(silent, [], 'Events that a page can stop, and the reference does not say so');
}

/** An attribute that an example writes and the library reads is explained in the reference. */
async function checkAttributes() {
  const { entries, reference } = await catalogData();
  const told = entries
    .flatMap(({ id, api = reference[id] }) => api)
    .map(({ html, detail }) => html + ' ' + detail)
    .join('\n');
  const text = async (pattern) => (await Promise.all(files(pattern).map(read))).join('\n');
  const sources = files('packages/core/src/**/*.js').filter((file) => !/editor-engine/.test(file));
  const library =
    (await Promise.all(sources.map(read))).join('\n') +
    (await text('packages/core/admin/*.js')) +
    (await text('packages/core/styles/**/*.css'));
  const examples = await text('catalog/{snippets,variants/*}/*.html');
  const uses = (all, name) => new RegExp(name + '(?![\\w-])').test(all);
  const unexplained = [...new Set(examples.match(/(?<=\s)data-[\w-]+/g))].filter((name) => {
    const key = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
    return (uses(library, name) || uses(library, 'dataset\\.' + key)) && !uses(told, name);
  });
  assert.deepEqual(unexplained, [], 'Attributes of the examples that the reference leaves out');
}

/** Chrome is started in one place, with the switch that keeps its pages from stopping. */
async function checkBrowsers() {
  for (const file of files('scripts/**/*.mjs'))
    if (!file.endsWith('engine.mjs'))
      assert.ok(!/\bchromium\s*[,.}]/.test(await read(file)), file + ' starts Chrome by itself');
}

/** No page keeps the number of an older version. */
async function checkVersions() {
  const { version } = JSON.parse(await read('package.json'));
  const written =
    /(?:formafui@|Forma UI |Version |class="version"[^>]*>v|forma-ui-\w+-)(\d+(?:\.\d+)+)/g;
  let found = 0;
  for (const file of files('dist/**/*.{html,md,txt}').filter(
    (file) => !/dist.(?:forma|release)/.test(file),
  ))
    for (const [text, number] of (await read(file)).matchAll(written)) {
      // The font license states its own version, independent of Forma.
      if (/[\\/]OFL\.txt$/.test(file) && text === 'Version 1.1') continue;
      // The changelog tells how an address changed with a version.
      if (/dist.changelog/.test(file) && text.startsWith('formafui@')) continue;
      found += 1;
      assert.ok(number === version, `${file}: ${text}`);
    }
  assert.ok(found > 500, found + ' numbers were found');
  for (const file of ['index.html', ...files('catalog/components/*.tsx')])
    assert.ok(
      !/>[^<{]*\bv(?:ersion )?\d+\.\d/i.test(await read(file)),
      file + ' has a number of its own',
    );
}

export const texts = {
  numbers: checkTexts,
  'search-words': checkSearchWords,
  events: checkEvents,
  attributes: checkAttributes,
  versions: checkVersions,
  browsers: checkBrowsers,
};
