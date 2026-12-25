import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Ellipsis, Moon, Smartphone } from 'lucide-react';
import { Dropdown, Toggle, Tooltip } from '@forma-ui/react';
import { looks, readTheme, type Look } from '@forma-ui/core/theme';
import { narrowest, type Stage } from '../playground/address';
import { CopyStatus, useCopy } from './copying';

const densities = { compact: 'Compact', comfortable: 'Comfortable' } as const;

/** A setting out of a list, as a menu inside the menu. */
function setting(name: string, options: readonly (readonly [string, string])[], value = '') {
  const all = [['', 'Same as the site'] as const, ...options];
  return {
    value: name,
    label: name,
    trailing: all.find(([id]) => id === value && id)?.[1],
    items: all.map(([id, label], index) => ({
      value: name + ':' + id,
      label,
      kind: 'radio' as const,
      checked: id === value,
      separator: index === 1,
    })),
  };
}

/**
 * Other settings for the sample alone. The site around it stays as it is. What is changed most is
 * a click away, and the rest is in the menu.
 */
export function StageBar({
  stage,
  dark,
  onChange,
  note,
  address,
}: {
  stage: Stage;
  dark: boolean;
  onChange: (part: Partial<Stage>) => void;
  /** The variable under the reader's hand, as CSS. */
  note?: string;
  /** It holds every setting, so a copy of it opens the same thing somewhere else. */
  address: string;
}) {
  const { copied, failed, copy } = useCopy();
  const toggle = { size: 'sm', appearance: 'ghost' } as const;
  function select(value: string) {
    const [name, id] = value.split(':');
    if (name === 'Look') onChange({ look: (id || undefined) as Look | undefined });
    if (name === 'Density') onChange({ density: (id || undefined) as Stage['density'] });
    if (name === 'rtl') onChange({ direction: stage.direction ? undefined : 'rtl' });
    // The address bar follows a change after a moment, so the link is put together here.
    if (name === 'link') copy(location.origin + address);
  }
  const said = copied ? 'Link copied' : failed && 'Not copied';
  return (
    <div
      className="stage-bar"
      role="group"
      aria-label="Preview settings"
      // It belongs to the site, whatever the stage around it looks like.
      data-look={stage.look && readTheme().look}
    >
      {note && !said && (
        <code className="stage-name" aria-hidden="true">
          {note}
        </code>
      )}
      {said && (
        <span className="stage-said" aria-hidden="true">
          {said}
        </span>
      )}
      <Tooltip content="Dark">
        <Toggle
          {...toggle}
          aria-label="Dark"
          pressed={dark}
          data-set={stage.mode && ''}
          onPressedChange={(on) => onChange({ mode: on ? 'dark' : 'light' })}
        >
          <Moon aria-hidden="true" />
        </Toggle>
      </Tooltip>
      <Tooltip content="Phone width" className="stage-phone">
        <Toggle
          {...toggle}
          aria-label="Phone width"
          pressed={Boolean(stage.width)}
          data-set={stage.width && ''}
          onPressedChange={(on) => onChange({ width: on ? 390 : undefined })}
        >
          <Smartphone aria-hidden="true" />
        </Toggle>
      </Tooltip>
      <Dropdown
        size="sm"
        align="end"
        label={<Ellipsis aria-hidden="true" />}
        triggerProps={{
          variant: 'ghost',
          'aria-label': 'More preview settings',
          'data-indicator': 'none',
        }}
        data-set={stage.look || stage.density || stage.direction ? '' : undefined}
        items={[
          setting(
            'Look',
            Object.entries(looks).map(([id, { label }]) => [id, label] as const),
            stage.look,
          ),
          setting('Density', Object.entries(densities), stage.density),
          { value: 'rtl', label: 'Right to left', kind: 'checkbox', checked: !!stage.direction },
          { value: 'link', label: 'Copy link', separator: true },
        ]}
        onSelect={select}
      />
      <CopyStatus copied={copied} failed={failed} />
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
