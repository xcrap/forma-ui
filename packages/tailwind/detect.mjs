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
  A name that the page fills in: data-fui="<?= $kind ?>", "{{ kind }}", "<%= kind %>" or {kind}.
  The names it can choose from are often spelled out right there.
*/
const filled =
  /\bdata-fui\s*=\s*["'`]?\s*(<\?[^]*?\?>|\{\{[^]*?\}\}|\{%[^]*?%\}|<%[^]*?%>|\$?\{[^{}]*\})/g;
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
    /<!--[^]*?(?:-->|$)|<\?[^]*?\?>|<%[^]*?%>|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>[^]*?(?:<\/script\s*>|$)|<style\b[^>]*>[^]*?(?:<\/style\s*>|$)|<textarea\b[^>]*>[^]*?(?:<\/textarea\s*>|$)|<[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  return source.replace(tokens, (token) =>
    token.startsWith('<!--') && !token.startsWith('<!--#')
      ? ' ' + token.replace(/[^\n]/g, '')
      : token,
  );
}

// A literal fallback is worth keeping, but the other outcome may be dynamic.
function resolved(code) {
  let body = code
    .replace(/^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{%|\$?\{)|(?:\?>|%>|%\}|\}\}?)$/gi, '')
    .trim()
    .replace(/;+$/, '')
    .trimEnd();
  if (body.startsWith('(') && body.endsWith(')')) body = body.slice(1, -1).trim();
  return (
    /^(?:(?:[^?]|\?(?:\?|\.|->))+\?\s*['"`][a-z][a-z0-9-]*['"`]\s*:\s*)?['"`][a-z][a-z0-9-]*['"`]$/.test(
      body,
    ) ||
    /^\[\s*['"`][a-z][a-z0-9-]*['"`](?:\s*,\s*['"`][a-z][a-z0-9-]*['"`])*\s*,?\s*\]\s*\[[^\]]+\]$/.test(
      body,
    )
  );
}

/** The lines where a component has at least one unresolved runtime name. */
export function unnamedLines(source, file = '') {
  source = active(source, file);
  const lines = [];
  let line = 1;
  let offset = 0;
  for (const match of source.matchAll(filled)) {
    if (resolved(match[1])) continue;
    // Count each newline once and report each affected line once, as in the native scanner.
    while (offset < match.index) {
      if (source[offset] === '\n') line++;
      offset++;
    }
    if (lines.at(-1) !== line) lines.push(line);
  }
  return lines;
}

/** Scan text only. Templates are never evaluated and package imports are never followed. */
export function detect(source, file = '') {
  source = active(source, file);
  const found = new Set();
  // HTML, PHP, Twig, JSX, element.dataset.fui, setAttribute and object literals.
  const text = source.replace(/\\(["'])/g, '$1');
  const html = /\bdata-fui\s*=\s*([a-z][a-z0-9-]*)(?=[\s/>]|$)/gi;
  for (const [, value] of text.matchAll(html)) found.add(value);
  const attribute =
    /(?:\bdata-fui\s*=|\bdataset\s*(?:\.\s*fui|\[\s*['"]fui['"]\s*\])\s*=|['"]data-fui['"]\s*(?:[:,]|=>)|\bfui\s*:)\s*(?:["'`]([a-z][a-z0-9-]*)["'`]|\{([^{}]*)\})/gi;
  for (const [, value, expression] of text.matchAll(attribute)) {
    if (value) found.add(value);
    else for (const choice of spelled(expression)) found.add(choice);
  }
  for (const [, code] of text.matchAll(filled)) for (const name of spelled(code)) found.add(name);
  if (/\bdata-toast-target(?=[\s=/>"'`]|$)/i.test(text)) found.add('toast');
  if (/\bdata-(?:tips|copy|copy-from)(?=[\s=/>"'`]|$)/i.test(text)) found.add('tooltip');
  if (/\bdata-dialog-(?:open|close)(?=[\s=/>"'`]|$)/i.test(text)) found.add('dialog');
  if (/\bdata-command-open(?=[\s=/>"'`]|$)/i.test(text)) found.add('command');

  // Inspect the original export, never a local alias or a similarly named third party component.
  const imports =
    /\b(?:import|export)\s*(?:[\w$]+\s*,\s*)?(\{[^}]*\}|\*\s*as\s+[\w$]+)\s*from\s*['"]@forma-ui\/(react|core)(?:\/[^'"]*)?['"]/g;
  const load =
    /\b(?:const|let|var)\s+(\{[^}]*\}|[\w$]+)\s*=\s*(?:await\s+import|require)\s*\(\s*['"]@forma-ui\/(react|core)(?:\/[^'"]*)?['"]\s*\)/g;
  function bindings(owner, specifiers) {
    const list = specifiers.slice(1, -1).replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '');
    for (const item of list.split(',')) include(found, owner, item.trim().split(/[\s:=]/)[0]);
  }
  for (const [, specifiers, owner] of [...text.matchAll(imports), ...text.matchAll(load)]) {
    if (!specifiers.startsWith('{')) {
      const prefix = specifiers.split(/\s+/).at(-1).replaceAll('$', '\\$');
      const access = new RegExp(`(?<![\\w$])${prefix}\\s*(?:\\.\\s*|\\[\\s*['"])([\\w$]+)`, 'g');
      for (const [, name] of text.matchAll(access)) include(found, owner, name);
      const destructure = new RegExp(
        `\\b(?:const|let|var)\\s*(\\{[^{}]*\\})\\s*=\\s*${prefix}(?![\\w$])`,
        'g',
      );
      for (const [, list] of text.matchAll(destructure)) bindings(owner, list);
    } else {
      bindings(owner, specifiers);
    }
  }
  if (
    (found.has('cluster') && /\btips\b/.test(text)) ||
    (found.has('button') && /\bcopy(?:From)?\s*=/.test(text))
  )
    found.add('tooltip');
  return found;
}
