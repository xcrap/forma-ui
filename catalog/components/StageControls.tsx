import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Check, Link as LinkIcon } from 'lucide-react';
import { looks, readTheme, type Look } from '@forma-ui/core/theme';
import { narrowest, type Stage } from '../playground/address';

/** Another setting for the sample alone. The site around it stays as it is. */
export function StageBar({
  stage,
  dark,
  onChange,
  note,
}: {
  stage: Stage;
  dark: boolean;
  onChange: (part: Partial<Stage>) => void;
  /** The variable under the reader's hand, as CSS. */
  note?: string;
}) {
  return (
    <div
      className="stage-bar"
      role="group"
      aria-label="Preview settings"
      // It belongs to the site, whatever the stage around it looks like.
      data-look={stage.look && readTheme().look}
    >
      <label data-set={stage.look ? '' : undefined}>
        <span className="visually-hidden">Preview look</span>
        <select
          data-ui="select"
          value={stage.look ?? ''}
          onChange={(event) =>
            onChange({ look: (event.currentTarget.value || undefined) as Look | undefined })
          }
        >
          <option value="">Look</option>
          <hr />
          {Object.entries(looks).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label data-set={stage.density ? '' : undefined}>
        <span className="visually-hidden">Preview density</span>
        <select
          data-ui="select"
          value={stage.density ?? ''}
          onChange={(event) =>
            onChange({ density: (event.currentTarget.value || undefined) as Stage['density'] })
          }
        >
          <option value="">Density</option>
          <option value="compact">Compact</option>
          <option value="comfortable">Comfortable</option>
        </select>
      </label>
      <button
        type="button"
        aria-pressed={dark}
        data-set={stage.mode ? '' : undefined}
        onClick={() => onChange({ mode: dark ? 'light' : 'dark' })}
      >
        Dark
      </button>
      <button
        type="button"
        aria-pressed={stage.direction === 'rtl'}
        data-set={stage.direction}
        onClick={() => onChange({ direction: stage.direction ? undefined : 'rtl' })}
      >
        <abbr title="Right to left">RTL</abbr>
      </button>
      <button
        type="button"
        className="stage-phone"
        aria-pressed={Boolean(stage.width)}
        data-set={stage.width ? '' : undefined}
        onClick={() => onChange({ width: stage.width ? undefined : 390 })}
      >
        Phone
      </button>
      {note && (
        <code className="stage-name" aria-hidden="true">
          {note}
        </code>
      )}
    </div>
  );
}

/** The edge of the sheet. Drag it to see how the component takes a narrower place. */
export function StageEdge({
  width,
  onChange,
}: {
  width?: number;
  onChange: (width: number | undefined) => void;
}) {
  const edge = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const drag = useRef<{ x: number; from: number; way: number } | null>(null);
  useEffect(() => {
    const stage = edge.current!.closest('.lab-stage')!;
    const observer = new ResizeObserver(() => setRoom(Math.round(stage.clientWidth)));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  const now = Math.min(width ?? room, room);
  // The whole stage is no width of its own, so a wider window makes it wider again.
  const go = (next: number) =>
    onChange(next >= room - 4 ? undefined : Math.round(Math.max(narrowest, next)));
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button || !event.isPrimary) return;
    event.preventDefault();
    const way = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { x: event.clientX, from: now, way };
    event.currentTarget.dataset.held = '';
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    // The sheet stays centered, so both of its edges move and this one keeps up with the pointer.
    const { current } = drag;
    if (current) go(current.from + (event.clientX - current.x) * 2 * current.way);
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    drag.current = null;
    delete event.currentTarget.dataset.held;
  }
  function step(event: KeyboardEvent<HTMLDivElement>) {
    const outward =
      getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const inward = outward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const by = event.shiftKey ? 1 : 10;
    const next = {
      [outward]: now + by,
      ArrowUp: now + by,
      [inward]: now - by,
      ArrowDown: now - by,
      Home: narrowest,
      End: room,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    go(next);
  }
  return (
    <div
      ref={edge}
      className="stage-edge"
      role="slider"
      tabIndex={0}
      aria-label="Preview width"
      aria-valuemin={Math.min(narrowest, room)}
      aria-valuemax={room}
      aria-valuenow={now}
      aria-valuetext={now + ' pixels'}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onChange(undefined)}
      onKeyDown={step}
    >
      <output aria-hidden="true">{now} px</output>
    </div>
  );
}

/** An address can hold every setting, so a copy of it opens the same thing somewhere else. */
export function CopyLink({ hash }: { hash: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="lab-link"
      data-copied={copied || undefined}
      onClick={() => {
        // The address bar follows a change after a moment, so the link is put together here.
        const page = location.href.split('#')[0];
        navigator.clipboard?.writeText(page + hash).then(
          () => setCopied(true),
          () => {},
        );
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <LinkIcon aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
    </button>
  );
}
