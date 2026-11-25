import { useEffect, useId, useRef, useState } from 'react';
import { CheckCheck, Copy, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Badge, Button, Card, Field, Input } from '@forma-ui/react';
import {
  defaultTheme,
  readTheme,
  saveTheme,
  syncTheme,
  themeCss,
  watchTheme,
  type ThemeSettings,
} from '@forma-ui/core/theme';
import { ThemeControls } from './ThemeControls';
import '../styles/theme-editor.css';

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
      <dialog className="theme-editor" id={id} ref={panel} aria-labelledby={id + '-heading'}>
        <div className="theme-heading">
          <h1 id={id + '-heading'}>Theme editor</h1>
          <form method="dialog">
            <button type="submit" className="icon-button" aria-label="Close theme editor">
              <X />
            </button>
          </form>
        </div>
        <div className="theme-body">
          <div className="theme-preview">
            <Card>
              <div className="theme-preview-head">
                <strong>Article settings</strong>
                <Badge>Draft</Badge>
              </div>
              <Field>
                <label htmlFor={id + '-sample'}>Title</label>
                <Input id={id + '-sample'} defaultValue="Field notes" />
              </Field>
              <Button onClick={() => panel.current?.close()}>Done</Button>
            </Card>
          </div>
          <ThemeControls theme={theme} update={update} />
          <details
            className="theme-source"
            open={showCss}
            onToggle={(event) => setShowCss(event.currentTarget.open)}
          >
            <summary>CSS variables</summary>
            <p>Load these rules after the Forma stylesheet in your HTML or React app.</p>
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
          <button type="button" className="theme-reset" onClick={() => update(defaultTheme)}>
            <RotateCcw aria-hidden="true" /> Reset defaults
          </button>
          <Button onClick={copy} size="sm">
            {copyState === 'copied' ? (
              <CheckCheck aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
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
