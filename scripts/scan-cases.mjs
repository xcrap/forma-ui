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
  ...[
    "'button' === mode",
    "mode === 'button'",
    "'button'\n  !== mode",
    "'button' in flags",
    "'button'\n in flags",
    "'button'\n /* old */ === mode",
    "'button' as const === mode",
    "'button' /* old */ !== mode",
    "'button' /* old, 'tag' */ === mode",
  ].map((condition) => [
    'comparison.js',
    `node.dataset.fui = ${condition} ? 'dialog' : 'alert-dialog'`,
    ['dialog', 'alert-dialog'],
    [],
  ]),
  [
    'trailing-comments.js',
    `node.dataset.fui = 'dialog' // replaces 'tree'
     node.dataset.fui = 'tabs' /* optional */;`,
    ['dialog', 'tabs'],
    [],
  ],
  [
    'comparison-properties.js',
    `node.setAttribute('data-fui', 'card' != mode ? 'tabs' : 'tree');
     Object.assign(node.dataset, { fui: 'stack' === kind ? 'badge' : unknown });
     const props = { 'data-fui': 'dialog' === kind ? a : b };`,
    ['tabs', 'tree', 'badge'],
    [2, 3],
  ],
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

  ['script.html', '<script>node.dataset.fui="dialog"</script>', ['dialog'], []],

  // React components that load later, or pass through another file.
  ...[
    "import * as UI from 'formafui/react'; const Save = React.memo(UI.Button);",
    "import { Button } from 'formafui/react'; const Save = Button /* alias */;",
  ].map((text) => ['alias.jsx', text + ' <Save copy="text"/>', ['button', 'tooltip'], []]),
  [
    'direct.jsx',
    `import { Button, Cluster } from 'formafui/react'; <Cluster tips><Button copy="This"/></Cluster>`,
    ['button', 'cluster', 'tooltip'],
    [],
  ],
  [
    'renamed.jsx',
    `import { Button as Save } from 'formafui/react/primitives'; <Save onClick={() => go()} copyFrom="name"/>`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'local-alias.jsx',
    `import { Button, Cluster } from 'formafui/react';
     const MyButton = Button; const MyCluster = Cluster;
     <MyCluster tips><MyButton copy="This"/></MyCluster>`,
    ['button', 'cluster', 'tooltip'],
    [],
  ],
  [
    'local-copy.jsx',
    `import { Button as Action } from 'formafui/react';
     const MyButton = Action, Save = MyButton;
     <div>What's new?<Save copy='This'/></div>`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'local-unrelated.jsx',
    `import {Button, Cluster} from 'formafui/react'; const MyButton = Other; const Choice = Button ? A : B;
     <Cluster><MyButton copy="This"/><Choice copy="This"/><Button/></Cluster>`,
    ['button', 'cluster'],
    [],
  ],
  ...[
    `import { Button } from 'formafui/react'; const Save = React.memo(Button);`,
    `import * as UI from 'formafui/react'; const { Button: Save = Backup } = UI;`,
    `import * as UI from 'formafui/react'; const { Button: Save } = UI;`,
    `import * as UI from 'formafui/react'; const Save = UI.Button;`,
    `const UI = await import('formafui/react'); const Save = UI['Button'];`,
    `const Save = (await import('formafui/react')).Button;`,
    `const Save = require('formafui/react').Button;`,
  ].map((text) => ['alias.jsx', text + ' <Save copyFrom="name" />', ['button', 'tooltip'], []]),
  [
    'dynamic-namespace.jsx',
    `const UI = (await import('formafui/react')); <UI.Cluster tips/>`,
    ['cluster', 'tooltip'],
    [],
  ],
  [
    'callback.jsx',
    `import('formafui/react').then(({ Button: Save }) => <Save copy="This" />)`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'lazy-copy.jsx',
    `const Save = lazy(() => import('formafui/react').then(ui => ({default: ui.Button}))); <Save copy="This"/>`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'object-copy.jsx',
    `import { Button } from 'formafui/react'; const UI = { Button }; <UI.Button copy="This"/>`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'spread-shorthand.jsx',
    `import { Cluster } from 'formafui/react'; const tips = true; <Cluster {...{tips}} />`,
    ['cluster', 'tooltip'],
    [],
  ],
  [
    'spread-tips.jsx',
    `import { Cluster } from 'formafui/react'; const props = { tips: true }; <Cluster {...props} />`,
    ['cluster', 'tooltip'],
    [],
  ],
  [
    'require.jsx',
    `const { Button: Save } = require('formafui/react'); <Save copy="This"/>`,
    ['button', 'tooltip'],
    [],
  ],
  [
    'namespace.jsx',
    `import * as UI from 'formafui/react'; <UI.Cluster tips />`,
    ['cluster', 'tooltip'],
    [],
  ],
  [
    'unrelated.jsx',
    `import { Button as Save, Cluster } from 'formafui/react';
     import { Button } from 'other';
     <Cluster><Save label="copy = text"/><Button copy="This"/><Other tips/></Cluster>`,
    ['button', 'cluster'],
    [],
  ],
  [
    'lazy.jsx',
    `const Day = lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })));\nconst Map = lazy(() => import('./map').then((m) => ({ default: m.Chart })));`,
    ['date-picker'],
    [],
  ],
  [
    'then.jsx',
    `import('formafui/react').then(({ DatePicker, Tabs: T }) => show(DatePicker, T));\nconst Editor = dynamic(() => import('formafui/react/rich').then((mod) => mod.Editor), { ssr: false });\nconst Chart = lazy(async () => ({ default: (await import('formafui/react')).Chart }));\nimport("formafui/react").then(function (ui) { return ui.Tree; });`,
    ['date-picker', 'tabs', 'editor', 'chart', 'tree'],
    [],
  ],
  [
    'barrel.ts',
    `export { Button } from 'formafui/react';\nexport * from 'formafui/react';\nexport * as Forms from 'formafui/react/advanced-forms';\nexport * from './own';\nexport type * from 'formafui/react';\nexport * from 'formafui';`,
    ['button'],
    [2, 3],
  ],

  [
    'whole.ts',
    `import * as UI from 'formafui/react';\nexport const parts = { ...UI };\nconst load = () => import('formafui/react/rich');\ntype Props = import('formafui/react').ButtonProps;\nimport('formafui').then((core) => core.enhance());\nconst { Tabs } = await import('formafui/react');`,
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
    'album.html.erb',
    `<%= tag.article data: { viewer: true, address: "photo" } %>\n<a href="a.jpg" data-viewer="false">`,
    ['gallery'],
    [],
  ],
  [
    'album.js',
    `article.dataset.viewer = '';\nload({ data: { viewer: { login: name } } });\nif (list.dataset.viewer === '') show();`,
    ['gallery'],
    [],
  ],
  [
    'account.js',
    `load({ data: { viewer: { login: name }, viewers: "all" } });\nconst reader = '[data-viewer-name]';`,
    [],
    [],
  ],
  [
    'request.js',
    `send({ data: { copy: true, tips: [], busy: 1 } });\nif (node.dataset.dialogOpen === id) open(node.dataset.copy);`,
    [],
    [],
  ],

  // A name that is only partly there cannot be read.
  [
    'part.php',
    `<p data-fui="date-<?= $x ?>">\n<?php echo '<p data-fui="date-' . $x . '">';\n$a->attr('data-fui', 'date-' . $x);\necho '<p data-fui="' . ($x ? 'date' : 'time') . '-picker">';`,
    ['date-'],
    [1, 2, 3, 4],
  ],
  [
    'part.js',
    'a = `<p data-fui="date-${x}">`;\nb.dataset.fui = `date-${x}`;\nc.dataset.fui = "tabs" + x;',
    ['tabs'],
    [1, 2, 3],
  ],

  // Text between the tags of a condition.
  [
    'raw.blade.php',
    `<p data-fui="{!! $open ? 'card' : 'table' !!}">\n<p data-fui="{!! $kind !!}">\n<p data-fui="@if($open)tabs@else tree@endif">`,
    ['card', 'table', 'tabs', 'tree'],
    [2],
  ],
  [
    'if.twig',
    `<p data-fui="{% if a %}card{% elseif b %}table{% else %}{{ kind }}{% endif %}">\n<p data-fui="{% if a %}tabs{% else %}tree{% endif %}">`,
    ['card', 'table', 'tabs', 'tree'],
    [1],
  ],
  [
    'if.php',
    `<p data-fui="<?php if ($a): ?>card<?php else: ?>table<?php endif ?>">\n<p data-fui="<?php if ($a) { ?>tabs<?php } else { ?>tree<?php } ?>">\n<p data-fui="<?php if ($a) echo $kind; ?>">`,
    ['card', 'table', 'tabs', 'tree'],
    [3],
  ],
  ['if.erb', `<p data-fui="<% if a %>card<% else %>table<% end %>">`, ['card', 'table'], []],
  ['if.hbs', `<p data-fui="{{#if a}}card{{else}}table{{/if}}">`, ['card', 'table'], []],
  ['if.svelte', `<p data-fui="{#if a}card{:else}table{/if}">`, ['card', 'table'], []],
  ['if.gohtml', `<p data-fui="{{ if .A }}card{{ else }}table{{ end }}">`, ['card', 'table'], []],
  ['if.tpl', `<p data-fui="{if $a}card{else}table{/if}">`, ['card', 'table'], []],
  ['if.ftl', `<p data-fui="<#if a>card<#else>table</#if>">`, ['card', 'table'], []],
  [
    'page.jsp',
    `<p data-fui="<c:if test='\${a}'>card</c:if>">\n<p data-fui="<c:out value='\${kind}'/>">`,
    ['card'],
    [2],
  ],
  ['page.vm', `<p data-fui="$!kind">\n<p data-fui="$!{kind}">`, [], [1, 2]],
  ['row.php', `<?php echo "<p data-fui='$row->kind'><p data-fui=\\"$kinds['x']\\">";`, [], [1]],
  ['braces.js', 'a = `<p data-fui="${open ? `card` : pick({ a: { b: 1 } })}">`;', ['card'], [1]],

  // Symbols and keyword arguments.
  [
    'form.rb',
    `button_tag 'Save', data: { fui: :button }\ndiv(data_fui: "card", data_dialog_open: "review")\ndiv(data_fui: open ? :tabs : :tree)\ndiv(data_fui: kind)`,
    ['button', 'card', 'dialog', 'tabs', 'tree'],
    [4],
  ],
  ['view.py', `Div(data_fui="card")\nDiv(data_fui=kind)`, ['card'], [2]],
  ['View.elm', `div [ attribute "data-fui" "card" ] []`, ['card'], []],

  // Pug, Slim and Haml have an expression after the sign.
  [
    'page.pug',
    `button(data-fui='button' type='submit') Save\ndiv(data-fui=kind)\ndiv(data-fui=open ? 'card' : 'table')\ndiv(data-fui='date-' + kind)`,
    ['button', 'card', 'table', 'date-'],
    [2, 4],
  ],
  [
    'page.slim',
    `button data-fui="button" Save\ndiv data-fui=kind\ndiv data-fui=(open ? "card" : "table") Text`,
    ['button', 'card', 'table'],
    [2],
  ],
  [
    'page.haml',
    `%button{data: {fui: 'button'}} Save\n%p(data-fui=kind)\n%div{"data-fui" => "card"}`,
    ['button', 'card'],
    [2],
  ],

  // Other ways to set the attribute.
  [
    'attributes.php',
    `<?php $a['data-fui'] = $open ? 'card' : 'table';\n$a['data-fui'] = $kind;\nif ($a['data-fui'] === $kind) return;`,
    ['card', 'table'],
    [2],
  ],
  [
    'attributes.js',
    `h('p', { ['data-fui']: open ? 'card' : 'table' });\nnode?.dataset?.fui;\nnode.dataset.fui ||= 'tabs';\nnode.dataset.fui ??= kind;\nnode.setAttributeNS(null, 'data-fui', open ? 'tree' : 'badge');\nconst own = open ? props['data-fui'] : kind;`,
    ['card', 'table', 'tabs', 'tree', 'badge'],
    [4],
  ],
  ['host.ts', `@Component({ host: { '[attr.data-fui]': 'kind' } })`, [], [1]],

  // Quotes that are written for another language.
  [
    'page.json',
    `{"a":"<p data-fui=\\u0022card\\u0022>","b":"{\\"html\\":\\"<p data-fui=\\\\\\"table\\\\\\">\\"}"}`,
    ['card', 'table'],
    [],
  ],
  [
    'frame.html',
    `<iframe srcdoc="<p data-fui=&quot;card&quot;><p data-fui=&#34;table&#34;>"></iframe>\n<p :data-fui="open ? &quot;tabs&quot; : &quot;tree&quot;">`,
    ['card', 'table', 'tabs', 'tree'],
    [],
  ],

  // A comment marker is only text in a file that is no page.
  ['comment.py', `a = '<!--'\nb = '<p data-fui="card">'\nc = '-->'`, ['card'], []],
  ['comment.go', 'a := `<!--`\nb := `<p data-fui="card">`\nc := `-->`', ['card'], []],
  ['comment.md', 'Write `<!--`.\n\n<p data-fui="card">\n\nThen `-->`.', ['card'], []],
  ['comment.astro', `---\nconst a = '<!--';\n---\n<p data-fui="card">\n<!-- end -->`, ['card'], []],

  // React components from a variable, and from a module that loads later.
  [
    'braces.tsx',
    `import {\n  Tabs, /* see {Tree} */\n  // Dialog } is not here\n  Tree,\n} from 'formafui/react';`,
    ['tabs', 'tree'],
    [],
  ],
  [
    'index.tsx',
    `import * as UI from 'formafui/react';\nconst One = UI[name];\nconst Two = UI.Button;`,
    ['button'],
    [1],
  ],
  [
    'pass.tsx',
    `import * as UI from 'formafui/react';\n<UI.Button />;\nrender(<App components={UI} />);`,
    ['button'],
    [1],
  ],
  [
    'rest.tsx',
    `import * as UI from 'formafui/react';\nconst { Button, ...others } = UI;`,
    ['button'],
    [1],
  ],
  [
    'read.tsx',
    `import * as UI from 'formafui/react';\nconst { Tabs } = UI, { Tree } = UI;\nUI?.Button;\nthis.UI.Card;`,
    ['tabs', 'tree', 'button', 'card'],
    [],
  ],
  [
    'require.js',
    `const Tabs = require('formafui/react').Tabs;\nvar _react = _interopRequireWildcard(require('formafui/react'));\n(0, _jsx.jsx)(_react.Button, {});\nexports.UI = require('formafui/react');`,
    ['tabs', 'button'],
    [4],
  ],
  [
    'late.tsx',
    `const Day = lazy(() => import(/* webpackChunkName: "day" */ 'formafui/react').then((m) => ({ default: m.DatePicker })));\nconst { Tabs } = (await import(\`formafui/react\`));\nlet UI;\nUI = await import('formafui/react');\nUI.Tree;\nconst Map = loadable(() => import('formafui/react'), { resolveComponent: (m) => m.Chart });\nimport('formafui/react').then((m) => show(m[name]));`,
    ['date-picker', 'tabs', 'tree'],
    [6, 7],
  ],
  [
    'types.tsx',
    `let UI: typeof import('formafui/react');\ntype Props = import('formafui/react').ButtonProps;\nimport type * as Types from 'formafui/react';`,
    [],
    [],
  ],

  // notify() makes its own markup. A page can load it from a folder or another server.
  [
    'notify.html',
    `<script type="module">import { enhance, notify } from '/forma/src/index.js';</script>`,
    ['toast'],
    [],
  ],
  ['format.js', `import { notify } from './format.js';`, [], []],
  ['undo.js', `import { notifyUndo as undo } from 'formafui/undo';`, ['toast'], []],
  ['undo-local.js', `import { notifyUndo } from './app/undo';`, [], []],
  [
    'columns.js',
    `import { createColumns as columns } from 'formafui/columns';`,
    ['switch', 'item', 'item-list', 'cluster', 'button', 'popover', 'icon'],
    [],
  ],
  [
    'panel.js',
    `import { columnPanel as columns } from 'formafui/columns';`,
    ['switch', 'item', 'item-list', 'cluster', 'button', 'popover', 'icon'],
    [],
  ],
  [
    'columns.tsx',
    `import { ColumnManager as Columns } from 'formafui/react';`,
    ['switch', 'item', 'item-list', 'cluster', 'button', 'popover', 'icon'],
    [],
  ],
  [
    'other-columns.tsx',
    `import { Button } from 'formafui/react'; import { createColumns, notifyUndo } from './grid';`,
    ['button'],
    [],
  ],
  ['list.tsx', `import { useColumns, useList } from 'formafui/react';`, [], []],
  ['copy.js', `import { copyText as write } from 'formafui/copy';`, ['tooltip'], []],
  ['hints.js', `import { tipsBehaviors } from 'formafui/behaviors';`, ['tooltip'], []],
  ['other.js', `import { copyText } from './clipboard.js';`, [], []],

  // For the two scanners a letter with an accent, or of another alphabet, ends a word.
  [
    'accent.html',
    `<button class=édata-dialog-open>日本data-copy="x"</button><p é:data-fui="open ? 'card' : 'tabs'">`,
    ['dialog', 'tooltip', 'card', 'tabs'],
    [],
  ],
  // The name of a variable can have one.
  [
    'accent.tsx',
    `import * as Peças from 'formafui/react';\nPeças.Card;\nPeça.Tabs;\nPeçasé.Tree;`,
    ['card'],
    [],
  ],
];

