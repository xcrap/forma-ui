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
import { releaseBinary } from './cli-environment.mjs';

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
    timeout: 20000,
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
    "import { Dialog } from '@forma-ui/react';\nexport const Edit = () => <Dialog/>;",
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
