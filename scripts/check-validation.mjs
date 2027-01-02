import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconNames } from '../packages/react/src/essentials/icon-names.ts';
import { releaseBinary } from './cli-environment.mjs';
import { patience } from './patience.mjs';
import { cases } from './scan-cases.mjs';
import { growth, shapes } from './scan-shapes.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const binary = releaseBinary();
const project = mkdtempSync(join(tmpdir(), 'forma check '));
const file = (name) => join(project, name);
function write(name, text) {
  mkdirSync(dirname(file(name)), { recursive: true });
  writeFileSync(file(name), text);
}
function run(args, status = 0, cwd = project) {
  const result = spawnSync(binary, args, {
    cwd,
    env: { ...process.env, PATH: '' },
    encoding: 'utf8',
    timeout: patience,
  });
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stdout + result.stderr);
  assert.equal(result.stderr, '');
  return result.stdout;
}
function check(args, status = 0, cwd = project) {
  const data = JSON.parse(run(['check', '--json', ...args], status, cwd));
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.ok, status === 0);
  return data;
}

function checkWhy() {
  const cwd = file('why');
  write(
    'why/main.html',
    [
      '<!-- <dialog data-fui="dialog"> -->',
      '<button data-dialog-open="save">Edit</button>',
      '<dialog id="save" data-fui="dialog" aria-label="Save"></dialog>',
    ].join('\n'),
  );
  write(
    'why/ui.tsx',
    [
      'import {',
      '  /* Dialog */ type DialogProps,',
      '  DialogBody as Body,',
      '  AlertDialog',
      "} from 'formafui/react';",
    ].join('\n'),
  );
  write(
    'why/site.css',
    '@source "./";\n@source inline("fui-{dialog,command}");\n@source inline("fui-dialog");',
  );
  const inputs = ['-i', 'site.css', '--include', 'dialog'];
  const { why, ...rest } = check([...inputs, '--why', 'dialog'], 0, cwd);
  assert.deepEqual(rest, check(inputs, 0, cwd));
  assert.equal(why.component, 'dialog');
  assert.equal(why.module, 'dialogBehaviors');
  assert.ok(why.css && why.js);
  assert.deepEqual(
    why.reasons.map(({ file, line, source, via, css, js }) => [
      file,
      line,
      source,
      via.join('/'),
      css,
      js,
    ]),
    [
      [undefined, undefined, '--include', 'dialog', true, true],
      ['main.html', 2, 'trigger', 'dialog', true, true],
      ['main.html', 3, 'data-fui', 'dialog', true, true],
      ['site.css', 2, '@source inline', 'command/dialog', true, false],
      ['site.css', 2, '@source inline', 'dialog', true, true],
      ['site.css', 3, '@source inline', 'dialog', true, true],
      ['ui.tsx', 3, 'React import', 'dialog', true, false],
      ['ui.tsx', 4, 'React import', 'alert-dialog/dialog', true, false],
    ],
  );
  const text = run(['check', '--why', 'dialog'], 0, cwd);
  assert.match(text, /main.html:2 trigger dialog-open -> dialog \(CSS and JS\)/);
  assert.match(text, /ui.tsx:4 React import AlertDialog -> alert-dialog -> dialog \(CSS\)/);
  assert.doesNotMatch(text, /site.css/);
  const reason = (name, ...input) => check(['--why', name, ...input], 0, cwd).why;
  assert.deepEqual(reason('tabs'), {
    component: 'tabs',
    css: false,
    js: false,
    module: null,
    reasons: [],
  });
  assert.match(run(['check', '--why', 'tabs'], 0, cwd), /tabs is not included/);
  assert.equal(reason('dialog', '-i', 'ui.tsx').js, false);
  assert.ok(
    reason('icon', '-i', 'ui.tsx').reasons.some(
      ({ via }) => via.join('/') === 'alert-dialog/input/input-group/icon',
    ),
  );
  write('why/avatar.html', '<span data-fui="avatar">AF</span>');
  assert.equal(reason('avatar').js, false);
  write('why/image.html', '\n<img alt="Photo">');
  const avatar = reason('avatar');
  assert.equal(avatar.js, true);
  assert.ok(
    avatar.reasons.some(
      ({ file, line, css, js }) => file === 'image.html' && line === 2 && !css && js,
    ),
  );
  write('why/reexport.ts', "export { Button as Save } from 'formafui/react';");
  write('why/use.tsx', "import { Save } from './reexport';\nconst button = <Save copy='text'/>;");
  assert.equal(reason('tooltip').reasons[0].file, 'use.tsx');
  write('why/wrong.html', '<div data-fui="dailog"></div>');
  assert.equal(check(['--why', 'dialog'], 1, cwd).errors, 1);
  for (const args of [['--why'], ['--why', 'dailog'], ['--why', 'dialog', '--why', 'tabs']])
    assert.match(check(args, 2, cwd).error, /--why/);
}

