import { highlight } from '../code-syntax';
import { reference } from '../reference';
import { entries } from '../registry';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Copy } from 'lucide-react';
import { Button } from '@forma-ui/react';

/** Every attribute that the reference documents. An example's own attributes are not among them. */
const attributes = new Set(
  ['data-ui', 'data-part'].concat(
    entries.flatMap((entry) =>
      ('api' in entry ? entry.api : reference[entry.id]).flatMap(
        ({ html }) => html.match(/data-[\w-]+/g) ?? [],
      ),
    ),
  ),
);

/*
  Marks what comes from the library in blue pencil: its attributes and variables, and in React its
  components. Everything else in the source is the reader's own.
*/
function markLibrary(html: string) {
  return (
    html
      .replace(
        /<span class="hljs-attr">(data-[\w-]+)<\/span>(=<span class="hljs-string">[^<]*<\/span>)?/g,
        (match, name) => (attributes.has(name) ? `<span class="code-mark">${match}</span>` : match),
      )
      .replace(
        /<span class="hljs-name">([A-Z][\w.]*)<\/span>/g,
        '<span class="code-mark">$1</span>',
      )
      // A value stays in one piece unless it is longer than a line can hold. A closing tag always does.
      .replace(
        /<span class="hljs-string">([^<]{23,})</g,
        (_, text) =>
          `<span class="hljs-string ${text.length > 44 ? 'code-long' : 'code-wide'}">${text}<`,
      )
      .replace(/(?:<span class="hljs-[\w-]+">)?(--fui-[\w-]+)(?:<\/span>)?/g, (match, name) =>
        match.startsWith('<') === match.endsWith('</span>')
          ? `<span class="code-mark">${name}</span>`
          : match,
      )
      .replaceAll('<span class="hljs-tag">&lt;/', '<span class="hljs-tag code-end">&lt;/')
      // Short text goes to the next line with its closing tag rather than coming apart.
      .replace(
        /(&gt;<\/span>)([^<\n]{1,44})(?=<span class="hljs-tag code-end">)/g,
        '$1<wbr><span class="code-text">$2</span>',
      )
  );
}

/*
  Gives every line an element of its own, so a long one can continue under its own indent. Only the
  view wraps: the text inside is the source, character for character.
*/
function setInLines(html: string, written: number[]) {
  const open: string[] = [];
  const lines = [''];
  for (const part of html.split(/(<[^>]+>|\n)/)) {
    if (part === '\n') {
      lines[lines.length - 1] += '</span>'.repeat(open.length);
      lines.push(open.join(''));
      continue;
    }
    if (part.startsWith('</')) open.pop();
    // A <wbr> has no end, so nothing would ever close it.
    else if (part.startsWith('<') && part !== '<wbr>') open.push(part);
    lines[lines.length - 1] += part;
  }
  return lines
    .map((line, index) => {
      const indent = line.replace(/<[^>]+>/g, '').match(/^ */)![0].length;
      const mark = written.includes(index) ? ' code-written' : '';
      const end = index < lines.length - 1 ? '<span class="code-break">\n</span>' : '';
      return `<span class="code-line${mark}" style="--indent:${indent}">${line}${end}</span>`;
    })
    .join('');
}

/** Lines of the new source that the old one did not have, unless it is a different source. */
function changedLines(before: string, after: string) {
  const old = new Map<string, number>();
  for (const line of before.trim().split('\n')) old.set(line, (old.get(line) ?? 0) + 1);
  const lines = after.trim().split('\n');
  const changed = lines.flatMap((line, index) => {
    const left = old.get(line) ?? 0;
    old.set(line, left - 1);
    return left > 0 || !line.trim() ? [] : [index];
  });
  return changed.length > lines.length / 2 ? [] : changed;
}

export function CodeBlock({
  source,
  label,
  collapsible = true,
  live = false,
}: {
  source: string;
  label: string;
  /** Pass false when every line matters, such as in an installation step. */
  collapsible?: boolean;
  /** The source follows controls on the page, so it points out the lines that a choice wrote. */
  live?: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [expanded, setExpanded] = useState(false);
  const lines = source.trim().split('\n').length;
  const long = collapsible && lines > 24;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const block = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLElement>(null);
  const shown = useRef({ source, label });
  const [written, setWritten] = useState<number[]>([]);
  const markup = useMemo(
    () => setInLines(markLibrary(highlight(source, label)), written),
    [source, label, written],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { source, label };
    if (!live || before.source === source) return;
    setWritten(before.label === label ? changedLines(before.source, source) : []);
  }, [live, source, label]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setStatus('copied');
    } catch {
      if (code.current) {
        const range = document.createRange();
        range.selectNodeContents(code.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setStatus('failed');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), 2000);
  }
  function toggle(byPointer: boolean) {
    const node = block.current!;
    const before = node.offsetHeight;
    if (expanded) {
      setExpanded(false);
      // Folding a long source would leave the reader somewhere further down the page.
      requestAnimationFrame(() => {
        const bars = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        if (node.getBoundingClientRect().top < bars)
          node.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      return;
    }
    setExpanded(true);
    if (!byPointer || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    requestAnimationFrame(() => {
      const hidden = Math.max(0, node.offsetHeight - before);
      node.animate([{ clipPath: `inset(0 0 ${hidden}px)` }, { clipPath: 'inset(0)' }], {
        duration: 280,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      });
    });
  }
  return (
    <div
      ref={block}
      className="code-block"
      data-collapsed={(long && !expanded) || undefined}
      data-copied={status === 'copied' || undefined}
    >
      <div className="code-header">
        <span>{label}</span>
        <Button variant="ghost" size="sm" onClick={copy}>
          <span className="copy-icon" aria-hidden="true">
            <Copy />
            <svg viewBox="0 0 24 24" className="copy-check">
              <path d="M4 12.5 9.5 18 20 6.5" pathLength={1} />
            </svg>
          </span>
          <span aria-live="polite">
            {status === 'copied' ? 'Copied' : status === 'failed' ? 'Selected for copying' : 'Copy'}
          </span>
        </Button>
      </div>
      <pre
        className="code-source"
        onCopy={(event) => {
          // The browser would add a line break of its own after every line.
          const selection = window.getSelection();
          if (!selection?.rangeCount) return;
          event.preventDefault();
          event.clipboardData.setData(
            'text/plain',
            selection.getRangeAt(0).cloneContents().textContent ?? '',
          );
        }}
      >
        <code ref={code} dangerouslySetInnerHTML={{ __html: markup }} />
      </pre>
      {long && (
        <Button
          variant="secondary"
          size="sm"
          className="expand-source"
          aria-expanded={expanded}
          onClick={(event) => toggle(event.detail !== 0)}
        >
          {expanded ? 'Show less' : 'Show all ' + lines + ' lines'}
          <ChevronDown aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
