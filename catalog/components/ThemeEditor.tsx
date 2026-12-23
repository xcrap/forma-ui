import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { Check, ChevronDown, Copy, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@forma-ui/react';
import {
  defaultTheme,
  readTheme,
  saveTheme,
  syncTheme,
  themeCss,
  watchTheme,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { AppearancePicker, ThemeControls } from './ThemeControls';

// React's types do not know the attribute yet.
const lightDismiss = { closedby: 'any' } as object;

/** Browsers without closedby still close the panel on a click beside it. */
function closeOutside({ currentTarget, target, clientX, clientY }: MouseEvent<HTMLDialogElement>) {
  if ('closedBy' in HTMLDialogElement.prototype || target !== currentTarget) return;
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  if (clientX < left || clientX > right || clientY < top || clientY > bottom) currentTarget.close();
}

export function ThemeEditor() {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const manualCopy = useRef<HTMLTextAreaElement>(null);
  const [theme, setTheme] = useState(readTheme);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [showCss, setShowCss] = useState(false);
  const css = themeCss(theme);

  useEffect(() => {
    const stopApplying = syncTheme(document, window, { appearance: false });
    const stopListening = watchTheme(setTheme);
    return () => {
      stopListening();
      stopApplying();
    };
  }, []);
  useEffect(() => {
    if (copyState === 'manual') {
      manualCopy.current?.focus();
      manualCopy.current?.select();
    }
    if (copyState === 'copied') {
      const timeout = setTimeout(() => setCopyState('idle'), 2000);
      return () => clearTimeout(timeout);
    }
  }, [copyState]);

  function update(patch: Partial<ThemeSettings>) {
    saveTheme({ ...theme, ...patch });
    setCopyState('idle');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(css);
      setCopyState('copied');
    } catch {
      setShowCss(true);
      setCopyState('manual');
    }
  }

  return (
    <>
      <button
        type="button"
        className="theme-trigger"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          panel.current?.showModal();
        }}
      >
        <SlidersHorizontal aria-hidden="true" /> Theme
      </button>
      <dialog
        className="theme-editor"
        id={id}
        ref={panel}
        aria-labelledby={id + '-heading'}
        onClick={closeOutside}
        {...lightDismiss}
      >
        <div className="theme-heading">
          <h1 id={id + '-heading'}>Theme editor</h1>
          <form method="dialog">
            <button type="submit" className="icon-button" aria-label="Close theme editor">
              <X />
            </button>
          </form>
        </div>
        <div className="theme-body">
          <AppearancePicker />
          <ThemeControls theme={theme} update={update} />
          <details
            className="theme-source"
            open={showCss}
            onToggle={(event) => setShowCss(event.currentTarget.open)}
          >
            <summary>
              CSS variables <ChevronDown aria-hidden="true" />
            </summary>
            <p>Load these rules after the Forma stylesheet.</p>
            <textarea
              aria-label="Theme CSS"
              ref={manualCopy}
              value={css}
              readOnly
              spellCheck={false}
            />
          </details>
        </div>
        <div className="theme-footer">
          <Button variant="ghost" size="sm" onClick={() => update(defaultTheme)}>
            <RotateCcw aria-hidden="true" /> Reset defaults
          </Button>
          <Button onClick={copy} size="sm">
            {copyState === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            <span aria-live="polite">
              {copyState === 'copied'
                ? 'Copied'
                : copyState === 'manual'
                  ? 'CSS selected'
                  : 'Copy CSS'}
            </span>
          </Button>
        </div>
      </dialog>
    </>
  );
}
