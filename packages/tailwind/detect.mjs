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
  'card-pile': ['icon'],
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
  gallery: ['dialog', 'button', 'checkbox', 'dropdown', 'icon', 'skeleton', 'slider'],
  'hold-button': ['icon'],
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
  signature: ['button'],
  'tags-input': ['input', 'avatar', 'flag', 'icon'],
  popover: ['button'],
  profile: ['avatar'],
  progress: ['progress-group'],
  'radio-group': ['radio'],
  resizable: ['button', 'icon'],
  'select-menu': ['select', 'input', 'avatar', 'flag', 'icon'],
  'settings-group': ['settings-row'],
  sidebar: ['badge', 'button', 'icon', 'tooltip'],
  stat: ['icon', 'progress'],
  'stat-group': ['stat'],
  'swipe-list': ['item', 'button', 'icon'],
  table: ['button', 'icon'],
  'table-frame': ['table', 'checkbox'],
  'table-scroll': ['table'],
  tabs: ['icon'],
  'time-picker': ['input', 'icon'],
  toast: ['toast-region', 'icon', 'progress'],
  'toast-region': ['toast'],
  'week-planner': ['button', 'icon', 'dropdown', 'select-menu', 'toast', 'tooltip'],
  wheel: ['select'],
  'work-steps': ['text'],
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
  SourceMark: 'hover-card',
  SwipeAction: 'swipe-list',
  SwipeListItem: 'swipe-list',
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

const columnControls = ['switch', 'item', 'item-list', 'cluster', 'button', 'popover', 'icon'];

