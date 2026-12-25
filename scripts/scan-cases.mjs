// What a template can look like when the name is not a plain attribute. Both scanners read these:
// [file name, text, component names, lines where the names cannot be known].
export const cases = [
  // Bound attributes are expressions, not names.
  ['list.vue', `<div :data-fui="compact ? 'card' : 'table'">`, ['card', 'table'], []],
  [
    'alpine.html',
    `<div v-bind:data-fui='"card"' x-bind:data-fui="\`table\`">`,
    ['card', 'table'],
    [],
  ],
  ['angular.html', `<p [attr.data-fui]="open ? 'card' : 'table'">`, ['card', 'table'], []],
  ['blade.php', `<x-box ::data-fui="open ? 'card' : 'table'" />`, ['card', 'table'], []],
  ['mode.vue', `<p :data-fui="mode === 'editor' ? 'card' : 'table'">`, ['card', 'table'], []],
  [
    'nested.vue',
    `<p :data-fui="a ? 'card' : b ? 'table' : 'badge'">\n<p :data-fui="open ? 'card' : kind">`,
    ['card', 'table', 'badge'],
    [2],
  ],
  [
    'bound.vue',
    `<p :data-fui="kind">\n<p v-bind:data-fui='kind'>\n<p x-bind:data-fui=kind>\n<p [attr.data-fui]="kind">\n<p :data-fui="kinds['tabs']">`,
    [],
    [1, 2, 3, 4, 5],
  ],
  ['solid.jsx', `<p attr:data-fui="card" />`, ['card'], []],
  [
    'string.js',
    `const row = "<p :data-fui=\\"open ? 'card' : 'table'\\">";`,
    ['card', 'table'],
    [],
  ],

  // Strings that are joined, and names that the string fills in.
  [
    'joined.php',
    `<?php echo '<div data-fui="' . ($modal ? 'dialog' : 'card') . '">' . $kind . 'table';`,
    ['dialog', 'card'],
    [],
  ],
  [
    'joined.js',
    `a = '<p data-fui="' + (open ? 'card' : 'table') + '">';\nb = "<p data-fui=\\"" + 'badge' + "\\">";\nc = '<p data-fui=' + (open ? 'tabs' : 'tree') + '>';`,
    ['card', 'table', 'badge', 'tabs', 'tree'],
    [],
  ],
  [
    'unknown.php',
    `<?php\necho '<p data-fui="' . $kind . '">';\necho "<p data-fui='" . kind('card') . "'>";\necho '<p data-fui="', $kind, '">';\nprintf('<p data-fui="%s">', $kind);`,
    ['card'],
    [2, 3, 4, 5],
  ],
  [
    'heredoc.php',
    `<?php echo <<<HTML\n<div data-fui="$kind">\n<p data-fui='$row->kind'>\nHTML;`,
    [],
    [2, 3],
  ],
  [
    'card.rb',
    `"<p data-fui=\\"#{open ? 'card' : 'table'}\\">\n<p data-fui='#{kind}'>"`,
    ['card', 'table'],
    [2],
  ],
  [
    'card.cshtml',
    `<p data-fui="@(open ? "card" : "table")">\n<p data-fui="@Model.Kind">`,
    ['card', 'table'],
    [2],
  ],
  // A selector looks a component up, it does not make one.
  ['find.js', `document.querySelector('[data-fui="' + name + '"]');`, [], []],

  // Properties, attributes and objects.
  [
    'create.js',
    `node.setAttribute('data-fui', open ? 'card' : 'table');\nnode.dataset.fui = wide ? 'tabs' : 'tree'\nnode.className = 'badge';\nh('p', { 'data-fui': wide ? 'stack' : 'cluster', title: 'editor' });`,
    ['card', 'table', 'tabs', 'tree', 'stack', 'cluster'],
    [],
  ],
  [
    'props.js',
    `node.setAttribute('data-fui', kind);\nnode.dataset.fui = kind;\nnode.dataset['fui'] = pick('card', [1, 2]);\nh('p', { 'data-fui': kind });\n$(node).attr("data-fui", kind);`,
    ['card'],
    [1, 2, 3, 4, 5],
  ],
  [
    'lines.js',
    `node.dataset.fui =\n  open && wide\n    ? 'card'\n    : 'table';\nnode.title = 'badge';`,
    ['card', 'table'],
    [],
  ],
  ['tag.php', `<?= tag('div', ['data-fui' => $kind, 'class' => 'card']) ?>`, [], [1]],
  [
    'types.ts',
    `interface Props { 'data-fui'?: string }\ntype Row = { 'data-fui': string; fui: string };\nif (node.dataset.fui === kind || node.getAttribute('data-fui') === kind) stop();\naddEventListener('fui:change', save);\nconst names = ['data-fui', kind];`,
    [],
    [],
  ],

  // React components that load later, or pass through another file.
  [
    'lazy.jsx',
    `const Day = lazy(() => import('@forma-ui/react').then((m) => ({ default: m.DatePicker })));\nconst Map = lazy(() => import('./map').then((m) => ({ default: m.Chart })));`,
    ['date-picker'],
    [],
  ],
  [
    'then.jsx',
    `import('@forma-ui/react').then(({ DatePicker, Tabs: T }) => show(DatePicker, T));\nconst Editor = dynamic(() => import('@forma-ui/react/rich').then((mod) => mod.Editor), { ssr: false });\nconst Chart = lazy(async () => ({ default: (await import('@forma-ui/react')).Chart }));\nimport("@forma-ui/react").then(function (ui) { return ui.Tree; });`,
    ['date-picker', 'tabs', 'editor', 'chart', 'tree'],
    [],
  ],
  [
    'barrel.ts',
    `export { Button } from '@forma-ui/react';\nexport * from '@forma-ui/react';\nexport * as Forms from '@forma-ui/react/advanced-forms';\nexport * from './own';\nexport type * from '@forma-ui/react';\nexport * from '@forma-ui/core';`,
    ['button'],
    [2, 3],
  ],

  [
    'whole.ts',
    `import * as UI from '@forma-ui/react';\nexport const parts = { ...UI };\nconst load = () => import('@forma-ui/react/rich');\ntype Props = import('@forma-ui/react').ButtonProps;\nimport('@forma-ui/core').then((core) => core.enhance());\nconst { Tabs } = await import('@forma-ui/react');`,
    ['tabs'],
    [1, 3],
  ],

  // Attributes that need a script, written as data: { … } or as element.dataset.
  [
    'form.html.erb',
    `<%= button_tag "Save", data: { fui: "button", toast_target: "feedback" } %>\n<%= link_to "Open", "#", :data => { :dialog_open => "review" } %>\n<%= tag.div data: { fui: open ? "card" : "table" } %>\n<%= tag.div data: { fui: kind } %>`,
    ['button', 'toast', 'dialog', 'card', 'table'],
    [4],
  ],
  [
    'button.php',
    `<?= Html::button('Find', ['data' => ['fui' => 'button', 'command-open' => 'menu']]) ?>`,
    ['button', 'command'],
    [],
  ],
  [
    'dataset.js',
    `a.dataset.dialogOpen = 'review';\nb.dataset['toastTarget'] = 'feedback';\nObject.assign(c.dataset, { fui: 'button', copy: 'text' });`,
    ['dialog', 'toast', 'button', 'tooltip'],
    [],
  ],
  [
    'request.js',
    `send({ data: { copy: true, tips: [], busy: 1 } });\nif (node.dataset.dialogOpen === id) open(node.dataset.copy);`,
    [],
    [],
  ],
];
