/*
  The names a template does not spell out. A React component can render other components, and
  enhance() can add them long after the first paint. Keep every state of those components, too.
*/
export const dependencies = {
  'action-bar': ['button', 'icon'],
  'alert-dialog': ['dialog', 'field', 'input'],
  autocomplete: ['input', 'avatar', 'flag', 'icon'],
  'avatar-group': ['avatar'],
  badge: ['icon'],
  banner: ['icon'],
  breadcrumbs: ['dropdown', 'icon'],
  'button-group': ['button'],
  calendar: ['input'],
  callout: ['icon'],
  carousel: ['button'],
  chart: ['table'],
  'checkbox-group': ['checkbox'],
  'color-picker': ['input', 'icon'],
  command: ['dialog', 'input', 'icon'],
  compare: ['icon'],
  composer: ['button', 'icon'],
  context: ['button'],
  'date-picker': ['calendar', 'select', 'icon'],
  'datetime-picker': ['date-picker', 'time-picker'],
  dialog: ['dialog-group', 'button'],
  dropdown: ['button'],
  editor: ['icon'],
  'empty-state': ['icon'],
  'file-picker': ['icon'],
  'file-upload': ['dropdown', 'icon'],
  input: ['input-group'],
  'input-group': ['icon'],
  'item-list': ['item'],
  kanban: ['icon'],
  'kbd-list': ['kbd'],
  'number-input': ['icon'],
  'otp-input': ['input'],
  pagination: ['select'],
  'password-input': ['icon'],
  'phone-input': ['select-menu'],
  pillbox: ['input', 'checkbox', 'icon'],
  popover: ['button'],
  profile: ['avatar'],
  progress: ['progress-group'],
  'radio-group': ['radio'],
  resizable: ['button', 'icon'],
  'select-menu': ['select', 'input', 'avatar', 'flag', 'icon'],
  'settings-group': ['settings-row'],
  sidebar: ['button', 'icon', 'tooltip'],
  stat: ['icon', 'progress'],
  'stat-group': ['stat'],
  table: ['button', 'icon'],
  'table-frame': ['table', 'checkbox'],
  'table-scroll': ['table'],
  tabs: ['icon'],
  'time-picker': ['input', 'icon'],
  toast: ['toast-region', 'icon', 'progress'],
  'toast-region': ['toast'],
};

/** Set iteration visits new entries once, including dependencies of dependencies. */
export function expand(names) {
  const found = new Set(names);
  for (const name of found) {
    if (Object.hasOwn(dependencies, name)) {
      for (const child of dependencies[name]) found.add(child);
    }
  }
  return found;
}

// Most components have the same name as their data-fui value, with capitals instead of hyphens.
// Parts with no data-fui of their own need the styles of their host.
export const parts = {
  ButtonLink: 'button',
  CardLink: 'card',
  CardHeader: 'card',
  CardBody: 'card',
  CardFooter: 'card',
  CardTitle: 'card',
  CheckboxOption: 'checkbox-group',
  CommandPalette: 'command',
  ContextMenu: 'context',
  DescriptionItem: 'description-list',
  DialogBody: 'dialog',
  DialogClose: 'dialog',
  DialogFooter: 'dialog',
  FormField: 'field',
  InputAddon: 'input-group',
  KbdItem: 'kbd-list',
  RatingValue: 'rating',
  SettingsOptions: 'settings-group',
  SidebarTrigger: 'sidebar',
  TabLinks: 'tabs',
  TableCount: 'table-frame',
  TableDetail: 'table',
  TableEmpty: 'table',
  TableExpand: 'table',
  TableRow: 'table',
  TableSortHeader: 'table',
  TimelineGroup: 'timeline',
  TimelineItem: 'timeline',
};

function include(found, owner, name) {
  if (owner === 'core') {
    if (name === 'notify' || name === 'toastBehaviors') found.add('toast');
    return;
  }
  if (!/^[A-Z]/.test(name) || name === 'Words' || name === 'Description') return;
  if (name === 'ToastTrigger') {
    found.add('toast');
    found.add('button');
  } else if (name === 'MoreFilters') {
    found.add('filter-bar');
    found.add('popover');
  } else {
    found.add(parts[name] ?? name.replace(/(?!^)[A-Z]/g, '-$&').toLowerCase());
  }
}

