export type ReferenceRow = { react: string; html: string; detail: string };
export type Group = 'options' | 'content' | 'events' | 'words' | 'variables';

const isEvent = ({ react, html }: ReferenceRow) =>
  /\bfui:[a-z]|\bevents?\b|^\w+(\.\w+)*\(/.test(html) ||
  /^(on[A-Z]\w*(?<!Label)\b|\w+(\.\w+)*\()/.test(react);
/** A plain attribute, or several, as opposed to an element or something inside one. */
const isOption = ({ react, html }: ReferenceRow) =>
  /^(--fui-|[a-z][\w-]*(\s*(=|,|\/|\||$)| on ))/.test(html) &&
  !/^<|^children$/.test(react) &&
  !/^[a-z]+\[|^[a-z]+ >/.test(html);

/** Text the component says by itself, so there is a word to translate. */
const isWords = ({ html }: ReferenceRow) =>
  // These two only choose which words are shown.
  !['data-label="hidden"', 'data-labels'].includes(html) &&
  html
    .split(/\s*[,/|]\s*/)
    .every((name) =>
      /^(data-([a-z]+-)*(labels?|letters|words|empty)(=.*)?|data-error-.*)$/.test(name),
    );

/** Rows are written one after another. The page shows them by what a reader is looking for. */
export function groupOf(row: ReferenceRow): Group {
  if (row.html.startsWith('--fui-')) return 'variables';
  if (isEvent(row)) return 'events';
  if (isWords(row)) return 'words';
  return isOption(row) ? 'options' : 'content';
}

export type PropName = {
  /** As the row spells it, such as `items[].href`. */
  name: string;
  /** Prop by prop from the component to the value. */
  path: readonly string[];
  /** When the row names one of the exports itself. */
  component?: string;
};

/** The props a row is about. A row can name several, or none at all. */
export function propsIn(react: string): PropName[] {
  const [, component, inside] = react.match(/^<([A-Z]\w*)([^>]*)>/) ?? [];
  if (component)
    return [...inside.matchAll(/(?:^|\s)([a-z]\w*)(?==|\s|\/|$)/g)].map(([, name]) => ({
      name,
      path: [name],
      component,
    }));
  if (/^(ref\.|const |notify|\{|The |Previous|Inside|parent |DOM )/.test(react)) return [];
  const names: PropName[] = [];
  // Without what a value or the arguments of a function look like.
  const plain = react.replace(/=\{.*?\}+(?=,|\s\/|$)|="[^"]*"|\([^)]*\)/g, '');
  let around: readonly string[] = [];
  for (const part of plain.split(/\s*(?:,|\/|\|)\s*/)) {
    const [name] = part.match(/^[a-z]\w*(?:\[\])?(?:\.\w+)*(?=$|\s=)/) ?? [];
    if (!name) continue;
    const path = name.replaceAll('[]', '').split('.');
    if (path.length > 1) around = path.slice(0, -1);
    // "items[].icon, shortcut" goes on with the same list.
    names.push({ name, path: path.length > 1 || !around.length ? path : [...around, ...path] });
  }
  return names;
}

const listed =
  /^Choose ([\w-]+(?: \(default\))?(?:(?:, or |, | or )[\w-]+(?: \(default\))?)*)\.\s*(.*)$/s;
/** Lists that many components share, in the order they always have. */
const orders = [
  ['xs', 'sm', 'md', 'lg', 'xl'],
  ['neutral', 'accent', 'info', 'success', 'warning', 'danger'],
  ['solid', 'soft', 'outline', 'ghost', 'frameless'],
  ['outline', 'soft', 'underline', 'ghost'],
];

/** The names in "Choose sm, md (default) or lg.", and what the sentence says after them. */
export function choicesIn(detail: string) {
  const [, list, rest] = detail.match(listed) ?? [];
  const names = list?.split(/, or |, | or /) ?? [];
  if (names.length < 2) return undefined;
  return {
    values: names.map((name) => name.replace(' (default)', '')),
    initial: names.find((name) => name.endsWith('(default)'))?.replace(' (default)', ''),
    rest,
  };
}

/** The names in a type such as `'sm' | 'md' | 'lg'`, in their usual order or that of the text. */
export function literalsIn(type: string, detail: string) {
  const parts = type.split(' | ');
  if (parts.length < 2 || !parts.every((part) => /^('[^']*'|\d+)$/.test(part))) return undefined;
  const names = parts.map((part) => part.replaceAll("'", ''));
  const order = orders.find((order) => names.every((name) => order.includes(name)));
  if (order) return order.filter((name) => names.includes(name));
  const place = (name: string) => {
    const at = detail.search(new RegExp('\\b' + name + '\\b', 'i'));
    return at < 0 ? Infinity : at;
  };
  // Sorting is stable, and nothing minus nothing would not be a number.
  return names.sort((left, right) =>
    place(left) === place(right) ? 0 : place(left) - place(right),
  );
}
