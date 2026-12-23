import { highlight } from '../code-syntax';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import '../styles/documentation.css';

export function CodeBlock({
  source,
  label,
  collapsible = true,
}: {
  source: string;
  label: string;
  /** Pass false when every line matters, such as in an installation step. */
  collapsible?: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [expanded, setExpanded] = useState(false);
  const markup = useMemo(() => highlight(source, label), [source, label]);
  const long = collapsible && source.trim().split('\n').length > 14;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const code = useRef<HTMLElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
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
    timer.current = setTimeout(() => setStatus('idle'), 2500);
  }
  return (
    <div className="code-block" data-collapsed={(long && !expanded) || undefined}>
      <div className="code-header">
        <span>{label}</span>
        <button type="button" onClick={copy}>
          {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span aria-live="polite">
            {status === 'copied' ? 'Copied' : status === 'failed' ? 'Selected for copying' : 'Copy'}
          </span>
        </button>
      </div>
      <pre className="code-source" tabIndex={0}>
        <code ref={code} dangerouslySetInnerHTML={{ __html: markup }} />
      </pre>
      {long && (
        <button
          type="button"
          className="expand-source"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show less' : 'Show all'}
          <ChevronDown aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
