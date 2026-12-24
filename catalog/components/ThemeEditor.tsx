import { lazy, Suspense, useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import {
  Check,
  Copy,
  PanelLeft,
  PanelRight,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  X,
} from 'lucide-react';
import { Button, Cluster, Textarea } from '@forma-ui/react';
import { defaultTheme, themeCss } from '@forma-ui/core/theme';
import { Boundary } from './Boundary';
import { isFactory, setTheme, undoTheme, useThemeState } from './theme-store';

const load = () => import('./ThemeQuick');
const ThemeQuick = lazy(() => load().then((module) => ({ default: module.ThemeQuick })));

const sheet = window.matchMedia('(max-width: 620px)');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * The quick panel. It lies beside the page and not over it as a dialog would, so the page can be
 * scrolled, used and even left for another one while a theme is tried on it. It moves to the other
 * side, or wherever it is dragged by its top.
 */
export function ThemeEditor() {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const manualCopy = useRef<HTMLTextAreaElement>(null);
  const { theme, undo } = useThemeState();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  const [start, setStart] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const css = themeCss(theme);

  // Ready before it is asked for, and never in the way of the first page.
  useEffect(() => {
    const timer = setTimeout(() => void load().catch(() => {}), 3000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => setCopyState('idle'), [css]);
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

  function show(next: boolean) {
    const node = panel.current!;
    if (node.matches(':popover-open') === next) return;
    setUsed(true);
    setOpen(next);
    if (next) {
      node.showPopover();
      node.focus({ preventScroll: true });
    } else {
      node.hidePopover();
      trigger.current?.focus({ preventScroll: true });
    }
  }
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        // Escape belongs to the page while the reader is there.
        const at = document.activeElement;
        if (at === document.body || at === trigger.current || panel.current?.contains(at))
          show(false);
      },
      { signal: abort.signal },
    );
    return () => abort.abort();
  }, [open]);

  function changeSide() {
    const node = panel.current!;
    const before = node.getBoundingClientRect().left;
    node.style.translate = '';
    node.dataset.side = start ? 'end' : 'start';
    setStart(!start);
    const moved = before - node.getBoundingClientRect().left;
    if (!calm.matches)
      node.animate([{ transform: `translateX(${moved}px)` }, { transform: 'none' }], {
        duration: 260,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      });
  }
  /** Dragged by its top, and never further than the window. */
  function drag(event: PointerEvent<HTMLDivElement>) {
    if (event.button || sheet.matches || (event.target as Element).closest('button')) return;
    const node = panel.current!;
    const box = node.getBoundingClientRect();
    const [x = 0, y = 0] = node.style.translate.split(' ').map(parseFloat);
    const within = (value: number, low: number, high: number) =>
      Math.min(Math.max(low, high), Math.max(low, value));
    const handle = event.currentTarget;
    const from = { x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
    const abort = new AbortController();
    const { signal } = abort;
    handle.addEventListener(
      'pointermove',
      (moved) => {
        const move = moved as globalThis.PointerEvent;
        const left = within(box.left + move.clientX - from.x, 8, innerWidth - box.width - 8);
        const top = within(box.top + move.clientY - from.y, 8, innerHeight - box.height - 8);
        node.style.translate = `${x + left - box.left}px ${y + top - box.top}px`;
      },
      { signal },
    );
    handle.addEventListener('lostpointercapture', () => abort.abort(), { signal });
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(css);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        ref={trigger}
        className="theme-trigger"
        aria-haspopup="dialog"
        aria-controls={id}
        aria-expanded={open}
        onPointerEnter={() => void load().catch(() => {})}
        onClick={() => show(!open)}
      >
        <SlidersHorizontal aria-hidden="true" /> Theme
      </Button>
      {/* Its own look is always the plain one, so it holds still while the page changes. */}
      <dialog
        className="theme-editor"
        id={id}
        ref={panel}
        popover="manual"
        tabIndex={-1}
        aria-labelledby={id + '-heading'}
        data-look={defaultTheme.look}
        data-density="default"
      >
        <div className="theme-heading" onPointerDown={drag}>
          <h1 id={id + '-heading'}>Theme editor</h1>
          <Cluster tips className="theme-tools">
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={undo ? 'Undo ' + undo : 'Undo'}
              disabled={!undo}
              onClick={undoTheme}
            >
              <Undo2 aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              className="theme-side"
              aria-label="Move to the other side"
              onClick={changeSide}
            >
              {start ? <PanelRight aria-hidden="true" /> : <PanelLeft aria-hidden="true" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Close theme editor"
              onClick={() => show(false)}
            >
              <X aria-hidden="true" />
            </Button>
          </Cluster>
        </div>
        <div className="theme-body">
          {used && (
            <Boundary fallback={<p>The settings did not load. Check your connection.</p>}>
              <Suspense fallback={<div className="theme-waiting" />}>
                <ThemeQuick theme={theme} onLeave={() => show(false)} />
              </Suspense>
            </Boundary>
          )}
          {copyState === 'manual' && (
            <label className="theme-source">
              Copy these lines
              <Textarea ref={manualCopy} value={css} readOnly spellCheck={false} />
            </label>
          )}
        </div>
        <div className="theme-footer">
          <Button
            variant="ghost"
            size="sm"
            disabled={isFactory(theme)}
            onClick={() => setTheme(defaultTheme, 'reset')}
          >
            <RotateCcw aria-hidden="true" /> Reset defaults
          </Button>
          <Button onClick={copy} size="sm">
            {copyState === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            <span aria-live="polite">{copyState === 'copied' ? 'Copied' : 'Copy CSS'}</span>
          </Button>
        </div>
      </dialog>
    </>
  );
}
