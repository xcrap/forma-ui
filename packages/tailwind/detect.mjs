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
  editor: ['dropdown', 'icon'],
  'empty-state': ['icon'],
  'file-picker': ['icon'],
  'file-upload': ['dropdown', 'icon'],
  gallery: ['dialog', 'button', 'checkbox', 'dropdown', 'icon', 'skeleton'],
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
  'tags-input': ['input', 'avatar', 'flag', 'icon'],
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
  GalleryCount: 'gallery',
  GalleryItem: 'gallery',
  GalleryViewer: 'gallery',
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

function include(found, name) {
  if (!/^[A-Z]/.test(name) || name === 'Words' || name === 'Description') return;
  if (name === 'ToastTrigger') {
    found.add('toast');
    found.add('button');
  } else if (name === 'MoreFilters') {
    found.add('filter-bar');
    found.add('popover');
  } else if (name === 'Pagination') {
    // Its page size is a menu. In HTML the menu is there to be found.
    found.add('pagination');
    found.add('select-menu');
  } else {
    found.add(parts[name] ?? name.replace(/(?!^)[A-Z]/g, '-$&').toLowerCase());
  }
}

// Only these show <!-- --> to nobody. In any other file it can be a part of a string.
const markup =
  /\.(?:[xs]?html?|php\d?|phtml|inc|vue|svelte|astro|twig|jinja2?|j2|njk|nunjucks|liquid|hbs|handlebars|mustache|erb|rhtml|ejs|eta|[hl]?eex|cshtml|vbhtml|razor|jspf?|ftlh?|vm|tpl|latte|gohtml|tmpl|as[pc]x?|master|marko|xml|svg)$/i;

// Match the native scanner's treatment of HTML comments. Keep strings in JS,
// embedded scripts, template expressions and attributes, plus source line numbers.
function active(source, file) {
  if (!source.includes('<!--') || (file && !markup.test(file))) return source;
  const tokens =
    /^\s*---\r?\n[^]*?\n---|<!--[^]*?-->|\{\{!?--[^]*?--\}\}|\{#[^]*?#\}|<\?[^]*?(?:\?>|$)|<%[^]*?%>|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>[^]*?(?:<\/script\s*>|$)|<style\b[^>]*>[^]*?(?:<\/style\s*>|$)|<textarea\b[^>]*>[^]*?(?:<\/textarea\s*>|$)|<[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  return source.replace(tokens, (token) =>
    token.startsWith('<!--') && !token.startsWith('<!--#')
      ? ' ' + token.replace(/[^\n]/g, '')
      : token,
  );
}

