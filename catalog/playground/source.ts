import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import * as components from 'formafui/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { unplaced } from '../addresses';

const names = new Map<unknown, string>(
  Object.entries(components).map(([name, value]) => [value, name]),
);

/** Single quotes, as in the rest of the source, unless the text has one itself. */
const quote = (text: string) => (/['\\\n]/.test(text) ? JSON.stringify(text) : "'" + text + "'");

function collection(
  open: string,
  items: string[],
  close: string,
  depth: number,
  spaces = false,
): string {
  if (!items.length) return open + close;
  const gap = spaces ? ' ' : '';
  const compact = open + gap + items.join(', ') + gap + close;
  if (!compact.includes('\n') && compact.length + depth * 2 <= 76) return compact;
  const pad = '  '.repeat(depth);
  return open + '\n' + items.map((item) => pad + '  ' + item + ',').join('\n') + '\n' + pad + close;
}

function expression(value: unknown, imports: Set<string>, depth: number): string {
  if (isValidElement(value)) return jsx(value, imports, depth).trimStart();
  if (Array.isArray(value)) {
    return collection(
      '[',
      value.map((item) => expression(item, imports, depth + 1)),
      ']',
      depth,
    );
  }
  if (value && typeof value === 'object') {
    const pairs = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([key, val]) => {
        const property = /^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key);
        return property + ': ' + expression(val, imports, depth + 1);
      });
    return collection('{', pairs, '}', depth, true);
  }
  if (typeof value === 'function') throw new Error('Use an authored example for event handlers.');
  return typeof value === 'string' ? quote(value) : (JSON.stringify(value) ?? 'undefined');
}

