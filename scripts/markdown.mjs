import { posix } from 'node:path';
import { parseHTML } from 'linkedom';

const languages = { Terminal: 'sh', js: 'js', css: 'css', json: 'json', tsx: 'tsx' };
const blocks = 'h2, h3, h4, h5, p, figure, pre, ul, ol, dl, table';

/**
 * A page that was drawn without a script, as Markdown. Those pages are made of the few elements
 * below. `linkTo` gives the address of a link in the new file.
 */
export function markdown(html, linkTo) {
  const { document } = parseHTML(`<main>${html}</main>`);
  const inline = (node) =>
    Array.from(node.childNodes, (child) => {
      if (child.nodeType === 3) return child.data.replace(/\s+/g, ' ');
      if (child.nodeType !== 1 || child.localName === 'svg') return '';
      const text = inline(child);
      if (child.localName === 'code') return '`' + text + '`';
      if (child.localName === 'a') return `[${text.trim()}](${linkTo(child.getAttribute('href'))})`;
      return child.localName === 'strong' ? `**${text}**` : text;
    }).join('');
  const line = (node) => inline(node).trim();
  const fence = (language, text) => `~~~${language}\n${text.trimEnd()}\n~~~`;

  function item(node, mark) {
    const text = node.querySelector(blocks) ? all(node).join('\n\n') : line(node);
    return mark + text.replaceAll(/\n(?=.)/g, '\n' + ' '.repeat(mark.length));
  }
  function row(node) {
    return Array.from(node.children, (cell) => line(cell).replaceAll('|', '\\|') || ' ').join(
      ' | ',
    );
  }
  function one(node) {
    const name = node.localName;
    if (/^h[2-5]$/.test(name)) return '#'.repeat(+name[1]) + ' ' + line(node);
    if (name === 'p') return line(node);
    if (name === 'pre') return fence('html', node.textContent);
    if (name === 'figure') {
      const label = node.querySelector('figcaption').textContent;
      const language = languages[label] ?? languages[label.split('.').at(-1)] ?? 'html';
      return `${label}\n\n${fence(language, node.querySelector('pre').textContent)}`;
    }
    if (name === 'ul') return Array.from(node.children, (child) => item(child, '- ')).join('\n');
    if (name === 'ol')
      return Array.from(node.children, (child, at) => item(child, at + 1 + '. ')).join('\n\n');
    if (name === 'dl')
      return Array.from(node.children, (pair) => {
        const [term, detail] = pair.children;
        return `- **${line(term)}**. ${line(detail)}`;
      }).join('\n');
    if (name === 'table') {
      const [head, ...rows] = node.querySelectorAll('tr');
      const rule = Array.from(head.children, () => '---').join(' | ');
      return [row(head), rule, ...rows.map(row)].join('\n');
    }
    return all(node).join('\n\n');
  }
  function all(node) {
    return Array.from(node.children)
      .filter((child) => child.matches(blocks) || child.querySelector(blocks))
      .map(one)
      .filter(Boolean);
  }
  return all(document.querySelector('main')).join('\n\n') + '\n';
}

/** Turns the address of a page into the way from one Markdown file to another. */
export const between = (file, files) => (href) => {
  const [path, section] = href.split('#');
  const name = path.replace(/^\//, '');
  const other = files.has(name) ? name : path.endsWith('/') ? name.slice(0, -1) + '.md' : '';
  if (!files.has(other)) return href;
  const way = posix.relative(posix.dirname(file), other);
  return (
    (way.startsWith('.') ? way : './' + way) +
    (section && !other.endsWith('.md') ? '#' + section : '')
  );
};