/** The names that an expression spells out, as 'card' or as :card in Ruby. */
function spelled(code) {
  const names = [];
  const literal = /(["'`])([a-z][a-z0-9-]*)\1|(?<![^\s([{,?]):([a-z][a-z0-9]*)\b/g;
  for (const { index, 0: text, 2: quoted, 3: symbol } of code.matchAll(literal)) {
    // Neither a lookup key nor an operand in a condition names the rendered
    // component. Counting one would also suppress the dynamic name warning.
    const before = code.slice(0, index).trimEnd();
    const after = code.slice(index + text.length).trimStart();
    if (/[\p{L}\p{N}_)\]]\s*\[$/u.test(before)) continue;
    if (/(?:[!=]==?|<>)$/.test(before) || /^(?:[!=]==?|<>)/.test(after)) continue;
    names.push(quoted ?? symbol);
  }
  return names;
}

// A literal fallback is worth keeping, but the other outcome may be dynamic.
function resolved(code) {
  let body = code
    .replace(
      /^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{!!|\{%|[$#]?\{|@)|(?:\?>|%>|%\}|!!\}|\}\}?)$/gi,
      '',
    )
    .trim()
    .replace(/;+$/, '')
    .trimEnd();
  if (body.startsWith('(') && body.endsWith(')')) body = body.slice(1, -1).trim();
  return (
    /^(?:(?:[^?]|\?(?:\?|\.|->))+\?\s*(?:['"`][a-z][a-z0-9-]*['"`]|:[a-z][a-z0-9]*)\s*:\s*)*(?:['"`][a-z][a-z0-9-]*['"`]|:[a-z][a-z0-9]*)$/.test(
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

/** What a template fills in here: <?= $kind ?>, {{ kind }}, {kind}, "$kind", @kind, "%s" or <#if a>. */
function tag(text) {
  const [whole] =
    text.match(
      /^(?:<\?[^]*?\?>|<%[^]*?%>|\{\{[^]*?\}\}|\{%[^]*?%\}|\{!![^]*?!!\}|<\/?(?:#|c:)[^>]*>|%(?:\d+\$)?s)/,
    ) ?? [];
  if (whole) return whole;
  const [head] = text.match(/^(?:[$#@]?!?\{|@\w*\s*\()/) ?? [];
  if (!head) return text.match(/^[$@]!?[a-z_](?:\??->|[^\s"'`<>(){}])*/i)?.[0] ?? '';
  let depth = 1;
  let at = head.length;
  for (; depth && at < text.length; at++) {
    if (/[([{]/.test(text[at])) depth++;
    else if (/[)\]}]/.test(text[at])) depth--;
  }
  return text.slice(0, at);
}

// {% if a %}, {{#if a}}, {:else}, @endif and the like choose what comes next, but print nothing.
const choice =
  /^(?:(?:<\?(?:php)?|<%-?|\{\{[~-]?|\{%-?|\{[#:/]|@|<\/?(?:#|c:))[\s}]*[#/^]?(?:end)?(?:if|unless|isset|else|elsif|elif|elseif|switch|case|when|break|choose|otherwise|end)\b|\{(?:if|else|elseif)\b|<[?%](?:php)?[\s}]+[?%]>)/i;

/**
 * The names in an attribute that a template fills in, and whether there can be others: "{{ kind }}",
 * "{% if a %}card{% else %}tabs{% endif %}" or, in a joined string, "' + kind + '". Nothing for
 * plain text.
 */
function filled(text, start) {
  const string = text.slice(start, start + 100).match(/^(?:(["'`])([\w-]*))?(["'`])\s*[.+,]\s*/);
  if (string && (string[1] !== string[3] || !string[2])) {
    const code = operand(text, start + string[0].length, true);
    const rest = text.slice(start + string[0].length + code.length).slice(0, 20);
    // 'date-' + kind is no name that can be read.
    const part = string[2] || /^[\s.+,]*["'`][\w-]/.test(rest);
    const names = part
      ? [string[2] ?? ''].filter((name) => /^[a-z][\w-]*\w$/.test(name))
      : spelled(code);
    return { names, open: !!part || !resolved(code) };
  }
  const quote = /["'`]/.test(text[start]) ? text[start] : '';
  const value = text.slice(start + quote.length, start + 2000);
  const names = [];
  let open = false;
  let seen = false;
  // The text between the tags, with a mark where one prints something.
  let words = '';
  let at = 0;
  while (at < value.length && value[at] !== quote) {
    const code = /[<{$#@%]/.test(value[at]) && tag(value.slice(at));
    if (code) {
      seen = true;
      const silent = choice.test(code) && !/\b(?:echo|print|do:)/.test(code);
      if (!silent) {
        names.push(...spelled(code));
        open ||= !resolved(code);
      }
      words += silent ? ' ' : '\0';
      at += code.length;
      if (!quote) break;
    } else if (!quote || /["'`<>]/.test(value[at])) {
      open = true;
      break;
    } else words += value[at++];
  }
  if (!seen) return;
  for (const word of words.split(/\s+/)) {
    if (/^[a-z][a-z0-9-]*$/.test(word)) names.push(word);
    else if (word && word !== '\0') open = true;
  }
  return { names, open };
}

// Vue, Alpine and Blade bind :data-fui="kind", v-bind: or x-bind:, and Angular [attr.data-fui].
// Any other prefix, such as attr:data-fui="card" in Solid, still has a plain name.
const bound = (text, at) =>
  /(?:(?:^|[^\w-]|[vx]-bind):|\[attr\.)$/.test(text.slice(Math.max(0, at - 12), at));

/** The body of data: { … } in Ruby, 'data' => [ … ] in PHP and Object.assign(node.dataset, { … }). */
function hashes(text) {
  return Array.from(text.matchAll(/\bdata(?:set)?['"]?\s*(?::|=>|,)\s*(?=[{[])/g), (match) => {
    const start = match.index + match[0].length;
    return [start, operand(text, start)];
  });
}

/** The expression that a property gets here, or nothing when it is a comparison or a type. */
function value(text, start) {
  const rest = text.slice(start, start + 200);
  // A string with a name to fill in, or with something added to it.
  const open = /^["'`][^"'`\n]*(?:[{$%]|["'`]\s*[.+])/;
  const other =
    /^(?:$|[=>]|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|str|true|false)\b)/;
  if (/^["'`]/.test(rest) && !open.test(rest)) return rest.match(/^["'`][a-z][a-z0-9-]*["'`]/)?.[0];
  return other.test(rest) ? undefined : operand(text, start);
}

/** Add the names in this markup, and return the places where one is only known at run time. */
function elements(text, names, file) {
  const unknown = [];
  function expression(index, code) {
    if (code === undefined) return;
    for (const name of spelled(code)) names.add(name);
    if (!resolved(code)) unknown.push(index);
  }
  const attribute = /\bdata-fui(?:(?:\.[\w-]+)*\]?\s*=|\]['"]\s*:)\s*/gi;
  for (const { index, 0: head } of text.matchAll(attribute)) {
    const start = index + head.length;
    const rest = text.slice(start, start + 2000);
    if (bound(text, index)) {
      const [, double, single, plain] = rest.match(/^(?:"([^"]*)"|'([^']*)'|([^\s"'`<>]+))/) ?? [];
      expression(index, double ?? single ?? plain);
      continue;
    }
    // Pug, Slim and Haml have an expression here: div(data-fui=kind) or div data-fui=(a ? "b" : "c").
    if (/\.(?:pug|jade|slim|haml)$/i.test(file)) {
      expression(index, value(text, rest.startsWith('(') ? start + 1 : start));
      continue;
    }
    const plain = rest.match(/^(?:(["'`])([a-z][a-z0-9-]*)\1|([a-z][a-z0-9-]*)(?=[\s/>]|$))/i);
    const found = plain ? { names: [plain[2] ?? plain[3]] } : filled(text, start);
    for (const name of found?.names ?? []) names.add(name);
    // A selector looks a component up: '[data-fui="' + name + '"]'.
    if (found?.open && text[index - 1] !== '[') unknown.push(index);
  }

  const property = /(?:\bdata-fui["'`]?\s*(?:[:,]|=>)?|\bfui\s*:)\s*["'`]([a-z][a-z0-9-]*)["'`]/gi;
  for (const [, name] of text.matchAll(property)) names.add(name);
  const assigned =
    /(?:\bdataset\s*(?:\??\.\s*fui|(?:\?\.\s*)?\[\s*['"`]fui['"`]\s*\])\s*(?:\|\||\?\?|&&)?=|attr(?:ibute)?(?:NS)?\s*(?:\?\.\s*)?\(\s*(?:null\s*,\s*)?\{?\s*['"`]data-fui['"`]\s*,|['"`]data-fui['"`](?:\s*(?::|=>)|\]:|\s*\]\s*(?:\|\||\?\?|&&)?=)|\bdata_fui\s*(?::|=>|=))\s*/gi;
  for (const { index, 0: head } of text.matchAll(assigned))
    expression(index, value(text, index + head.length));
  for (const [index, body] of hashes(text))
    for (const { index: at, 0: head } of body.matchAll(/[{[,\s]['":]?fui['"]?\s*(?::|=>)\s*/g))
      expression(index + at + 1, value(text, index + at + head.length));
  return unknown;
}

/** Scan text only. Templates are never evaluated and package imports are never followed. */
export function scan(source, file = '') {
  // Quotes can be written for another language: \" and \\\" in a string, \u0022 or &quot;.
  const text = active(source, file)
    .replace(/\\+(["'])/g, '$1')
    .replace(/\\u002[27]|&(?:quot|apos|#0*3[49]|#x2[27]);/gi, "'");
  const names = new Set();
  // Where at least one name is only known when the page runs.
  let unknown = [];
  if (/fui|data/i.test(text)) {
    unknown = elements(text, names, file);
    // Some trigger buttons have no data-fui value of their own.
    for (const kind of triggers(text))
      names.add(/copy|tips/.test(kind) ? 'tooltip' : kind === 'viewer' ? 'gallery' : kind);
  }
  if (text.includes('formafui/react')) unknown.push(...imports(text, names));
  // The one script that brings a component of its own, from the package or from a copy.
  if (
    /[{,.]\s*(?:notify|toastBehaviors)\b/.test(text) &&
    /["'`](?:[^"'`\n]*\/)?forma(?:fui)?(?:[@./-][^"'`\n]*)?["'`]/.test(text)
  )
    names.add('toast');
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
    /\bdata[-_](copy[-_]from|copy|tips|toast[-_]target|command[-_]open|dialog[-_]open|dialog[-_]close|viewer)(?=[\s:=/>"'`]|$)/gi;
  for (const [, name] of text.matchAll(attribute)) found.push(name);
  const property =
    /\bdataset\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*['"`])(copyFrom|copy|tips|toastTarget|commandOpen|dialogOpen|dialogClose|viewer)(?:['"`]\s*\])?\s*(?:\|\||\?\?|&&)?=[^=]/g;
  for (const [, name] of text.matchAll(property)) found.push(name);
  for (const [, body] of hashes(text)) {
    const key =
      /[{[,\s]['":]?(copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close)|viewer(?=['"]?\s*(?::|=>)\s*(?:true|["'`])))['"]?\s*(?::|=>)/gi;
    // Any request can send data: { copy: … }, so the short words need a component beside them.
    const component = /[{[,\s]['":]?fui['"]?\s*(?::|=>)/.test(body);
    for (const [, name] of body.matchAll(key))
      if (component || !/^(?:copy|tips)$/i.test(name)) found.push(name);
  }
  return found.map(
    (name) => name.toLowerCase().match(/^(?:copy|tips|toast|command|dialog|viewer)/)[0],
  );
}

const id = String.raw`[\w$\p{L}]+`;
// { Button, Tabs as T }, with comments that can have brackets of their own.
const list = String.raw`\{(?:/\*(?:[^*]|\*(?!/))*\*/|//[^\n]*\n|[^{}/]|/(?![/*]))*\}`;
const react = `["'\x60]formafui/react(?:/[^"'\x60]*)?["'\x60]`;
const statement = new RegExp(
  String.raw`\b(?:import|export)\s*(?:${id}\s*,\s*)?(?:(${list})|\*\s*(?:as\s+(${id})\s*)?)\s*from\s*${react}`,
  'gu',
);
const call = new RegExp(
  String.raw`\b(import|require)\s*\(\s*(?:/\*[^]*?\*/\s*)*${react}\s*,?\s*\)`,
  'gu',
);
// const { Tabs } = await import(…), UI = interop(require(…)) and const UI: Type = (await import(…))
const target = new RegExp(
  String.raw`(?:\b(?:const|let|var)\s+(${list}|${id})\s*:[^=;\n]*|(${list}|${id})\s*)=\s*(?:await\b|\(|${id}\s*\(|/\*[^*]*\*/|\s)*$`,
  'u',
);
const then = new RegExp(
  String.raw`^[\s)]*\.\s*then\s*\(\s*(?:async\s+)?(?:function\s*)?\(?\s*(${list}|${id})\s*(?::[^)=]*)?\)?\s*(?:=>)?\s*`,
  'u',
);

/** Add what is imported from Forma, and return the places that do not say which components. */
function imports(text, names) {
  const unknown = [];
  /** Inspect the original export, never a local alias. With ...rest there can be others. */
  function bindings(items) {
    const plain = items.slice(1, -1).replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '');
    const originals = plain.split(',').map((item) => item.trim().split(/[\s:=]/)[0]);
    for (const name of originals) include(names, name);
    return !originals.some((name) => name.startsWith('...'));
  }
  /**
   * The components read from one variable: UI.Button, UI['Button'] or { Button } = UI. There can
   * be others when it goes somewhere else as a whole, such as { ...UI }, show(UI) or UI[name].
   */
  function members(variable, text) {
    const name = String.raw`(?<![\w$\p{L}])${variable.replaceAll('$', String.raw`\$`)}(?![\w$\p{L}])`;
    let read = false;
    let whole = false;
    const rest = text.replace(new RegExp(String.raw`(${list})\s*=\s*${name}`, 'gu'), (_, items) => {
      read = true;
      whole ||= !bindings(items);
      return '';
    });
    const access = new RegExp(
      String.raw`${name}\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*["'\x60])(${id})`,
      'gu',
    );
    for (const [, member] of rest.matchAll(access)) {
      include(names, member);
      read = true;
    }
    const passed = new RegExp(
      String.raw`(?:\.\.\.|[=(,:?[{>]|\breturn)\s*${name}\s*(?:[,;)}\]\n]|$)|${name}\s*(?:\?\.\s*)?\[\s*[^\s"'\x60]`,
      'u',
    );
    return read && !whole && !passed.test(rest);
  }
  const known = (found, text) => (found.startsWith('{') ? bindings(found) : members(found, text));

  for (const { index, 1: items, 2: variable } of text.matchAll(statement))
    if (!(items ?? variable) || !known(items ?? variable, text)) unknown.push(index);

  for (const { index, 0: head, 1: kind } of text.matchAll(call)) {
    const before = text.slice(Math.max(0, index - 1000), index);
    const start = index + head.length;
    const rest = text.slice(start, start + 1000);
    // typeof import('formafui/react') and import('formafui/react').ButtonProps are types.
    if (/\btypeof\s*$/.test(before) || (kind === 'import' && /^\s*\.\s*[A-Z]/.test(rest))) continue;
    // lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })))
    const callback = rest.match(then);
    // (await import('formafui/react')).DatePicker
    const member = rest.match(/^[\s)]*(?:\??\.\s*|\[\s*["'`])([A-Z]\w*)/);
    const variable = before.match(target);
    if (callback) {
      const code = operand(text, start + callback[0].length);
      if (!known(callback[1], code)) unknown.push(index);
    } else if (member) include(names, member[1]);
    else if (!variable || !known(variable[1] ?? variable[2], text)) unknown.push(index);
  }
  return unknown;
}