function jsx(child: ReactNode, imports: Set<string>, depth: number): string {
  const pad = '  '.repeat(depth);
  if (typeof child === 'string' && child === child.trim() && !/[{}<>&\n]/.test(child))
    return pad + child;
  if (!isValidElement(child)) return pad + '{' + expression(child, imports, depth) + '}';
  const fragment = child.type === Fragment;
  const name = fragment ? '' : typeof child.type === 'string' ? child.type : names.get(child.type);
  if (name === undefined)
    throw new Error('Playgrounds must use exported components or native elements.');
  if (!fragment && typeof child.type !== 'string') imports.add(name);
  const { children, ...props } = child.props as { children?: ReactNode } & Record<string, unknown>;
  const attributes = Object.entries(props)
    // Boolean props are off by default, except the composer's clear action and the width of a select.
    .filter(
      ([key, value]) =>
        value != null &&
        (value !== false || key === 'clearLabel' || (key === 'fullWidth' && name === 'Select')),
    )
    .map(([key, value]) =>
      value === true
        ? key
        : typeof value === 'string' && !/["&<\n]/.test(value)
          ? key + '="' + value + '"'
          : key + '={' + expression(value, imports, depth + 1) + '}',
    );
  const compact = attributes.join(' ');
  const attrs = !attributes.length
    ? ''
    : !compact.includes('\n') && name.length + compact.length + depth * 2 < 82
      ? ' ' + compact
      : '\n' + attributes.map((a) => pad + '  ' + a).join('\n') + '\n' + pad;
  // On lines of their own the attributes end with the indent that the closing bracket needs.
  if (children == null) return pad + '<' + name + attrs + (attrs.includes('\n') ? '/>' : ' />');
  const open = pad + '<' + name + attrs + '>',
    close = '</' + name + '>';
  if (typeof children === 'string' && !/[{}<>&]/.test(children)) return open + children + close;
  const nodes = Children.toArray(children);
  if (nodes.every((node) => typeof node === 'number' || typeof node === 'string')) {
    const value = nodes.join('');
    if (!/[{}<>&]/.test(value)) return open + value + close;
  }
  const nested = nodes.map((item) => jsx(item, imports, depth + 1));
  return open + '\n' + nested.join('\n') + '\n' + pad + close;
}

export function reactCode(element: ReactElement) {
  const imports = new Set<string>();
  const body = jsx(element, imports, 2);
  const statement = imports.size
    ? 'import { ' + [...imports].sort().join(', ') + " } from 'formafui/react';\n\n"
    : '';
  return unplaced(
    statement + 'export default function Example() {\n  return (\n' + body + '\n  );\n}',
  );
}

const voidElements = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

/** What an element is comes first, and how it looks here comes last. */
const attributesOf = (el: Element) =>
  [...el.attributes].sort(
    (left, right) => Number(left.name === 'style') - Number(right.name === 'style'),
  );

function openingTag(el: Element, depth: number): string {
  const pad = '  '.repeat(depth);
  const attributes = attributesOf(el).map(({ name, value }) => {
    if (!value) return name;
    const escaped = value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;');
    // Several style variables get a line each, as in a stylesheet.
    if (name === 'style' && escaped.startsWith('--fui-') && escaped.includes('; '))
      return (
        'style="\n' +
        pad +
        '    ' +
        escaped.replaceAll('; ', ';\n' + pad + '    ') +
        ';\n' +
        pad +
        '  "'
      );
    return name + '="' + escaped + '"';
  });
  const head = '<' + el.localName;
  const compact = [head, ...attributes].join(' ') + '>';
  const short = compact.length + pad.length <= 98 && !compact.includes('\n');
  if (short || attributes.length < 2) return pad + compact;
  return (
    pad +
    head +
    '\n' +
    attributes.map((attribute) => pad + '  ' + attribute).join('\n') +
    '\n' +
    pad +
    '>'
  );
}

function formatElement(el: Element, depth = 0): string {
  const pad = '  '.repeat(depth);
  if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return pad + el.outerHTML;
  const open = openingTag(el, depth);
  if (voidElements.has(el.localName)) return open;
  const close = '</' + el.localName + '>';
  // Preserve words, intentional spaces around inline elements and text field values.
  if (
    !el.children.length ||
    el.matches('pre,textarea,code,script,style') ||
    Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
  ) {
    return open + el.innerHTML + close;
  }
  return (
    open +
    '\n' +
    Array.from(el.children, (child) => formatElement(child, depth + 1)).join('\n') +
    '\n' +
    pad +
    close
  );
}

/** In HTML the script makes some parts that React brings along from the server. */
function undrawn(content: DocumentFragment) {
  for (const dial of content.querySelectorAll<HTMLElement>('[data-fui="dial"]')) {
    dial.querySelector('[data-part="face"]')?.remove();
    dial.removeAttribute('data-level');
    for (const name of ['--_place', '--_chars']) dial.style.removeProperty(name);
    if (!dial.style.length) dial.removeAttribute('style');
  }
  for (const time of content.querySelectorAll('[data-fui="timer"] > [data-part="time"]')) {
    time.parentElement!.querySelector('[data-part="ring"]')?.remove();
    time.removeAttribute('data-one');
  }
  for (const week of content.querySelectorAll<HTMLElement>('[data-fui="week-planner"]')) {
    for (const node of week.querySelectorAll('[data-part="hours"], li > * > [data-part]'))
      node.remove();
    for (const node of week.querySelectorAll<HTMLElement>('li, section, ul, h3')) {
      for (const name of [
        'aria-labelledby',
        'id',
        'style',
        'data-first',
        'data-rest',
        'data-today',
      ])
        node.removeAttribute(name);
    }
    // React adds the other days by itself.
    if (week.querySelector('[data-date]')) week.dataset.endless = '';
  }
  for (const state of content.querySelectorAll('[data-fui="work-steps"] li > [data-part="state"]'))
    state.remove();
}

/** Pass `spaced` for a sample with style variables, to print them as people write CSS. */
export function htmlCode(element: ReactElement, script?: string, spaced = false) {
  const template = document.createElement('template');
  template.innerHTML = renderToStaticMarkup(element, { identifierPrefix: 'sample-' });
  undrawn(template.content);
  if (spaced)
    for (const node of template.content.querySelectorAll('[style*="--fui-"]'))
      node.setAttribute('style', (node as HTMLElement).style.cssText.replace(/;$/, ''));
  // In HTML the script writes the parts of this one, and nobody has to.
  for (const button of template.content.querySelectorAll('[data-fui="hold-button"]'))
    button.replaceChildren(
      ...button.querySelectorAll('[data-part="plate"] > *'),
      ...button.querySelector('[data-when="ready"]')!.childNodes,
    );
  const markup = unplaced(
    Array.from(template.content.children, (el) => formatElement(el)).join('\n'),
  );
  return script ? markup + '\n\n<script type="module">\n' + script + '\n</script>' : markup;
}
