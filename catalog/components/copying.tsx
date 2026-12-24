import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Copies a text, and tells for a moment which one it was, or which one the browser refused. */
export function useCopy() {
  const [{ copied, failed }, setLast] = useState({ copied: '', failed: '' });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(text: string | Promise<string>, name = 'text') {
    let done = true;
    try {
      await navigator.clipboard.writeText(await text);
    } catch {
      done = false;
    }
    setLast({ copied: done ? name : '', failed: done ? '' : name });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLast({ copied: '', failed: '' }), 2000);
    return done;
  }
  return { copied, failed, copy };
}

/** Goes beside the button: what changes inside of one is not always read out. */
export function CopyStatus({
  copied,
  failed,
  children = 'The browser did not allow copying.',
}: {
  copied: string;
  failed: string;
  /** What to say when it failed. */
  children?: ReactNode;
}) {
  return (
    <span className="visually-hidden" role="status">
      {copied ? 'Copied to the clipboard.' : failed && children}
    </span>
  );
}
