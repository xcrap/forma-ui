import { readFile } from 'node:fs/promises';
import { agentCatalog } from './agent-catalog.mjs';

const formats = { html: 'HTML', tailwind: 'Tailwind', react: 'React' };
const code = (language, text) => '~~~' + language + '\n' + text.trimEnd() + '\n~~~';
const inline = (text) =>
  text ? '`' + text.replaceAll('|', '\\|').replaceAll('`', '\\`') + '`' : '';
const cell = (text) =>
  (text ?? '').replaceAll('|', '\\|').replaceAll('<', '&lt;').replaceAll('\n', ' ');
const table = (title, columns, rows) =>
  rows.length
    ? [
        '## ' + title,
        '',
        columns.join(' | '),
        columns.map(() => '---').join(' | '),
        ...rows.map((row) => row.map((value) => value || ' ').join(' | ')),
      ].join('\n')
    : '';

function reference(entry) {
  return [
    table(
      'API',
      ['HTML', 'React', 'Usage'],
      entry.api.map((row) => [inline(row.html), inline(row.react), cell(row.detail)]),
    ),
    entry.keyboard.length ? '## Keyboard\n\n' + entry.keyboard.join('\n\n') : '',
    table(
      'Parts',
      ['Part', 'Selector', 'Usage'],
      entry.parts.map((part) => [inline(part.name), inline(part.selector), cell(part.detail)]),
    ),
    table(
      'Theme variables',
      ['Variable', 'Default', 'Usage'],
      entry.tokens.map((token) => [inline(token.name), inline(token.initial), cell(token.detail)]),
    ),
  ].filter(Boolean);
}

function examplePage(catalog, entry, example) {
  const overview = example.id === 'default';
  const variants = entry.examples.slice(1);
  const title = overview ? entry.name : entry.name + ' · ' + example.name;
  const command = 'fui docs ' + entry.id + (overview ? '' : ' --example ' + example.id);
  const page = [
    '# ' + title,
    'Forma UI ' +
      catalog.version +
      ' · ' +
      inline(catalog.buildId) +
      ' · ' +
      (overview
        ? '[Index](../llms.txt)'
        : '[' + entry.name + ' reference](../' + entry.id + '.md)'),
    entry.description,
    ...example.notes,
    'For a single format, use ' +
      inline(command + ' --format html') +
      ' with ' +
      inline('html') +
      ', ' +
      inline('tailwind') +
      ' or ' +
      inline('react') +
      '. Add ' +
      inline('--code') +
      ' for just the example.',
  ];
  if (overview && variants.length) {
    page.push(
      '## More examples',
      variants
        .map(({ id, name }, i) => i + 1 + '. [' + name + '](./' + entry.id + '/' + id + '.md)')
        .join('\n'),
    );
  }
  for (const [format, label] of Object.entries(formats)) {
    page.push(
      '## ' + label,
      ...example.guidance[format],
      code(format === 'react' ? 'tsx' : 'html', example[format]),
    );
    if (format === 'react' && example.css)
      page.push('### Example layout', code('css', example.css));
  }
  if (overview) page.push(...reference(entry));
  return page.filter(Boolean).join('\n\n') + '\n';
}

// Shared by the static docs, development server and downloadable offline reference.
// The web app never needs to import this index or its examples into a browser bundle.
export async function agentPages() {
  const catalog = await agentCatalog();
  const files = new Map();
  const index = [
    '# Forma UI ' + catalog.version,
    '',
    '> Component reference and copyable HTML, Tailwind and React examples for build ' +
      catalog.buildId +
      '.',
    '',
    'Use the same release as your project. Run `fui info --json` to check installed versions.',
    'Use `fui search "confirm delete"` to find a component and `fui docs alert-dialog --format html` to get one example.',
    'Validate the templates using `fui check -i ./sources/styles.css --json` with the build’s own inputs.',
    '',
    '## Components and patterns',
    '',
  ];
  for (const entry of catalog.components) {
    const path = 'components/' + entry.id;
    index.push('- [' + entry.name + '](./' + path + '.md) ' + entry.description);
    for (const example of entry.examples) {
      const file = path + (example.id === 'default' ? '' : '/' + example.id) + '.md';
      files.set(file, examplePage(catalog, entry, example));
    }
  }
  index.push(
    '',
    '## Optional',
    '',
    '- [Complete catalog in JSON](./forma-ui-catalog.json)',
    '- [Agent skill](./skills/forma-ui/SKILL.md)',
    '',
    'Made by [Cesar Couto](https://www.cesarcouto.com).',
    '',
  );
  files.set('llms.txt', index.join('\n'));
  files.set('forma-ui-catalog.json', JSON.stringify(catalog));
  files.set(
    'skills/forma-ui/SKILL.md',
    await readFile(new URL('../skills/forma-ui/SKILL.md', import.meta.url), 'utf8'),
  );
  return files;
}