function include(found, name) {
  if (!/^[A-Z]/.test(name) || name === 'Words' || name === 'Description') return;
  if (name === 'ToastTrigger') {
    found.add('toast');
    found.add('button');
  } else if (name === 'MoreFilters') {
    found.add('filter-bar');
    found.add('popover');
  } else if (name === 'ColumnManager') {
    for (const component of columnControls) found.add(component);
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

/*
  A file can have thousands of brackets, quotes or comments that never close. These two let the
  scanner read such a file once, and not again for each of them.
*/
/** Finds the next place of a text or pattern from here on, or the end of the source. */
function finder(source, mark) {
  let from = 0;
  let found = -1;
  return (place) => {
    // The last answer still holds between the last question and the place that was found.
    if (place < from || place > found) {
      from = place;
      found = source.slice(place).search(mark);
      found = found < 0 ? source.length : place + found;
    }
    return found;
  };
}

/** Goes from place to place until `next` gives an end. Ways that meet are only walked once. */
function follower(next) {
  const ends = new Map();
  return (place) => {
    const passed = [];
    let end;
    while (end === undefined) {
      end = ends.get(place);
      if (end !== undefined) break;
      passed.push(place);
      ({ place, end } = next(place));
    }
    for (const place of passed) ends.set(place, end);
    return end;
  };
}

/** What a pattern with the flag y finds at this place. */
function here(pattern, text, place) {
  pattern.lastIndex = place;
  return pattern.exec(text);
}

/** The next place that is no space. */
function past(text, place) {
  while (/\s/.test(text[place])) place++;
  return place;
}

const closing = {
  script: /<\/script\s*>/gi,
  style: /<\/style\s*>/gi,
  textarea: /<\/textarea\s*>/gi,
};

// Match the native scanner's treatment of HTML comments. Keep strings in JS,
// embedded scripts, template expressions and attributes, plus source line numbers.
function active(source, file) {
  if (!source.includes('<!--') || (file && !markup.test(file))) return source;
  // After the source: this one never ends.
  const never = source.length + 1;
  const ends = { '<!--': '-->', '{{--': '--}}', '{{!--': '--}}', '{#': '#}', '<%': '%>' };
  for (const [open, close] of Object.entries(ends)) {
    const find = finder(source, close);
    ends[open] = (place) => (find(place) < source.length ? find(place) + close.length : never);
  }
  const bracket = finder(source, />/);
  const mark = finder(source, /[>"']/);
  /** The end of <script …> from the first bracket or quote in it. */
  const opened = follower((place) => {
    if (place >= source.length) return { end: never };
    if (source[place] === '>') return { end: place + 1 };
    const close = source.indexOf(source[place], place + 1);
    const next = close < 0 ? -1 : source.slice(close).search(/(?<!^)[>"']/);
    return next < 0 ? { end: never } : { place: close + next };
  });
  /** The end of any other tag. It has no < outside of quotes. */
  function tag(place) {
    const next = /[<>"']/g;
    next.lastIndex = place;
    for (let found; (found = next.exec(source)?.[0]) && found !== '<';) {
      if (found === '>') return next.lastIndex;
      const close = source.indexOf(found, next.lastIndex);
      if (close < 0) break;
      next.lastIndex = close + 1;
    }
    return never;
  }
  function endOf(token, start) {
    if (ends[token]) return ends[token](start);
    if (token === '<?') {
      const end = source.indexOf('?>', start);
      return end < 0 ? source.length : end + 2;
    }
    const name = here(/(?:script|style|textarea)\b/iy, source, start - 1)?.[0].toLowerCase();
    if (name) {
      const after = start - 1 + name.length;
      const body = name === 'script' ? opened(mark(after)) : bracket(after) + 1;
      if (body < never)
        return here(closing[name], source, body)?.index === undefined
          ? source.length
          : closing[name].lastIndex;
    }
    return tag(start);
  }

  const token = /<!--|\{\{!?--|\{#|<[?%]|<[a-z]/gi;
  // What stands before the page in Astro and Markdown.
  token.lastIndex = source.match(/^\s*---\r?\n[^]*?\n---/)?.[0].length ?? 0;
  let result = '';
  let from = 0;
  for (let found; (found = token.exec(source));) {
    const { index } = found;
    const end = endOf(found[0], token.lastIndex);
    token.lastIndex = end < never ? end : index + 1;
    if (end < never && found[0] === '<!--' && source[index + 4] !== '#') {
      result += source.slice(from, index) + ' ' + source.slice(index, end).replace(/[^\n]/g, '');
      from = end;
    }
  }
  return result + source.slice(from);
}

// Nothing that names a component is longer than this.
const longest = 2000;

/** Reads the names in expressions one after the other. One that never ends is cut, and most of it
 * is in the next one too, so it is only read from where the last one stopped. */
function speller() {
  let from = 0;
  let to = 0;
  return (code, start) => {
    if (code.length < longest - 100) return spelled(code);
    if (start < from || start > to) from = to = start;
    const known = Math.max(0, to - start - 100);
    to = Math.max(to, start + code.length);
    return spelled(code, known);
  };
}

const compared = new Set(['==', '!=', '<>']);
// A comment or a type assertion can stand between a string and its operator.
function following(text) {
  return text.trimStart().replace(/^(?:(?:\/\*[^]*?\*\/|\/\/[^\n]*|as\s+const\b)\s*)+/, '');
}
function comparison(text) {
  return compared.has(text.slice(0, 2)) || /^(?:in|instanceof)\b/.test(text);
}
/** The names that an expression spells out from here on, as 'card' or as :card in Ruby. */
function spelled(code, from = 0) {
  const names = [];
  const literal = /(["'`])([a-z][a-z0-9-]*)\1|(?<![^\s([{,?]):([a-z][a-z0-9]*)\b/g;
  literal.lastIndex = from;
  for (const { index, 0: text, 2: quoted, 3: symbol } of code.matchAll(literal)) {
    // Neither a lookup key nor an operand in a condition names the rendered
    // component. Counting one would also suppress the dynamic name warning.
    const before = code.slice(0, index).trimEnd();
    const after = following(code.slice(index + text.length));
    const list = before.endsWith('[') && before.slice(0, -1).trimEnd().slice(-2);
    if (list && /[\p{L}\p{N}_)\]]$/u.test(list)) continue;
    if (compared.has(before.slice(-2)) || comparison(after)) continue;
    names.push(quoted ?? symbol);
  }
  return names;
}

const quoted = String.raw`['"\x60][a-z][a-z0-9-]*['"\x60]`;
const literal = `(?:${quoted}|:[a-z][a-z0-9]*)`;
const last = new RegExp(literal + '$', 'y');
const outcome = new RegExp(String.raw`\?\s*${literal}\s*:\s*`, 'y');
const choices = new RegExp(
  String.raw`^\[\s*${quoted}(?:\s*,\s*${quoted})*\s*(?:,\s*)?\]\s*\[[^\]]+\]$`,
);

// A literal fallback is worth keeping, but the other outcome may be dynamic.
function resolved(code) {
  let body = code
    .replace(
      /^(?:<\?(?:=|php\s+echo\b)?|<%=?|\{\{|\{!!|\{%|[$#]?\{|@)|(?:\?>|%>|%\}|!!\}|\}\}?)$/gi,
      '',
    )
    .trim();
  let end = body.length;
  while (body[end - 1] === ';') end--;
  body = body.slice(0, end).trimEnd();
  if (body.startsWith('(') && body.endsWith(')')) body = body.slice(1, -1).trim();
  if (choices.test(body)) return true;
  // a ? 'card' : b ? 'tabs' : 'tree'. In a condition ??, ?. and ?-> are no question.
  let start = 0;
  while (!here(last, body, start)) {
    let place = body.indexOf('?', start);
    for (let sign; (sign = here(/\?(?:\?|\.|->)/y, body, place));)
      place = body.indexOf('?', place + sign[0].length);
    if (place <= start || !here(outcome, body, place)) return false;
    start = outcome.lastIndex;
  }
  return true;
}

// What a character can mean in an expression, by its number.
const [quote, open, close, other] = [1, 2, 3, 4];
const meaning = new Uint8Array(0x10000);
for (const [marks, kind] of Object.entries({
  '"\'`': quote,
  '([{': open,
  ')]}': close,
  ';,?%.+\n': other,
}))
  for (const mark of marks) meaning[mark.charCodeAt()] = kind;

/** The expression that starts here: up to the end of its argument, statement or joined string. */
function operand(text, start, joined = false) {
  const code = text.slice(start, start + longest);
  const whole = start + longest >= text.length;
  let depth = 0;
  let line = -1;
  let at = 0;
  scan: for (; at < code.length; at++) {
    const kind = meaning[code.charCodeAt(at)];
    if (!kind || (kind === other && depth)) continue;
    const mark = code[at];
    switch (kind) {
      case open:
        depth++;
        break;
      case close:
        if (!depth--) break scan;
        break;
      case quote: {
        // Only a template literal goes on over several lines.
        if (line < at) line = (code.indexOf('\n', at) + 1 || Infinity) - 1;
        const broken = mark === '`' ? Infinity : line;
        const end = code.indexOf(mark, at + 1);
        if (broken < end || (end < 0 && (whole || broken < Infinity))) break scan;
        if (end < 0) return code;
        at = end;
        break;
      }
      default:
        if (mark === ';' || mark === ',') break scan;
        if (mark === '?' || mark === '%') {
          if (code[at + 1] === '>') break scan;
        } else if (mark === '\n') {
          // Without a semicolon the line ends it, unless the condition goes on.
          const next = past(code, at);
          const before = code.slice(0, at).trimEnd().slice(-1);
          if (
            !/[=?:&|+]/.test(before) &&
            !/[?:.&|+]/.test(code[next]) &&
            !comparison(following(code.slice(next)))
          )
            break scan;
          at = next - 1;
        } else if (joined && /["'`]/.test(code[past(code, at + 1)])) break scan;
    }
  }
  return code.slice(0, at);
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
    const kind = meaning[text.charCodeAt(at)];
    if (kind === open) depth++;
    else if (kind === close) depth--;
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
function filled(text, start, spelled) {
  const string = text.slice(start, start + 100).match(/^(?:(["'`])([\w-]*))?(["'`])\s*[.+,]\s*/);
  if (string && (string[1] !== string[3] || !string[2])) {
    const code = operand(text, start + string[0].length, true);
    const rest = text.slice(start + string[0].length + code.length).slice(0, 20);
    // 'date-' + kind is no name that can be read.
    const part = string[2] || /^[\s.+,]*["'`][\w-]/.test(rest);
    const names = part
      ? [string[2] ?? ''].filter((name) => /^[a-z][\w-]*\w$/.test(name))
      : spelled(code, start + string[0].length);
    return { names, open: !!part || !resolved(code) };
  }
  const mark = /["'`]/.test(text[start]) ? text[start] : '';
  const value = text.slice(start + mark.length, start + longest);
  const names = [];
  let open = false;
  let seen = false;
  // The text between the tags, with a mark where one prints something.
  let words = '';
  let at = 0;
  while (at < value.length && value[at] !== mark) {
    const code = /[<{$#@%]/.test(value[at]) && tag(value.slice(at));
    if (code) {
      seen = true;
      const silent = choice.test(code) && !/\b(?:echo|print|do:)/.test(code);
      if (!silent) {
        names.push(...spelled(code, start + mark.length + at));
        open ||= !resolved(code);
      }
      words += silent ? ' ' : '\0';
      at += code.length;
      if (!mark) break;
    } else if (!mark || /["'`<>]/.test(value[at])) {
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

/**
 * What data: { … } in Ruby, 'data' => [ … ] in PHP and Object.assign(node.dataset, { … }) hold: the
 * places of a fui, each with that of its value, and the names of what needs a script.
 */
function hashes(text) {
  const found = { places: [], triggers: new Set() };
  let keys;
  let first = 0;
  let read = 0;
  for (const match of text.matchAll(/\bdata(?:set)?['"]?\s*(?::|=>|,)\s*(?=[{[])/g)) {
    const key =
      /[{[,\s]['":]?(fui|copy[-_]?from|copy|tips|toast[-_]?target|command[-_]?open|dialog[-_]?(?:open|close)|viewer(?=['"]?\s*(?::|=>)\s*(?:true|["'`])))['"]?\s*(?::|=>)/gi;
    keys ??= Array.from(text.matchAll(key), ({ 0: all, 1: name, index }) => ({
      name,
      index,
      end: index + all.length,
    }));
    const start = match.index + match[0].length;
    while (first < keys.length && keys[first].index < start) first++;
    if (first === keys.length) break;
    const end = start + operand(text, start).length;
    let component = false;
    const short = [];
    for (let at = first; at < keys.length && keys[at].end <= end; at++) {
      const { name, index, end: value } = keys[at];
      if (name === 'fui') {
        component = true;
        // One hash can stand in another. Read what is in both once.
        if (at >= read) found.places.push([index + 1, past(text, value)]);
      } else if (/^(?:copy|tips)$/i.test(name)) short.push(name);
      else if (name.toLowerCase() !== 'fui') found.triggers.add(name);
      read = Math.max(read, at + 1);
    }
    // Any request can send data: { copy: … }, so the short words need a component beside them.
    if (component) for (const name of short) found.triggers.add(name);
  }
  return found;
}

/** The expression that a property gets here, or nothing when it is a comparison or a type. */
function value(text, start) {
  const rest = text.slice(start, start + 200);
  const other =
    /^(?:$|[=>]|(?:string|number|boolean|any|unknown|never|undefined|null|nil|None|str|true|false)\b)/;
  if (other.test(rest)) return;
  // In Pug and Slim a word can follow a complete string. An operator continues it.
  const plain = rest.match(/^["'`][^"'`\n{$%]*["'`]/)?.[0];
  if (plain) {
    const next = following(text.slice(start + plain.length));
    // The string belongs to the condition. Start at its operator so punctuation
    // in the intervening comment cannot end the expression.
    if (comparison(next)) return operand(text, text.length - next.length);
    if (/^(?:$|[;,\]})]|\w|<\/script\b)/i.test(next)) return here(last, plain, 0)?.[0];
  }
  return operand(text, start);
}

/** Add the names in this markup, and return the places where one is only known at run time. */
function elements(text, names, file, hashed) {
  const unknown = [];
  const spelled = speller();
  function expression(index, code, start) {
    if (code === undefined) return;
    for (const name of spelled(code, start)) names.add(name);
    if (!resolved(code)) unknown.push(index);
  }
  // The modifiers are taken in any case, so that each of them is read once.
  const attribute = /\bdata-fui(?:(\]['"]\s*:)|(?:\.[\w-]+)*(\]?\s*=)?)/gi;
  for (const { index, 0: head, 1: key, 2: equals } of text.matchAll(attribute)) {
    if (!key && !equals) continue;
    const start = past(text, index + head.length);
    const rest = text.slice(start, start + longest);
    if (bound(text, index)) {
      const [, double, single, plain] = rest.match(/^(?:"([^"]*)"|'([^']*)'|([^\s"'`<>]+))/) ?? [];
      expression(index, double ?? single ?? plain, start);
      continue;
    }
    // Pug, Slim and Haml have an expression here: div(data-fui=kind) or div data-fui=(a ? "b" : "c").
    if (/\.(?:pug|jade|slim|haml)$/i.test(file)) {
      const place = rest.startsWith('(') ? start + 1 : start;
      expression(index, value(text, place), place);
      continue;
    }
    const plain = rest.match(/^(?:(["'`])([a-z][a-z0-9-]*)\1|([a-z][a-z0-9-]*)(?=[\s/>]|$))/i);
    const found = plain ? { names: [plain[2] ?? plain[3]] } : filled(text, start, spelled);
    for (const name of found?.names ?? []) names.add(name);
    // A selector looks a component up: '[data-fui="' + name + '"]'.
    if (found?.open && text[index - 1] !== '[') unknown.push(index);
  }

  const property =
    /(?:\bdata-fui["'`]?\s*(?:(?:[:,]|=>)\s*)?|\bfui\s*:\s*)["'`]([a-z][a-z0-9-]*)["'`]/gi;
  for (const { index, 0: all, 1: name } of text.matchAll(property)) {
    const next = past(text, index + all.length);
    if (!comparison(following(text.slice(next)))) names.add(name);
  }
  const assigned =
    /(?:\bdataset\s*(?:\??\.\s*fui|(?:\?\.\s*)?\[\s*['"`]fui['"`]\s*\])\s*(?:\|\||\?\?|&&)?=|attr(?:ibute)?(?:NS)?\s*(?:\?\.\s*)?\(\s*(?:null\s*,\s*)?(?:\{\s*)?['"`]data-fui['"`]\s*,|['"`]data-fui['"`](?:\s*(?::|=>)|\]:|\s*\]\s*(?:\|\||\?\?|&&)?=)|\bdata_fui\s*(?::|=>|=))\s*/gi;
  for (const { index, 0: head } of text.matchAll(assigned))
    expression(index, value(text, index + head.length), index + head.length);
  for (const [index, start] of hashed.places) expression(index, value(text, start), start);
  return unknown;
}

/** Scan text only. Templates are never evaluated and package imports are never followed. */
export function scan(source, file = '', modules) {
  // Quotes can be written for another language: \" and \\\" in a string, \u0022 or &quot;.
  const text = active(source, file)
    .replace(/(?<!\\)\\+(["'])/g, '$1')
    .replace(/\\u002[27]|&(?:quot|apos|#0*3[49]|#x2[27]);/gi, "'");
  const names = new Set();
  // Where at least one name is only known when the page runs.
  let unknown = [];
  if (/fui|data/i.test(text)) {
    const hashed = hashes(text);
    unknown = elements(text, names, file, hashed);
    // Some trigger buttons have no data-fui value of their own.
    for (const kind of triggers(text, hashed))
      names.add(/copy|tips/.test(kind) ? 'tooltip' : kind === 'viewer' ? 'gallery' : kind);
  }
  const dynamic = [];
  if (text.includes('formafui/react')) unknown = unknown.concat(imports(text, names, dynamic));
  // These scripts create their own markup, even when imported apart from a component.
  const toast = /[{,.]\s*(?:notify|toastBehaviors)\b/.test(text);
  const hints = /[{,.]\s*(?:copyText|copyBehaviors|tipsBehaviors)\b/.test(text);
  if (
    (toast || hints) &&
    text
      .matchAll(/["'`]([^"'`\n]*)(?=["'`])/g)
      .some(([, path]) => /(?:^|\/)forma(?:fui)?(?:[@./-]|$)/.test(path))
  ) {
    if (toast) names.add('toast');
    if (hints) names.add('tooltip');
  }
  if (
    /[{,.]\s*notifyUndo\b/.test(text) &&
    /["'`](?:[^"'`\n]*\/)?(?:formafui\/undo|(?:forma|packages\/core)\/src\/undo\.js)["'`]/.test(
      text,
    )
  )
    names.add('toast');
  if (
    /[{,.]\s*(?:createColumns|columnPanel)\b/.test(text) &&
    /["'`](?:[^"'`\n]*\/)?(?:formafui\/columns|(?:forma|packages\/core)\/src\/columns\.js)["'`]/.test(
      text,
    )
  )
    for (const component of columnControls) names.add(component);
  if (/\b(?:copy(?:From)?|tips)\b/.test(text) || (modules && text.includes('export')))
    reactProps(text, names, file, modules, dynamic);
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
function triggers(text, hashed) {
  const found = [...hashed.triggers];
  const attribute =
    /\bdata[-_](copy[-_]from|copy|tips|toast[-_]target|command[-_]open|dialog[-_]open|dialog[-_]close|viewer)(?=[\s:=/>"'`]|$)/gi;
  for (const [, name] of text.matchAll(attribute)) found.push(name);
  const property =
    /\bdataset\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*['"`])(copyFrom|copy|tips|toastTarget|commandOpen|dialogOpen|dialogClose|viewer)(?:['"`]\s*\])?\s*(?:\|\||\?\?|&&)?=[^=]/g;
  for (const [, name] of text.matchAll(property)) found.push(name);
  return found.map(
    (name) => name.toLowerCase().match(/^(?:copy|tips|toast|command|dialog|viewer)/)[0],
  );
}

const id = String.raw`[\w$\p{L}]+`;
// { Button, Tabs as T }, with comments that can have brackets of their own.
const list = String.raw`\{(?:/\*(?:[^*]|\*(?!/))*\*/|//[^\n]*\n|[^{}/]|/(?![/*]))*\}`;
const react = `["'\x60]formafui/react(?:/[^"'\x60]*)?["'\x60]`;
const importing = new RegExp(
  String.raw`\b(?:import|export)(?:\s+(${id})\s*,)?\s*(?:\{|\*(?:\s*as\s+(${id}))?(?=\s*from))`,
  'gu',
);
const origin = new RegExp(String.raw`\s*from\s*${react}`, 'y');
const called = new RegExp(String.raw`${react}\s*(?:,\s*)?\)`, 'y');
// const { Tabs } = await import(…), UI = interop(require(…)) and const UI: Type = (await import(…)),
// read from right to left.
const target = new RegExp(
  String.raw`$(?<=(?:\b(?:const|let|var)\s+(${list}|${id})\s*:[^=;\n]*|(${list}|${id})\s*)=(?:\s|await\b|(?:(?!await\b)${id}\s*)?\(|/\*[^*]*\*/)*)`,
  'u',
);
const then = new RegExp(
  String.raw`^[\s)]*\.\s*then\s*\(\s*(?:async\s+)?(?:function\s*)?(?:\(\s*)?(${list}|${id})\s*(?::[^)=]*)?\)?\s*(?:=>)?\s*`,
  'u',
);
const given = new RegExp(String.raw`\s*=\s*(${id})`, 'uy');
const access = new RegExp(String.raw`\s*(?:\??\.\s*|(?:\?\.\s*)?\[\s*["'\x60])(${id})`, 'uy');

// Keep only the named links between scanned files, never a template or a package to load.
// A prop belongs to its opening tag. An unrelated component may also accept "copy".
function reactProps(text, names, file, modules, dynamic) {
  const locals = new Map();
  const exports = new Map();
  const stars = [];
  const uses = [];
  function bind(target, source, binding, member = '*') {
    if (!binding.startsWith('{')) {
      target.set(binding, [source, member]);
      return;
    }
    const items = binding.slice(1, -1).replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '');
    for (const item of items.split(',')) {
      const [original, alias = original] = item
        .split('=', 1)[0]
        .trim()
        .split(/\s+as\s+|\s*:\s*/);
      if (original && !/^type\s/.test(original)) target.set(alias, [source, original]);
    }
  }
  for (const [binding, member] of dynamic) bind(locals, 'formafui/react', binding, member);
  const endOf = lists(text);
  const from = /\s*from\s*["'`]([^"'`\n]+)["'`]/y;
  for (const [, local, source] of text.matchAll(
    /\bimport\s+([\w$\p{L}]+)\s+from\s*["'`]([^"'`\n]+)["'`]/gu,
  ))
    locals.set(local, [source, 'default']);
  for (const match of text.matchAll(importing)) {
    const start = match.index + match[0].length;
    const named = match[0].endsWith('{');
    const end = named ? endOf(start) : start;
    if (!end) continue;
    const source = here(from, text, end)?.[1];
    const target = match[0].startsWith('export') ? exports : locals;
    if (match[1] && source && target === locals) locals.set(match[1], [source, 'default']);
    const binding = named ? text.slice(start - 1, end) : match[2];
    if (binding && (source || target === exports)) bind(target, source, binding);
    if (!binding && target === exports && source?.startsWith('.')) stars.push(source);
  }

  // Follow simple aliases, destructuring and React.memo in declaration order.
  const alias =
    /(?:\b(?:const|let|var)\s+|,\s*)(\{[^{}]*\}|[\w$\p{L}]+)\s*(?::[^;=,\n]*)?=\s*(?:(?:React\.)?memo\s*\(\s*)?([\w$\p{L}]+)(?:\s*\??\.\s*([\w$\p{L}]+)|\s*\[\s*["'`]([\w$\p{L}]+)["'`]\s*\])?/gu;
  for (const match of text.matchAll(alias)) {
    const [, binding, parent, dot, key] = match;
    const link = locals.get(parent);
    if (
      !link ||
      !here(/[^\S\n]*(?:$|[;,\n})]|as\b|satisfies\b|\/[*/])/y, text, match.index + match[0].length)
    )
      continue;
    const [source, original] = link;
    if (original === '*' || (!dot && !key && !binding.startsWith('{')))
      bind(locals, source, binding, dot ?? key ?? original);
  }
  for (const [alias, [source, original]] of exports) {
    if (!source) {
      if (locals.has(original)) exports.set(alias, locals.get(original));
      else exports.delete(alias);
    }
  }
  if (exports.size || stars.length) modules?.set(file, { exports, uses, stars });
  if (!locals.size || !/\b(?:copy(?:From)?|tips)\b/.test(text)) return;
  // A factory or spread can provide tips without a literal JSX attribute.
  if (
    names.has('cluster') &&
    /\btips\s*:|[,{]\s*tips\s*[,}]/.test(text) &&
    /\bcreateElement\s*\(|\{\s*\.\.\./.test(text)
  )
    names.add('tooltip');
  const wrapped = new Set();
  for (const [, name] of text.matchAll(
    /\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:\{|(?:React\.)?(?:lazy|dynamic)\s*\()/g,
  ))
    wrapped.add(name);
  const tags = [];
  let tag;
  const token = /"[^"\n]*"|\w'|'[^'\n]*'|<([\w$.\p{L}]+)|[{}<>]|\s(tips\b|copy(?:From)?\s*=)/gu;
  for (const [part, opening, prop] of text.matchAll(token)) {
    if (part === '{') {
      tags.push(tag);
      tag = undefined;
    } else if (part === '}') tag = tags.pop();
    else if (part === '>' || part.startsWith('<')) tag = opening;
    else if (tag && prop) {
      const [local, member] = tag.split('.');
      const [source, original] = locals.get(local) ?? [];
      const name = original === '*' ? member : original;
      const owner = prop === 'tips' ? 'Cluster' : 'Button';
      // Be conservative for same-file wrappers whose implementation is dynamic.
      if (
        !source &&
        wrapped.has(local) &&
        (!member || locals.get(member)?.[1] === owner) &&
        names.has(owner.toLowerCase())
      )
        names.add('tooltip');
      if (!name || !source) continue;
      if (/^formafui\/react(?:\/|$)/.test(source)) {
        if (owner === name) names.add('tooltip');
      } else if (source.startsWith('.')) uses.push([source, name, owner]);
    }
  }
  if (uses.length) modules?.set(file, { exports, uses, stars });
}

/** The end of a list of names that is open at a place in this text, or 0. */
function lists(text) {
  const comment = finder(text, /\*\//);
  const line = finder(text, /\n/);
  return follower((place) => {
    const next = text.slice(place).search(/[{}/]/);
    if (next < 0 || text[place + next] === '{') return { end: 0 };
    const after = place + next + 1;
    if (text[after - 1] === '}') return { end: after };
    const close = { '*': comment, '/': line }[text[after]]?.(after + 1);
    if (close === text.length) return { end: 0 };
    return { place: close === undefined ? after : close + (text[after] === '*' ? 2 : 1) };
  });
}

/** Add what is imported from Forma, and return the places that do not say which components. */
function imports(text, names, dynamic) {
  /** Inspect the original export, never a local alias. With ...rest there can be others. */
  function bindings(items) {
    const plain = items.slice(1, -1).replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '');
    const originals = plain.split(',').map((item) => item.trim().split(/[\s:=]/)[0]);
    for (const name of originals) include(names, name);
    return !originals.some((name) => name.startsWith('...'));
  }
  /**
   * The components read from these variables: UI.Button, UI['Button'] or { Button } = UI. There can
   * be others when one goes somewhere else as a whole, such as { ...UI }, show(UI) or UI[name].
   * Returns whether all of them are known.
   */
  function members(variables, text, endOf = lists(text)) {
    const read = new Set();
    const whole = new Set();
    const done = new Set();
    const open = /\{/g;
    while (variables.size && open.exec(text)) {
      const end = endOf(open.lastIndex);
      const [, name] = (end && here(given, text, end)) || [];
      if (!name) continue;
      if (variables.has(name)) {
        read.add(name);
        done.add(given.lastIndex - name.length);
        if (!bindings(text.slice(open.lastIndex - 1, end))) whole.add(name);
      }
      open.lastIndex = given.lastIndex;
    }
    for (const { 0: name, index } of variables.size ? text.matchAll(new RegExp(id, 'gu')) : []) {
      if (!variables.has(name) || done.has(index)) continue;
      const end = index + name.length;
      const member = here(access, text, end);
      if (member) {
        include(names, member[1]);
        read.add(name);
      }
      const before = text.slice(0, index).trimEnd().slice(-7);
      if (
        (/(?:\.\.\.|[=(,:?[{>]|\breturn)$/.test(before) &&
          here(/\s*(?:[,;)}\]\n]|$)/y, text, end)) ||
        here(/\s*(?:\?\.\s*)?\[\s*[^\s"'`]/y, text, end)
      )
        whole.add(name);
    }
    return (name) => read.has(name) && !whole.has(name);
  }

  // Each place, with the list of names or the variable that it gives.
  const found = [];
  const unknown = [];
  const endOf = lists(text);
  importing.lastIndex = 0;
  for (let match; (match = importing.exec(text));) {
    const start = importing.lastIndex;
    const list = match[0].endsWith('{');
    const end = list ? endOf(start) : start;
    if (!end || !here(origin, text, end)) continue;
    importing.lastIndex = origin.lastIndex;
    found.push([match.index, list ? text.slice(start - 1, end) : match[2]]);
  }

  const comment = finder(text, /\*\//);
  const argument = follower((place) => {
    const end = text.startsWith('/*', place) ? comment(place + 2) : text.length;
    if (end === text.length) return { end: place };
    return { place: past(text, end + 2) };
  });
  const call = /\b(import|require)\s*\(\s*/g;
  for (let match; (match = call.exec(text));) {
    if (!here(called, text, argument(call.lastIndex))) continue;
    const { index, 1: kind } = match;
    const start = called.lastIndex;
    call.lastIndex = start;
    const before = text.slice(Math.max(0, index - 1000), index);
    const rest = text.slice(start, start + 1000);
    // typeof import('formafui/react') and import('formafui/react').ButtonProps are types.
    if (/\btypeof$/.test(before.trimEnd().slice(-7))) continue;
    if (kind === 'import' && /^\s*\.\s*[A-Z]/.test(rest)) continue;
    // lazy(() => import('formafui/react').then((m) => ({ default: m.DatePicker })))
    const callback = rest.match(then);
    // (await import('formafui/react')).DatePicker
    const member = rest.match(/^[\s)]*(?:\??\.\s*|\[\s*["'`])([A-Z]\w*)/);
    const variable = callback ? undefined : before.match(target);
    const binding = callback?.[1] ?? variable?.[1] ?? variable?.[2];
    if (binding) dynamic.push([binding, member?.[1]]);
    if (callback?.[1].startsWith('{')) found.push([index, callback[1]]);
    else if (callback) {
      const code = operand(text, start + callback[0].length);
      if (!members(new Set([callback[1]]), code)(callback[1])) unknown.push(index);
    } else if (member) include(names, member[1]);
    else found.push([index, binding]);
  }

  const variables = found.map(([, name]) => name).filter((name) => name && !name.startsWith('{'));
  const known = members(new Set(variables), text, endOf);
  for (const [index, name] of found)
    if (!name || !(name.startsWith('{') ? bindings(name) : known(name))) unknown.push(index);
  return unknown;
}