/*
  A name that the page fills in: data-fui="<?= $kind ?>", "{{ kind }}", "<%= kind %>", {kind},
  "$kind", "#{kind}", "@kind" or "%s". The names it can choose from are often spelled out there.
*/
const filled =
  /\bdata-fui\s*=\s*["'`]?\s*(<\?[^]*?\?>|\{\{[^]*?\}\}|\{%[^]*?%\}|<%[^]*?%>|[$#]?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|@\([^()]*(?:\([^()]*\)[^()]*)*\)|[$@][a-z_][^\s"'`<>]*|%(?:\d+\$)?s)/gi;
function spelled(code) {
  const names = [];
  for (const match of code.matchAll(/(['"`])([a-z][a-z0-9-]*)\1/g)) {
    // Neither a lookup key nor an operand in a condition names the rendered
    // component. Counting one would also suppress the dynamic name warning.
    const before = code.slice(0, match.index).trimEnd();
    const after = code.slice(match.index + match[0].length).trimStart();
    if (/[\p{L}\p{N}_)\]]\s*\[$/u.test(before)) continue;
    if (/(?:[!=]==?|<>)$/.test(before) || /^(?:[!=]==?|<>)/.test(after)) continue;
    names.push(match[2]);
  }
  return names;
}

// Match the native scanner's treatment of HTML comments. Keep strings in JS,
// embedded scripts, template expressions and attributes, plus source line numbers.
function active(source, file) {
  if (!source.includes('<!--') || /\.[cm]?[jt]sx?$/i.test(file)) return source;
  const tokens =
    /<!--[^]*?-->|\{\{!?--[^]*?--\}\}|\{#[^]*?#\}|<\?[^]*?(?:\?>|$)|<%[^]*?%>|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>[^]*?(?:<\/script\s*>|$)|<style\b[^>]*>[^]*?(?:<\/style\s*>|$)|<textarea\b[^>]*>[^]*?(?:<\/textarea\s*>|$)|<[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  return source.replace(tokens, (token) =>
    token.startsWith('<!--') && !token.startsWith('<!--#')
      ? ' ' + token.replace(/[^\n]/g, '')
      : token,
  );
}

// A literal fallback is worth keeping, but the other outcome may be dynamic.
function resolved(code) {
  let body = code
    .replace(/^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{%|[$#]?\{|@)|(?:\?>|%>|%\}|\}\}?)$/gi, '')
    .trim()
    .replace(/;+$/, '')
    .trimEnd();
  if (body.startsWith('(') && body.endsWith(')')) body = body.slice(1, -1).trim();
  return (
    /^(?:(?:[^?]|\?(?:\?|\.|->))+\?\s*['"`][a-z][a-z0-9-]*['"`]\s*:\s*)*['"`][a-z][a-z0-9-]*['"`]$/.test(
      body,
    ) ||
    /^\[\s*['"`][a-z][a-z0-9-]*['"`](?:\s*,\s*['"`][a-z][a-z0-9-]*['"`])*\s*,?\s*\]\s*\[[^\]]+\]$/.test(
      body,
    )
  );
}

/** The expression that starts here: up to the end of its argument, statement or joined string. */
function operand(text, start, joined = false) {
  const end = Math.min(text.length, start + 2000);
  let depth = 0;
  let at = start;
  for (; at < end; at++) {
    const mark = text[at];
    if (/["'`]/.test(mark)) {
      // Only a template literal goes on over several lines.
      const close = text.indexOf(mark, at + 1);
      if (close < 0 || (mark !== '`' && text.slice(at, close).includes('\n'))) break;
      at = close;
    } else if (/[([{]/.test(mark)) depth++;
    else if (/[)\]}]/.test(mark)) {
      if (!depth--) break;
    } else if (!depth) {
      if (/[;,]/.test(mark) || /^[?%]>/.test(text.slice(at, at + 2))) break;
      if (joined && /^[.+]\s*["'`]/.test(text.slice(at, at + 20))) break;
      // Without a semicolon the line ends it, unless the condition goes on.
      if (
        mark === '\n' &&
        !/[=?:&|+]\s*$/.test(text.slice(start, at)) &&
        !/^\s*[?:.&|+]/.test(text.slice(at, at + 200))
      )
        break;
    }
  }
  return text.slice(start, at);
}

// Vue, Alpine and Blade bind :data-fui="kind", v-bind: or x-bind:, and Angular [attr.data-fui].
// Any other prefix, such as attr:data-fui="card" in Solid, still has a plain name.
const bound = (text, at) =>
  /(?:(?:^|[^\w-]|[vx]-bind):|\[attr\.)$/.test(text.slice(Math.max(0, at - 12), at));

/** Every place that takes a name from an expression, as [where it is, the expression]. */
function expressions(text) {
  const places = [];
  for (const { index, 1: code } of text.matchAll(filled))
    if (!bound(text, index)) places.push([index, code]);
  const attribute = /\bdata-fui(?:\.[\w-]+)*\]?\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`<>]+))/gi;
  for (const { index, 1: double, 2: single, 3: plain } of text.matchAll(attribute))
    if (bound(text, index)) places.push([index, double ?? single ?? plain]);
  // '<div data-fui="' . $kind . '">', but not a selector: '[data-fui="' + name + '"]'.
  for (const { index, 0: head } of text.matchAll(/\bdata-fui\s*=\s*["'`]{1,2}\s*[.+,]\s*/gi))
    if (text[index - 1] !== '[') places.push([index, operand(text, index + head.length, true)]);

  function value(index, start) {
    const rest = text.slice(start, start + 200);
    const plain = rest.match(/^["'`][a-z][a-z0-9-]*["'`]/);
    if (plain) places.push([index, plain[0]]);
    // Neither a comparison, a string without a name to fill in, nor a type.
    else if (
      !/^(?:$|[=>]|["'`](?![^"'`\n]*[{$])|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|true|false)\b)/.test(
        rest,
      )
    )
      places.push([index, operand(text, start)]);
  }
  const assigned =
    /(?:\bdataset\s*(?:\.\s*fui|\[\s*['"]fui['"]\s*\])\s*=|attr(?:ibute)?\s*\(\s*\{?\s*['"]data-fui['"]\s*,|['"]data-fui['"]\s*(?::|=>))\s*/gi;
  for (const { index, 0: head } of text.matchAll(assigned)) value(index, index + head.length);
  for (const [index, body] of hashes(text))
    for (const { index: at, 0: head } of body.matchAll(/[{[,\s]['":]?fui['"]?\s*(?::|=>)\s*/g))
      value(index + at + 1, index + at + head.length);
  return places;
}

/** The body of data: { … } in Ruby, 'data' => [ … ] in PHP and Object.assign(node.dataset, { … }). */
function hashes(text) {
  return Array.from(text.matchAll(/\bdata(?:set)?['"]?\s*(?::|=>|,)\s*(?=[{[])/g), (match) => {
    const start = match.index + match[0].length;
    return [start, operand(text, start)];
  });
}
/** Scan text only. Templates are never evaluated and package imports are never followed. */
export function scan(source, file = '') {
  // HTML, PHP, Twig, JSX, element.dataset.fui, setAttribute and object literals.
  const text = active(source, file).replace(/\\(["'])/g, '$1');
  const names = new Set();
  // Where at least one name is only known when the page runs.
  const unknown = [];
  if (!/fui|data|@forma-ui\//i.test(text)) return { names, lines: [] };
  const attribute =
    /\bdata-fui\s*=\s*(?:["'`]([a-z][a-z0-9-]*)["'`]|([a-z][a-z0-9-]*)(?=[\s/>]|$))/gi;
  for (const { index, 1: quoted, 2: plain } of text.matchAll(attribute))
    if (!bound(text, index)) names.add(quoted ?? plain);
  const property =
    /(?:\bdataset\s*(?:\.\s*fui|\[\s*['"]fui['"]\s*\])\s*=|['"]data-fui['"]\s*(?:[:,]|=>)|\bfui\s*:)\s*["'`]([a-z][a-z0-9-]*)["'`]/gi;
  for (const [, name] of text.matchAll(property)) names.add(name);
  for (const [index, code] of expressions(text)) {
    for (const name of spelled(code)) names.add(name);
    if (!resolved(code)) unknown.push(index);
  }

  // Some trigger buttons have no data-fui value of their own.
  for (const kind of triggers(text)) names.add(/copy|tips/.test(kind) ? 'tooltip' : kind);
  if (text.includes('@forma-ui/')) for (const index of imports(text, names)) unknown.push(index);
  if (
    (names.has('cluster') && /\btips\b/.test(text)) ||
    (names.has('button') && /\bcopy(?:From)?\s*=/.test(text))
  )
    names.add('tooltip');
  return { names, lines: linesAt(text, unknown) };
}

/** Each affected line once, in order. */
function linesAt(text, places) {
  const lines = [];
  let line = 1;
  let offset = 0;
  for (const place of places.sort((a, b) => a - b)) {
    for (; offset < place; offset++) if (text[offset] === '\n') line++;
    if (lines.at(-1) !== line) lines.push(line);
  }
  return lines;
}

export const detect = (source, file) => scan(source, file).names;
export const unnamedLines = (source, file) => scan(source, file).lines;

/** data-dialog-open, dataset.dialogOpen = … and data: { dialog_open: … }, each as "dialog". */
function triggers(text) {
  const found = [];
  const attribute =
    /\bdata-(copy-from|copy|tips|toast-target|command-open|dialog-open|dialog-close)(?=[\s=/>"'`]|$)/gi;
  for (const [, name] of text.matchAll(attribute)) found.push(name);
  const property =
    /\bdataset\s*(?:\.\s*|\[\s*['"])(copyFrom|copy|tips|toastTarget|commandOpen|dialogOpen|dialogClose)(?:['"]\s*\])?\s*=[^=]/g;
  for (const [, name] of text.matchAll(property)) found.push(name);
  for (const [, body] of hashes(text)) {
    const key =
      /[{[,\s]['":]?(copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close))['"]?\s*(?::|=>)/gi;
    // Any request can send data: { copy: … }, so the short words need a component beside them.
    const component = /[{[,\s]['":]?fui['"]?\s*(?::|=>)/.test(body);
    for (const [, name] of body.matchAll(key))
      if (component || !/^(?:copy|tips)$/i.test(name)) found.push(name);
  }
  return found.map((name) => name.toLowerCase().match(/^(?:copy|tips|toast|command|dialog)/)[0]);
}

/** Add what is imported from Forma, and return the places that do not say which components. */
function imports(text, names) {
  const unknown = [];
  // Inspect the original export, never a local alias or a similarly named third party component.
  function bindings(owner, specifiers) {
    const list = specifiers.slice(1, -1).replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '');
    for (const item of list.split(',')) include(names, owner, item.trim().split(/[\s:=]/)[0]);
  }
  /** The components read from one variable: UI.Button, UI['Button'] or const { Button } = UI. */
  function members(index, owner, variable, text) {
    const prefix = variable.replaceAll('$', '\\$');
    const access = new RegExp(`(?<![\\w$])${prefix}\\s*(?:\\.\\s*|\\[\\s*['"])([\\w$]+)`, 'g');
    const read = Array.from(text.matchAll(access), ([, name]) => name);
    for (const name of read) include(names, owner, name);
    const destructure = new RegExp(
      `\\b(?:const|let|var)\\s*(\\{[^{}]*\\})\\s*=\\s*${prefix}(?![\\w$])`,
      'g',
    );
    const lists = Array.from(text.matchAll(destructure), ([, list]) => list);
    for (const list of lists) bindings(owner, list);
    // It goes somewhere else as a whole, such as { ...UI } or UI[name].
    if (owner === 'react' && !read.length && !lists.length) unknown.push(index);
  }
  const fixed =
    /\b(?:import|export)\s*(?:[\w$]+\s*,\s*)?(\{[^}]*\}|\*\s*as\s+[\w$]+)\s*from\s*['"]@forma-ui\/(react|core)(?:\/[^'"]*)?['"]/g;
  const load =
    /\b(?:const|let|var)\s+(\{[^}]*\}|[\w$]+)\s*=\s*(?:await\s+import|require)\s*\(\s*['"]@forma-ui\/(react|core)(?:\/[^'"]*)?['"]\s*\)/g;
  for (const found of [...text.matchAll(fixed), ...text.matchAll(load)]) {
    const [, specifiers, owner] = found;
    if (specifiers.startsWith('{')) bindings(owner, specifiers);
    else members(found.index, owner, specifiers.split(/\s+/).at(-1), text);
  }

  // lazy(() => import('@forma-ui/react').then((m) => ({ default: m.DatePicker })))
  const late = /\bimport\s*\(\s*['"]@forma-ui\/(react|core)(?:\/[^'"]*)?['"]\s*\)/g;
  for (const { index, 0: head, 1: owner } of text.matchAll(late)) {
    const start = index + head.length;
    const rest = text.slice(start, start + 500);
    const then = rest.match(
      /^\s*\)?\s*\.\s*then\s*\(\s*(?:async\s+)?(?:function\s*)?\(?\s*(\{[^}]*\}|[\w$]+)\s*(?::[^)=]*)?\)?\s*(?:=>)?\s*/,
    );
    // (await import('@forma-ui/react')).DatePicker
    const member = rest.match(/^\s*\)\s*\.\s*([\w$]+)/);
    if (then?.[1].startsWith('{')) bindings(owner, then[1]);
    else if (then) members(index, owner, then[1], operand(text, start + then[0].length));
    else if (member) include(names, owner, member[1]);
    // A type, or a variable that is read above. Anything else passes on the whole module.
    else if (
      owner === 'react' &&
      !/^\s*\./.test(rest) &&
      !/(?:=\s*await|\btypeof)\s*$/.test(text.slice(Math.max(0, index - 20), index))
    )
      unknown.push(index);
  }

  // Another file imports from here, and only that one knows which components.
  const all = /\bexport\s*\*\s*from\s*['"]@forma-ui\/react(?:\/[^'"]*)?['"]/g;
  for (const { index } of text.matchAll(all)) unknown.push(index);
  return unknown;
}
