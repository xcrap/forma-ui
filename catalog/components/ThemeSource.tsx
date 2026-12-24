import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  accents,
  dimensions,
  readTheme,
  saveTheme,
  watchTheme,
  type Accent,
  type Dimension,
} from '@forma-ui/core/theme';
import { AccentPicker } from './ThemeControls';

/** A number in the source that is dragged sideways, or stepped with the arrow keys. */
function Scrub({
  dimension,
  value,
  onChange,
}: {
  dimension: Dimension;
  value: number;
  onChange: (value: number) => void;
}) {
  const { label, min, max } = dimensions[dimension];
  const drag = useRef<{ x: number; value: number } | null>(null);
  const clamp = (next: number) => Math.min(max, Math.max(min, Math.round(next)));
  // Small ranges take a longer pull for each step.
  const step = max - min > 10 ? 9 : 18;
  function onKeyDown(event: KeyboardEvent) {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
    const next = {
      ArrowUp: value + 1,
      ArrowDown: value - 1,
      ArrowRight: value + rtl,
      ArrowLeft: value - rtl,
      PageUp: value + 4,
      PageDown: value - 4,
      Home: min,
      End: max,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(clamp(next));
  }
  return (
    <span
      className="scrub"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value + ' pixels'}
      onKeyDown={onKeyDown}
      onPointerDown={(event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || drag.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, value };
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        const next = clamp(drag.current.value + (event.clientX - drag.current.x) / step);
        if (next !== value) onChange(next);
      }}
      onLostPointerCapture={() => (drag.current = null)}
    >
      {value}px
    </span>
  );
}

/** The variables behind the whole site, written as the CSS they are. */
export function ThemeSource() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => watchTheme(setTheme), []);
  const update = (patch: Partial<typeof theme>) => saveTheme({ ...theme, ...patch });
  return (
    <div className="theme-css" role="group" aria-label="Theme variables">
      <span aria-hidden="true">:root {'{'}</span>
      <div>
        <i>--ui-accent</i>
        <span aria-hidden="true">:</span>
        <AccentPicker value={theme.accent as Accent} onChange={(accent) => update({ accent })} />
        <span aria-hidden="true">;</span>
      </div>
      {(['radius', 'spacing'] as const).map((dimension) => (
        <div key={dimension}>
          <i>{dimension === 'radius' ? '--ui-radius' : '--ui-space-unit'}</i>
          <span aria-hidden="true">:</span>
          <Scrub
            dimension={dimension}
            value={theme[dimension]}
            onChange={(value) => update({ [dimension]: value })}
          />
          <span aria-hidden="true">;</span>
        </div>
      ))}
      <span aria-hidden="true">{'}'}</span>
    </div>
  );
}
