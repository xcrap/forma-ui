import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Check, Link as LinkIcon } from 'lucide-react';
import { Button, Dropdown, Toggle, Tooltip } from '@forma-ui/react';
import { looks, readTheme, type Look } from '@forma-ui/core/theme';
import { narrowest, type Stage } from '../playground/address';

const densities = { compact: 'Compact', comfortable: 'Comfortable' } as const;

/** One setting out of a list. Until it is set, the button only says what it is about. */
function StageMenu<Value extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: readonly (readonly [value: Value, label: string])[];
  value?: Value;
  onChange: (value: Value | undefined) => void;
}) {
  const chosen = options.find(([id]) => id === value)?.[1];
  return (
    <Dropdown
      size="sm"
      label={
        <>
          <span className="visually-hidden">Preview {chosen && name.toLowerCase() + ': '}</span>
          {chosen ?? name}
        </>
      }
      triggerProps={{ variant: 'ghost' }}
      data-set={chosen && ''}
      items={[
        { value: 'site', label: 'Same as the site', kind: 'radio', checked: !chosen },
        ...options.map(([id, label], index) => ({
          value: id,
          label,
          kind: 'radio' as const,
          checked: id === value,
          separator: !index,
        })),
      ]}
      onSelect={(next) => onChange(next === 'site' ? undefined : (next as Value))}
    />
  );
}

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
  const toggle = { size: 'sm', appearance: 'ghost' } as const;
  return (
    <div
      className="stage-bar"
      role="group"
      aria-label="Preview settings"
      // It belongs to the site, whatever the stage around it looks like.
      data-look={stage.look && readTheme().look}
    >
      <StageMenu
        name="Look"
        options={Object.entries(looks).map(([id, { label }]) => [id as Look, label] as const)}
        value={stage.look}
        onChange={(look) => onChange({ look })}
      />
      <StageMenu
        name="Density"
        options={Object.entries(densities) as [keyof typeof densities, string][]}
        value={stage.density}
        onChange={(density) => onChange({ density })}
      />
      <Toggle
        {...toggle}
        pressed={dark}
        data-set={stage.mode && ''}
        onPressedChange={(on) => onChange({ mode: on ? 'dark' : 'light' })}
      >
        Dark
      </Toggle>
      <Tooltip content="Right to left">
        <Toggle
          {...toggle}
          pressed={stage.direction === 'rtl'}
          data-set={stage.direction}
          onPressedChange={(on) => onChange({ direction: on ? 'rtl' : undefined })}
        >
          RTL
        </Toggle>
      </Tooltip>
      <Toggle
        {...toggle}
        className="stage-phone"
        pressed={Boolean(stage.width)}
        data-set={stage.width && ''}
        onPressedChange={(on) => onChange({ width: on ? 390 : undefined })}
      >
        Phone
      </Toggle>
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
    <Button
      variant="ghost"
      size="sm"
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
    </Button>
  );
}