// These are scanned together. A prop may be applied several files away from Forma.
export const propCases = [
  [
    {
      'ui.ts': `export { Button as default, Cluster } from 'formafui/react'`,
      'App.tsx': `import Save, { Cluster } from './ui'; <Cluster><Save copy="text"/></Cluster>`,
    },
    true,
  ],
  [
    {
      'ui.ts': `export { Button as default } from 'formafui/react'`,
      'App.tsx': `import Save from './ui'; <Save copy="text"/>`,
    },
    true,
  ],
  [
    {
      'ui.ts': `export { Button } from 'formafui/react'`,
      'index.ts': `export * from './ui'; export * from './index'`,
      'App.tsx': `import { Button as Save } from './index'; <Save copy="text"/>`,
    },
    true,
  ],
  [
    {
      'ui.ts': `export { Button as default } from 'formafui/react'`,
      'index.ts': `export * from './ui'`,
      'App.tsx': `import Save from './index'; <Save copy="text"/>`,
    },
    false,
  ],
  [
    {
      'ui.ts': `export { Button, Cluster } from 'formafui/react'`,
      'App.tsx': `import { Button, Cluster } from './ui'; <Cluster tips><Button copy="This">Copy</Button></Cluster>`,
    },
    true,
  ],
  [
    {
      'ui.ts': `export { Button as Action } from 'formafui/react/primitives'`,
      'App.tsx': `import { Action as Save } from './ui.js'; <Save copyFrom="name" />`,
    },
    true,
  ],
  [
    {
      'ui.ts': `import { Cluster as Group } from 'formafui/react'; export { Group }`,
      'components/index.ts': `export { Group as Controls } from '../ui'`,
      'App.tsx': `import * as UI from './components'; <UI.Controls tips />`,
    },
    true,
  ],
  [
    {
      'ui.ts': `export { Button, Cluster } from 'formafui/react'`,
      'other.ts': `export { Button } from 'other'`,
      'App.tsx': `import { Button } from './other'; import { Cluster, Button as Save } from './ui';
        <Cluster><Save /><Button copy="text"/><Other tips /></Cluster>`,
    },
    false,
  ],
];
