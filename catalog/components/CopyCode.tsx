import { useEffect, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

/** A line of code that is copied by pressing it. */
export function CopyCode({
  text,
  className,
  children = text,
}: {
  text: string;
  className: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className={className}
      data-copied={copied || undefined}
      title="Copy"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      <code>{children}</code>
      <span role="status">
        {copied && (
          <>
            <Check aria-hidden="true" /> Copied
          </>
        )}
      </span>
    </button>
  );
}
