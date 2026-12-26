import hljs from 'highlight.js/lib/core';
import html from 'highlight.js/lib/languages/xml';
import typescript from 'highlight.js/lib/languages/typescript';
import css from 'highlight.js/lib/languages/css';
import bash from 'highlight.js/lib/languages/bash';

hljs.registerLanguage('html', html);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('css', css);
hljs.registerLanguage('bash', bash);

export function highlight(source: string, label: string) {
  const language = label.endsWith('.html')
    ? 'html'
    : label.endsWith('.css')
      ? 'css'
      : // PHP has the same comments and strings, and one language less to load.
        /\.(?:tsx|m?js|php)$/.test(label)
        ? 'typescript'
        : 'bash';
  return hljs.highlight(source.trim(), { language, ignoreIllegals: true }).value;
}
