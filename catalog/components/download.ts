// The compiler has already parsed selectors and split JS into modules. This
// joins the selected pieces in the same order as the native command.
type Group = [string | null, ...(string | [string, Group | string])[][]];
type Rules = (string | [string | Group, string | Rules])[];
type Names = Record<string, string[]>;
type Modules = {
  start: string;
  entries: Record<string, string>;
  chunks: Record<string, { deps: string[]; code: string }>;
};
export interface DownloadData {
  components: string[];
  dependencies: Names;
  groups: Names;
  rules: Rules;
  scripts: Modules;
  bootstrap: string;
  files: Record<string, string>;
}

function styles(data: DownloadData, selected: string[]) {
  const keys = new Set(selected);
  if (keys.has('copy')) keys.add('button');
  if (keys.has('copy') || keys.has('tips')) keys.add('tooltip');
  for (const name of keys) for (const child of data.dependencies[name] ?? []) keys.add(child);
  for (const [name, owners] of Object.entries(data.groups))
    if (owners.some((id) => keys.has(id))) keys.add(name);
  function group([all, ...branches]: Group): string {
    const retained: string[] = [];
    branches: for (const branch of branches) {
      let selector = '';
      for (const part of branch) {
        if (typeof part === 'string') {
          selector += part;
          continue;
        }
        const [key, value] = part;
        if (typeof value === 'string') {
          if (!keys.has(key)) continue branches;
          selector += value;
        } else {
          const nested = group(value);
          if (!nested) continue branches;
          selector += key + '(' + nested + ')';
        }
      }
      if (all) return all;
      retained.push(selector);
    }
    return retained.join(',');
  }
  let css = '@layer theme,base,fui.tokens,fui.looks,fui.components,components,utilities;';
  const animations: [string, number, number][] = [];
  function render(rules: Rules) {
    for (const rule of rules) {
      if (typeof rule === 'string') {
        css += rule;
        continue;
      }
      const [selector, body] = rule;
      const head = typeof selector === 'string' ? selector : group(selector);
      if (!head) continue;
      const at = css.length;
      css += head + '{';
      const start = css.length;
      if (typeof body === 'string') css += body;
      else render(body);
      if (css.length === start) {
        css = css.slice(0, at);
        continue;
      }
      css += '}';
      if (head.startsWith('@keyframes ')) animations.push([head.slice(11), at, css.length]);
    }
  }
  render(data.rules);
  for (const [name, start, end] of animations.reverse()) {
    if (!css.slice(0, start).includes(name) && !css.includes(name, end))
      css = css.slice(0, start) + css.slice(end);
  }
  return css;
}
function behavior({ scripts, bootstrap }: DownloadData, selected: string[]) {
  const entries = [...new Set(selected.map((key) => scripts.entries[key]).filter(Boolean))].sort();
  if (!entries.length) return '';
  const order = [...entries, scripts.start];
  const used = new Set(order);
  for (const id of used) for (const dep of scripts.chunks[id].deps) used.add(dep);
  let code = bootstrap;
  for (const id of [...used].sort())
    code += JSON.stringify(id) + ':(module,exports,require)=>{' + scripts.chunks[id].code + '},';
  code += '};';
  for (const id of order) code += 'r(' + JSON.stringify(id) + ');';
  return code + '})();\n';
}
export function assemble(data: DownloadData, selected: string[]) {
  const banner = '/*! Forma UI | MIT */\n';
  const js = behavior(data, selected);
  return { css: banner + styles(data, selected), js: js ? banner + js : '' };
}

export async function downloadZip(
  data: DownloadData,
  selected: string[],
  bundle: ReturnType<typeof assemble>,
  version: string,
) {
  const { zipSync, strToU8 } = await import('fflate');
  const files: Record<string, Uint8Array> = {
    'forma.min.css': strToU8(bundle.css),
    'README.txt': strToU8(
      [
        'Forma UI ' + version,
        selected.join(', '),
        '',
        'Keep forma-assets next to forma.min.css. Add these lines to the head of your page.',
        '',
        '<link rel="stylesheet" href="./forma.min.css">',
        ...(bundle.js ? ['<script defer src="./forma.min.js"></script>'] : []),
        '',
      ].join('\n'),
    ),
  };
  if (bundle.js) files['forma.min.js'] = strToU8(bundle.js);
  for (const [path, bytes] of Object.entries(data.files)) {
    if (/\.(svg|woff2)$/.test(path) && !bundle.css.includes(path)) continue;
    files['forma-assets/' + path] = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
  }
  const url = URL.createObjectURL(
    new Blob([zipSync(files, { level: 6 }).slice().buffer], { type: 'application/zip' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'forma-ui-' + version + '.zip';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