/** What is a tag and what is not, in each kind of file, and which target can still arrive. */
function checkTemplates() {
  const wrong = '<div data-fui="dailog"></div>';
  const open = '<button data-fui="button" data-dialog-open="review">Open</button>';
  const unknown = (line) => [line, 'unknown-component', 'error'];
  const missing = (severity) => [2, 'missing-target', severity];
  // Two forms for one page, of which it only ever has one.
  const form = '<form id="edit"><input data-fui="input"></form>';
  const twice = (line) => [line, 'duplicate-id', 'warning'];
  const target =
    '<dialog data-fui="dialog" id="review" aria-label="Review"></dialog>\n<?php } ?>\n' + open;
  const templates = [
    ['comment.blade.php', `{{-- ${wrong} --}}\n<p data-fui="text"></p>`],
    ['comment.twig', `{# ${wrong} #}\n<p data-fui="text"></p>`],
    ['comment.tsx', `// ${wrong}\nconst x = 1; /* ${wrong} */\nconst y = <p>{/* ${wrong} */}</p>;`],
    ['text.html', `<textarea data-fui="textarea">${wrong}</textarea>\n<title>${wrong}</title>`],
    ['after.html', `<textarea data-fui="textarea">${wrong}</textarea>\n${wrong}`, unknown(2)],
    ['string.php', `<?php\nfunction card() { return '${wrong}'; }\n?>`, unknown(2)],
    [
      'attribute.php',
      '<div <?php if ($a > 1) { ?>id="a"<?php } ?>\n data-fui="dailog"></div>',
      unknown(2),
    ],
    [
      'deep.tsx',
      'const x = <p\n style={{ a: { b: { c: 1 } } }}\n data-fui="dailog" />;',
      unknown(3),
    ],
    ['inner.tsx', `const x = <Foo render={() => { return { a: ${wrong} }; }} />;`, unknown(1)],
    ['if.php', `<?php if ($new) { ?>\n${form}\n<?php } else { ?>\n${form}\n<?php } ?>`],
    ['colon.php', `<?php if ($new): ?>\n${form}\n<?php else: ?>\n${form}\n<?php endif; ?>`],
    ['switch.php', `<?php switch ($a) { case 1: ?>${form}<?php break; case 2: ?>${form}<?php } ?>`],
    ['match.php', `<?= match ($a) { 1 => '${form}', default => '${form}' } ?>`],
    ['return.php', `<?php if ($new) { ?>\n${form}\n<?php return; } ?>\n${form}`],
    ['if.blade.php', `@if ($new)\n${form}\n@else\n${form}\n@endif`],
    ['if.twig', `{% if new %}\n${form}\n{% else %}\n${form}\n{% endif %}`],
    ['if.html.erb', `<% if @new %>\n${form}\n<% else %>\n${form}\n<% end %>`],
    ['if.tsx', `const A = ({ a }) => a ? ${form} : ${form};`],
    ['if.vue', `<template><p v-if="a">${form}</p><p v-else>${form}</p></template>`],
    ['both.php', `${form}\n<?php if ($a) { ?><p></p><?php } ?>\n${form}`, twice(3)],
    ['both.blade.php', `@if ($a)\n${form}\n@csrf\n${form}\n@endif`, twice(4)],
    ['both.tsx', `const A = ({ a }) => <p>\n${form}{a}\n${form}</p>;`, twice(3)],
    ['target.php', `<?php if ($a) { ?>\n<p id="review"></p>\n<?php } else { ?>\n${target}`],
    ['static.html', `<!doctype html>\n${open}`, missing('error')],
    [
      'ours.html',
      `<!doctype html>\n${open}<script src="/forma.min.js"></script>`,
      missing('error'),
    ],
    ['script.html', `<!doctype html>\n${open}<script src="/app.js"></script>`, missing('warning')],
    [
      'inline.html',
      `<!doctype html>\n${open}<script>dialog.id = 'review';</script>`,
      missing('warning'),
    ],
    [
      'other.html',
      `<!doctype html>\n${open}<script>const theme = 'dark';</script>`,
      missing('error'),
    ],
  ];
  for (const [name, text, ...expected] of templates) {
    write('templates/' + name, text);
    const failed = expected.some(([, , severity]) => severity === 'error');
    const { diagnostics } = check(['-i', 'templates/' + name], failed ? 1 : 0);
    const found = diagnostics.map(({ line, code, severity }) => [line, code, severity]);
    assert.deepEqual(found, expected, name);
  }
}

