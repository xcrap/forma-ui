import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import * as components from '@forma-ui/react';
import { renderToStaticMarkup } from 'react-dom/server';

const names = new Map<unknown, string>(
  Object.entries(components).map(([name, value]) => [value, name]),
);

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
        const property = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
        return property + ': ' + expression(val, imports, depth + 1);
      });
    return collection('{', pairs, '}', depth, true);
  }
  if (typeof value === 'function') throw new Error('Use an authored example for event handlers.');
  return JSON.stringify(value) ?? 'undefined';
}

function jsx(child: ReactNode, imports: Set<string>, depth: number): string {
  const pad = '  '.repeat(depth);
  if (!isValidElement(child)) return pad + '{' + expression(child, imports, depth) + '}';
  const fragment = child.type === Fragment;
  const name = fragment ? '' : typeof child.type === 'string' ? child.type : names.get(child.type);
  if (name === undefined)
    throw new Error('Playgrounds must use exported components or native elements.');
  if (!fragment && typeof child.type !== 'string') imports.add(name);
  const { children, ...props } = child.props as { children?: ReactNode } & Record<string, unknown>;
  const attributes = Object.entries(props)
    // Boolean props are off by default, except the composer's clear action.
    .filter(([key, value]) => value != null && (value !== false || key === 'clearLabel'))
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
    ? 'import { ' + [...imports].sort().join(', ') + " } from '@forma-ui/react';\n\n"
    : '';
  return statement + 'export default function Example() {\n  return (\n' + body + '\n  );\n}';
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

function openingTag(el: Element, depth: number): string {
  const pad = '  '.repeat(depth);
  const attributes = Array.from(el.attributes, ({ name, value }) => {
    if (!value) return name;
    const escaped = value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;');
    return name + '="' + escaped + '"';
  });
  const head = '<' + el.localName;
  const compact = [head, ...attributes].join(' ') + '>';
  if (compact.length + pad.length <= 98 || attributes.length < 2) return pad + compact;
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

export function htmlCode(element: ReactElement, script?: string) {
  const template = document.createElement('template');
  template.innerHTML = renderToStaticMarkup(element, { identifierPrefix: 'sample-' });
  const markup = Array.from(template.content.children, (el) => formatElement(el)).join('\n');
  return script ? markup + '\n\n<script type="module">\n' + script + '\n</script>' : markup;
}
