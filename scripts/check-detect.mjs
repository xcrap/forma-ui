import assert from 'node:assert/strict';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildStyles } from '../packages/tailwind/build.mjs';
import { detect, expand, unnamedLines } from '../packages/tailwind/detect.mjs';
import { cases, propCases } from './scan-cases.mjs';
import { growth, shapes } from './scan-shapes.mjs';

const check = (text, names) => assert.deepEqual(detect(text), new Set(names), text);
check(
  `<button data-fui="button"><?= $label ?></button>
  <span data-fui='badge'>{{ status }}</span>
  <div data-fui = stack><input data-fui={"input"}></div>`,
  ['button', 'badge', 'stack', 'input'],
);
check(
  `node.dataset.fui = 'card';
   node.dataset["fui"] = "tabs";
   node.setAttribute("data-fui", "button");
   const properties = {'data-fui': 'action-bar'};
   const element = <span data-fui={flag ? 'icon' : 'avatar'} />;`,
  ['card', 'tabs', 'button', 'action-bar', 'icon', 'avatar'],
);
check(
  `import { Button as Save, type ButtonProps, /* render */ DialogClose } from 'formafui/react';
  export { CommandPalette as Search } from 'formafui/react/rich';
  import { Toggle } from 'another-lib';
  import type { FilePickerProps } from 'formafui/react';`,
  ['button', 'dialog', 'command'],
);
check(
  `import * as Forms from 'formafui/react/advanced-forms';
   import * as $ui from 'formafui/react';
   const App = () => <><Forms.DatePicker /><$ui.ContextMenu /></>;
   const control = $ui['KbdItem']; const ignored = MoreForms.Calendar;`,
  ['date-picker', 'context', 'kbd-list'],
);
check(
  `import * as UI from 'formafui/react';
   const { Dialog, Button: B } = UI;
   const { Chart } = UIExtra;`,
  ['dialog', 'button'],
);
check(
  `const $ui = require('formafui');
   const { notify: announce } = $ui;`,
  ['toast'],
);
check(`import { notify as show } from 'formafui/toast';`, ['toast']);
check(`<button data-toast-target="feedback"></button>`, ['toast']);
check('data-fui=button', ['button']);
check('<button data-copy-style="hidden" data-toast-target-label>', []);
check('<button data-dialog-open="article">', ['dialog']);
check('<button data-command-open>', ['command']);
check('<article data-viewer>', ['gallery']);
const dynamic = `<div data-fui="<?= $item['dialog'] ?>">
<div data-fui={item[ "tabs" ]} />
<div data-fui="<?= $item['type'] === 'editor' ? $a : $b ?>">`;
check(dynamic, []);
assert.deepEqual(unnamedLines(dynamic), [1, 2, 3]);
const partial = `<div data-fui="<?= $item['type'] ?? 'card' ?>">
<div data-fui="<?= $active ? 'button' : 'badge' ?>">
<div data-fui="<?= $active ? 'icon' : $other ?>">
<div data-fui={enabled ? item.kind : 'text'}>
<div data-fui={['button', 'badge'][index]}>`;
check(partial, ['card', 'button', 'badge', 'icon', 'text']);
assert.deepEqual(unnamedLines(partial), [1, 3, 4]);
const comments = `<button data-fui="button">Save</button>
<!-- <div data-fui="editor" data-copy="text"></div>
<div data-fui="<?= $ignored ?>"></div> -->
<script>const open = '<!--'; node.innerHTML = '<div data-fui="tabs">'; const close = '-->';</script>
<div data-fui="<?= $unknown ?>"></div>`;
check(comments, ['button', 'tabs']);
assert.deepEqual(unnamedLines(comments), [5]);
const script = `const open = '<!--'; node.innerHTML = '<div data-fui="tabs">'; const close = '-->';`;
assert.deepEqual(detect(script, 'page.ts'), new Set(['tabs']));
assert.deepEqual(
  unnamedLines(
    '<i data-fui={first}></i><i data-fui={second}></i>\r\n' +
      '<i data-fui={ok ?\n "button" : "badge"}></i>\n\n<i data-fui={last}></i>',
  ),
  [1, 5],
);
check(`<div data-fui={type === 'dialog' ? 'button' : 'avatar'} />`, ['button', 'avatar']);
check(`<div data-fui="<?= 'editor' != $type ? 'card' : 'badge' ?>">`, ['card', 'badge']);
check(`<div data-fui={['button', 'badge'][index]} />`, ['button', 'badge']);
check(`import{Button as B}from'formafui/react'`, ['button']);
check(
  `const { Stat: Count } = require('formafui/react');
  const UI = await import('formafui/react/rich');
  const C = UI.Kanban;`,
  ['stat', 'kanban'],
);
check(
  `Object.assign(node.dataset, { fui: 'stack' });
   const options = ['data-fui' => 'button'];
   node.dataset.fui = value;`,
  ['stack', 'button'],
);
check(`import { Button } from 'formafui/react';`, ['button']);
check(`<button data-fui="button"></button>`, ['button']);
check(`<button class="button"></button>`, []);
for (const [file, text, names, lines] of cases) {
  assert.deepEqual(detect(text, file), new Set(names), file);
  assert.deepEqual(unnamedLines(text, file), lines, file);
}
for (const [templates, tips] of propCases) {
  const root = mkdtempSync(join(tmpdir(), 'fui-props-'));
  try {
    for (const [file, text] of Object.entries(templates)) {
      const path = join(root, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    const { names, css } = buildStyles({ paths: [root], output: join(root, 'forma.css') });
    assert.equal(names.has('tooltip'), tips, templates['App.tsx']);
    assert.equal(css.includes("[data-fui='tooltip']"), tips, templates['App.tsx']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
// An open comment marker in a string must not hide what follows it.
for (const [file, open] of [
  ['page.php', `<?php if (str_starts_with($line, '<!--')) return;`],
  ['view.py', `if line.startswith('<!--'): return`],
  ['page.blade.php', '{{-- <!-- old banner --}}'],
])
  assert.deepEqual(detect(open + '\n<div data-fui="tabs">', file), new Set(['tabs']), file);
// A damaged or very long file must not stop a build.
for (const [file, make] of shapes) {
  const times = growth(make, (text) => {
    const start = process.cpuUsage();
    detect(text, file);
    const { user, system } = process.cpuUsage(start);
    return user + system;
  });
  assert.ok(times < 24, `${file} takes ${times.toFixed(1)} times as long with 8 times the size`);
}
const initial = new Set(['phone-input', 'datetime-picker', 'toast']);
const full = expand(initial);
assert.equal(initial.size, 3);
assert.deepEqual(expand(full), full);
for (const name of ['avatar', 'flag', 'select-menu', 'icon', 'calendar', 'input', 'progress-group'])
  assert.ok(full.has(name), name);
assert.ok(!full.has('kanban'));

// HTML makes explicit what the React wrapper and its behaviors create at run time.
const files = globSync('catalog/{variants/*/*,snippets/*}.tsx');
assert.ok(files.length > 400);
for (const file of files) {
  const html = detect(readFileSync(file.replace(/\.tsx$/, '.html'), 'utf8'));
  const react = expand(detect(readFileSync(file, 'utf8')));
  assert.deepEqual([...html.difference(react)], [], file);
}
console.log(`Forma component detection passed for ${files.length} HTML and React pairs.`);