/** An icon that does not exist is only an empty place on the page. */
function checkIcons() {
  const icon = (name, inside = '') =>
    `<span data-fui="icon" data-icon="${name}" aria-hidden="true">${inside}</span>`;
  write(
    'icons/a.html',
    [
      '<!doctype html>',
      icon('trash'),
      '<select data-fui="select" aria-label="Way"><option data-icon="maill">Mail</option></select>',
      // The ways to show a drawing of your own, with one that a stylesheet has.
      icon('custom'),
      icon('rocket', '<svg></svg>'),
      icon('lighthouse'),
      icon('{{ name }}'),
      '<svg data-prefix="fas" data-icon="trash"></svg>',
    ].join('\n'),
  );
  write(
    'icons/b.jsx',
    [
      "import { Icon as Glyph, SelectMenu } from 'formafui/react';",
      "import { Icon } from '@iconify/react';",
      "const ways = [{ label: 'Mail', value: 'mail', icon: 'maill' }];",
      'export const quiet = <><Icon name="trash" /><Glyph src="/rocket.svg" /></>;',
      'export const wrong = <><Glyph name="trash" /><SelectMenu options={ways} /></>;',
    ].join('\n'),
  );
  write('icons.css', '@source "./icons"; [data-icon="lighthouse"] { mask: url(lighthouse.svg); }');
  const { diagnostics } = check(['-i', 'icons.css']);
  assert.deepEqual(
    diagnostics.map(({ file, line, code, severity }) => [basename(file), line, code, severity]),
    [
      ['a.html', 2],
      ['a.html', 3],
      ['b.jsx', 3],
      ['b.jsx', 5],
    ].map((place) => [...place, 'unknown-icon', 'warning']),
  );
  for (const [at, name] of ['trash-2', 'mail', 'mail', 'trash-2'].entries())
    assert.match(diagnostics[at].suggestion, new RegExp(`^Did you mean ${name}\\b`));
  // Another set has other words for the same thing. Each of them leads to an icon that exists.
  const source = readFileSync(join(root, 'cli/src/check.rs'), 'utf8');
  const table = source.match(/const OTHER_NAMES[^;]+;/)[0];
  const words = Array.from(table.matchAll(/\("([^"]+)", "([^"]+)"\)/g), ([, names, meant]) =>
    names.split(' ').map((name) => [name, meant]),
  ).flat();
  assert.ok(words.length > 50);
  write('icons/a.html', words.map(([name]) => icon(name)).join('\n'));
  assert.deepEqual(
    check(['-i', 'icons/a.html']).diagnostics.map(
      ({ suggestion }) => suggestion.match(/^Did you mean (.+?)\?/)[1],
    ),
    words.map(([, meant]) => meant),
  );
  // Every icon of the library is known, also to somebody who writes HTML.
  assert.ok(iconNames.length > 100);
  write('icons/a.html', iconNames.map((name) => icon(name)).join('\n'));
  assert.deepEqual(check(['-i', 'icons/a.html']).diagnostics, []);
}

/** A damaged or very long file must not stop a build. */
/** How long a command works, in milliseconds. What it waits for on a busy machine does not count. */
function working(args) {
  const options = { cwd: project, encoding: 'utf8', timeout: patience };
  const start = performance.now();
  const onWindows = process.platform === 'win32';
  const script = '"$@" > /dev/null 2>&1; status=$?; times; exit $status';
  const { status, error, stdout } = onWindows
    ? spawnSync(binary, args, { ...options, stdio: 'ignore' })
    : spawnSync('sh', ['-c', script, 'sh', binary, ...args], options);
  assert.ifError(error);
  assert.ok(status < 2, args.join(' '));
  if (onWindows) return performance.now() - start;
  // The second line is for what the shell has started: its own work, and that of the system for it.
  const spent = stdout
    .trim()
    .split('\n')[1]
    .matchAll(/(\d+)m([\d.]+)s/g);
  const seconds = Array.from(spent, ([, minutes, rest]) => minutes * 60 + Number(rest));
  assert.equal(seconds.length, 2, stdout);
  return Math.max(1, (seconds[0] + seconds[1]) * 1000);
}

function checkGrowth() {
  for (const [name, make] of shapes) {
    const times = growth(make, (text) => {
      write('growth/' + name, text);
      return working(['check', '-i', 'growth/' + name, '--json']);
    });
    assert.ok(times < 24, `${name} takes ${times.toFixed(1)} times as long with 8 times the size`);
  }
}

/** An icon that comes through files of the project: the component, its name or a list. */
function checkIconsOfOtherFiles() {
  const library = "from 'formafui/react';";
  const pages = {
    // Each way that a name can go. The line that is wrong ends with "// no".
    'tsconfig.json': `{ // Comments are allowed here.
      "compilerOptions": { "paths": { "@/*": ["./src/*"], "~icons": ["./src/names.ts"], } } }`,
    'src/ui/index.ts': `export { Icon as Glyph, SelectMenu } ${library}\nexport * as All from './all';`,
    'src/ui/all.ts': `export * ${library}\nexport * from './round';`,
    'src/ui/round.ts': "export * from './all';",
    'src/ui/default.ts': `import { Icon } ${library}\nexport default Icon;`,
    'src/names.ts': [
      "export const next = 'arow-right'; // no",
      "export const icons = { good: 'bell', bad: 'belll' } as const; // no",
      "const items: Item<string, string>[] = [{ label: 'A', icon: 'maill' }]; // no",
      'export { items as ways, next as after };',
      "export default 'housse'; // no",
      "export const unused = [{ icon: 'nowhere' }];",
    ].join('\n'),
    'src/a.tsx': [
      "import { Glyph, All, SelectMenu } from './ui';",
      "import { Glyph as Alias } from '@/ui';",
      "import Default from './ui/default.js';",
      "import home, { after, icons, ways } from '~icons';",
      'export const a = <Glyph name="trash" />; // no',
      'export const b = <All.Icon name="trash" />; // no',
      'export const c = <Alias name="trash" />; // no',
      'export const d = <Default name="trash" />; // no',
      'export const e = <><Glyph name={after} /><Glyph name={icons.bad} /><Glyph name={home} /></>;',
      'export const f = <><SelectMenu options={ways} /><Glyph name={icons.good} /></>;',
    ].join('\n'),
    // None of these is ours, or nobody can tell without running it.
    'src/own.tsx': 'export const Icon = (props) => <i {...props} />;\nexport const Menu = Icon;',
    'src/mixed.ts': `export { Icon } from './own';\nexport * ${library}`,
    'src/both.ts': `export * from './own';\nexport * ${library}`,
    'src/twice.ts': `export { Icon } ${library}`,
    'src/twice.js': "export { Icon } from './own';",
    'src/old.ts': `// export { Icon } ${library}\nexport { Icon } from './own';`,
    'src/b.tsx': [
      "import { Icon as Own, Menu } from './own';",
      "import { Icon as Mixed } from './mixed';",
      "import { Icon as Both } from './both';",
      "import { Icon as Twice } from './twice';",
      "import { Icon as Old } from './old';",
      "import { Icon as Missing } from './missing';",
      "import { Icon as Package } from '@acme/ui';",
      "import { Icon as Alias } from '#ui';",
      "import { Glyph } from './ui';",
      "import { next, icons, ways } from './names';",
      "let later = 'trash';",
      'const all = { ...icons, [later]: 1 };',
      'export const a = <><Own name="trash" /><Mixed name="trash" /><Both name="trash" /></>;',
      'export const b = <><Twice name="trash" /><Old name="trash" /><Missing name="trash" /></>;',
      'export const c = <><Package name="trash" /><Alias name="trash" /><Menu options={ways} /></>;',
      'export const d = <><Glyph name={later} /><Glyph name={all.bad} /><Glyph name={next + 1} /></>;',
      'export const e = ({ next }) => <Glyph name={next} />;',
      'export function f(icons: Icons) { return <Glyph name={icons.bad} />; }',
      'export const g = list.map((next) => { const icons = next; return <Glyph name={icons.bad} />; });',
      'export const h = <Glyph name="rocket"><svg /></Glyph>;',
      // Letters of more than one byte, at every distance.
      `export const i = <p>${'é'.repeat(40)} function a${'é'.repeat(40)} function</p>;`,
    ].join('\n'),
  };
  for (const [name, text] of Object.entries(pages)) write('barrels/' + name, text);
  const wrong = (names) =>
    names.flatMap((name) =>
      pages[name]
        .split('\n')
        .flatMap((line, at) => (line.endsWith('// no') ? [[name.slice(4), at + 1]] : [])),
    );
  const found = (inputs) => {
    const { diagnostics } = check(inputs.flatMap((input) => ['-i', 'barrels/src/' + input]));
    assert.ok(diagnostics.every(({ code }) => code !== 'unknown-component'));
    return diagnostics
      .filter(({ code }) => code === 'unknown-icon')
      .map(({ file, line }) => [basename(file), line]);
  };
  assert.deepEqual(found(['b.tsx']), []);
  // Each file is read when a page needs it, also when it is not one of the inputs.
  assert.deepEqual(found(['a.tsx']), wrong(['src/a.tsx', 'src/names.ts']));
  assert.deepEqual(found(['']), wrong(['src/a.tsx', 'src/names.ts']));
}

try {
  const fixtures = 'catalog/{snippets/*,variants/*/*}.{html,tsx}';
  const catalog = check(['-i', fixtures], 0, root);
  assert.equal(catalog.files, globSync(fixtures).length);
  assert.ok(catalog.files > 800);
  assert.deepEqual(catalog.diagnostics, []);

  // A repeated id across complete routes is normal. A target on a different route
  // cannot satisfy a broken reference. CSS exclusions must match the build.
  const page =
    '<!doctype html><button data-dialog-open="save">Edit</button>' +
    '<dialog data-fui="dialog" id="save" aria-labelledby="heading"><h1 id="heading">Save</h1></dialog>';
  write('views/a.html', page);
  write('views/b.html', page);
  write('views/admin/index.html', '<div data-fui="error-in-admin"></div>');
  write('src/styles.css', '@source "../views"; @source not "../views/admin";');
  const inputs = ['-i', 'src/styles.css'];
  const before = readdirSync(project, { recursive: true });
  const site = check(inputs);
  assert.deepEqual(readdirSync(project, { recursive: true }), before);
  assert.equal(site.files, 2);
  assert.deepEqual(site.diagnostics, []);
  assert.deepEqual(site.behaviors, ['dialog']);
  assert.deepEqual(site.modules, ['dialogBehaviors']);
  run(['build', ...inputs, '-o', 'public']);
  for (const ext of ['css', 'js'])
    assert.equal(site[ext + 'Bytes'], statSync(file('public/forma.min.' + ext)).size);
  assert.match(readFileSync(file('public/forma.min.js'), 'utf8'), /dialogBehaviors/);
  assert.match(run(['check', ...inputs]), /dialogBehaviors/);

  write('views/b.html', '<html>\n<button data-dialog-open="save">Edit</button></html>');
  const broken = check(inputs, 1);
  assert.equal(broken.errors, 1);
  const [missing] = broken.diagnostics;
  assert.equal(basename(missing.file), 'b.html');
  assert.equal(missing.code, 'missing-target');
  assert.equal(missing.severity, 'error');
  assert.equal(missing.line, 2);
  assert.match(missing.suggestion, /id="save"/);
  assert.match(run(['check', ...inputs], 1), /b\.html:2 error \[missing-target\]/);
  write(
    'views/b.html',
    '<html><button data-dialog-open="save"></button><span id="save"></span><span id="save"></span></html>',
  );
  const duplicate = check(inputs, 1);
  assert.deepEqual(duplicate.diagnostics.map((d) => d.code).sort(), [
    'duplicate-id',
    'incompatible-target',
  ]);

  write(
    'bad.html',
    [
      '<!DOCTYPE html>',
      '<!-- <div data-fui="comment"> -->',
      '<script>const item = \'<div data-fui="script">\';</script>',
      '<div title=\'data-fui="ignored"\'',
      '  data-fui=dailog><span data-part="boddy"></span></div>',
      '<button data-toast-target="missing"></button>',
      '<dialog data-fui="dialog" aria-labelledby="bad-title"></dialog>',
    ].join('\n'),
  );
  const invalid = check(['-i', 'bad.html'], 1);
  assert.equal(invalid.errors, 2);
  assert.equal(invalid.warnings, 2);
  assert.equal(invalid.diagnostics[0].line, 5);
  assert.equal(invalid.diagnostics[0].code, 'unknown-component');
  assert.match(invalid.diagnostics[0].suggestion, /dialog/);
  assert.equal(invalid.diagnostics[1].code, 'unknown-part');
  assert.match(invalid.diagnostics[1].suggestion, /body/);
  assert.match(invalid.diagnostics[2].suggestion, /toast-region/);
  assert.match(invalid.diagnostics[3].message, /bad-title/);
  assert.equal(invalid.diagnostics[3].severity, 'warning');
  // Several showcase dialogs receive their title only when opened by a script.
  check(['-i', 'examples/html'], 0, root);

  write('partial.html', '<button data-dialog-open="save">Save</button>');
  write('dynamic.php', '<!doctype html>\n<div data-fui="<?= $item[\'type\'] ?>"></div>');
  const partials = check(['-i', 'partial.html', '-i', 'dynamic.php']);
  const dynamic = partials.diagnostics.find((d) => d.code === 'dynamic-component');
  assert.equal(dynamic.line, 2);
  assert.match(dynamic.suggestion, /--include dialog,toast/);
  assert.equal(partials.errors, 0);
  assert.equal(partials.warnings, 2);
  const explicit = check(['-i', 'dynamic.php', '--include', 'dialog,toast']);
  assert.deepEqual(explicit.diagnostics, []);
  assert.deepEqual(explicit.modules, ['dialogBehaviors', 'toastBehaviors']);

  write(
    'comments.html',
    [
      '<!doctype html>',
      '<!-- <script>const item = \'<div data-fui="editor">\';</script>',
      '<div data-fui="<?= $missing ?>"></div> -->',
      '<button data-fui="button" data-dialog-open="missing">Edit</button>',
    ].join('\n'),
  );
  const comments = check(['-i', 'comments.html'], 1);
  assert.deepEqual(comments.behaviors, ['dialog']);
  assert.deepEqual(
    comments.diagnostics.map(({ line, code }) => [line, code]),
    [[4, 'missing-target']],
  );
  write(
    'strings.html',
    '<script>const open = "<!--"; node.innerHTML = \'<div data-fui="tabs">\'; const close = "-->";</script>',
  );
  assert.deepEqual(check(['-i', 'strings.html']).behaviors, ['tabs']);
  write(
    'strings.js',
    'const open = "<!--"; node.innerHTML = \'<div data-fui="tabs">\'; const close = "-->";',
  );
  assert.deepEqual(check(['-i', 'strings.js']).behaviors, ['tabs']);
  write(
    'dynamic.php',
    [
      "<div data-fui=\"<?= $item['type'] ?? 'card' ?>\"></div>",
      "<div data-fui=\"<?= $active ? 'button' : 'badge' ?>\"></div>",
      '<div data-fui="<?= $active ? \'card\' : $other ?>"></div>',
    ].join('\n'),
  );
  const computed = check(['-i', 'dynamic.php']);
  assert.ok(computed.components.includes('card'));
  assert.deepEqual(
    computed.diagnostics.map((d) => [d.line, d.code]),
    [
      [1, 'dynamic-component'],
      [3, 'dynamic-component'],
    ],
  );
  assert.deepEqual(check(['-i', 'dynamic.php', '--include', 'dialog']).diagnostics, []);
  // The build and the check point to the same lines, in every kind of template.
  for (const [name, text, , lines] of cases) {
    write('cases/' + name, text);
    const report = check(['-i', 'cases/' + name]);
    const unnamed = report.diagnostics.filter((item) => item.code === 'dynamic-component');
    assert.deepEqual(
      unnamed.map((item) => item.line),
      lines,
      name,
    );
    const build = ['build', '-i', 'cases/' + name, '-o', 'cases/out'];
    const { stderr } = spawnSync(binary, build, { cwd: project, encoding: 'utf8' });
    const warned = Array.from(
      stderr.matchAll(/:(\d+): dynamic component name/g),
      ([, line]) => +line,
    );
    assert.deepEqual(warned, lines, name);
  }

  checkWhy();
  checkTemplates();
  checkIcons();
  checkIconsOfOtherFiles();
  checkGrowth();

  for (const attr of ['data-copy="inline"', 'data-copy-from="key"']) {
    const trigger = (marker) =>
      '<!doctype html>\n<button ' + marker + ' ' + attr + '>Copy</button><span id="key">v</span>';
    for (const marker of ['', 'data-fui="card"']) {
      write('copy.html', trigger(marker));
      const copy = check(['-i', 'copy.html'], 1);
      assert.equal(copy.errors, 1);
      assert.equal(copy.diagnostics[0].line, 2);
      assert.equal(copy.diagnostics[0].code, 'copy-button');
      assert.match(copy.diagnostics[0].suggestion, /data-fui="button"/);
    }
    write('copy.html', trigger('data-fui="button"'));
    assert.deepEqual(check(['-i', 'copy.html']).diagnostics, []);
    write('copy.php', trigger('data-fui="<?= $type ?>"'));
    assert.deepEqual(check(['-i', 'copy.php', '--include', 'button']).diagnostics, []);
  }

  const cms =
    '<button data-dialog-open="save">Edit</button><dialog id="save" data-fui="{{ cms.kind }}" aria-label="Save"></dialog>';
  write('cms.html', cms);
  const cmsArgs = ['-i', 'cms.html', '--include', 'tabs,dialog'];
  assert.deepEqual(check(cmsArgs).diagnostics, []);
  for (const invalid of [
    cms.replace('<dialog ', '<div '),
    cms.replace('{{ cms.kind }}', 'tabs'),
    cms.replace('data-fui="{{ cms.kind }}"', ''),
  ]) {
    write('cms.html', invalid);
    assert.equal(check(cmsArgs).diagnostics[0].code, 'incompatible-target');
  }

  write(
    'app.tsx',
    "import { Dialog } from 'formafui/react';\nexport const Edit = () => <Dialog/>;",
  );
  const react = check(['-i', 'app.tsx']);
  assert.ok(react.components.includes('dialog'));
  assert.deepEqual(react.modules, []);
  assert.match(run(['check', '-i', 'app.tsx']), /No JavaScript required/);
  write('app.tsx', "export const Card = () => <div data-fui={'crad'} />;");
  assert.match(check(['-i', 'app.tsx'], 1).diagnostics[0].suggestion, /card/);

  write('inline.css', '@source inline("fui-dialog\nfui-dailog");');
  const [inline] = check(['-i', 'inline.css'], 1).diagnostics;
  assert.equal(inline.code, 'unknown-inline');
  assert.equal(inline.line, 2);
  assert.match(inline.suggestion, /fui-dialog/);
  for (const args of [
    [],
    ['-i', 'absent.html'],
    [...inputs, '-o', 'never'],
    [...inputs, '--watch'],
    [...inputs, '--include', 'bad-name'],
  ])
    assert.ok(check(args, 2).error);

  console.log(
    'Verified read-only checks, diagnostics and build parity on ' +
      catalog.files +
      ' catalog files and isolated consumer projects.',
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
