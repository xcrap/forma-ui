import { useId, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import type { ComponentSize, Tone } from '../primitives.js';
import { styleOptions } from '../essentials/options.js';

export interface MeterPart {
  label: string;
  value: number;
  /** The amount as people should read it, such as `24.1 GB`. */
  text?: ReactNode;
}

interface MeterRange {
  value?: number | undefined;
  /** Below `low` and above `high` the amount leaves its comfortable range. */
  low?: number | undefined;
  high?: number | undefined;
  /** Where a good value lies. It decides which side of `low` and `high` is the bad one. */
  optimum?: number | undefined;
  /** A fixed tone, for a range without thresholds. */
  tone?: Tone | undefined;
  /** `upright` is as small as an icon. Its label and its value are read out and not shown. */
  variant?: 'bar' | 'ring' | 'upright' | undefined;
  parts?: undefined;
}

/** The parts give the bar its colors, so there is no tone, no threshold and no ring to set. */
type MeterParts = { [Key in Exclude<keyof MeterRange, 'value' | 'parts'>]?: undefined } & {
  /** What the amount is made of. Four parts have a color each; group the rest in a fifth. */
  parts: readonly MeterPart[];
  /** The whole amount. Defaults to the sum of the parts. */
  value?: number | undefined;
};

export type MeterProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: ReactNode;
  min?: number | undefined;
  max?: number | undefined;
  /** The amount in words. Defaults to a percentage, which stands in a ring when this is long. */
  valueText?: string | undefined;
  help?: ReactNode;
  size?: ComponentSize | undefined;
  /** A line on the bar, where the amount should be. Say in `help` what it stands for. */
  target?: number | undefined;
} & (MeterRange | MeterParts);

const round = (value: number) => Number(value.toFixed(2));
const series = (index: number) => (index < 4 ? index : undefined);

export function Meter({
  label,
  value,
  min = 0,
  max = 100,
  low = min,
  high = max,
  optimum = (min + max) / 2,
  valueText,
  help,
  size,
  tone,
  variant,
  parts,
  target,
  id,
  style,
  ...props
}: MeterProps) {
  const generated = useId();
  const meter = (id ?? generated) + '-meter';
  const sum = parts?.reduce((total, part) => total + part.value, 0);
  // Decimals add up with a tail, such as 0.30000000000000004.
  const amount = value ?? Number((sum ?? min).toPrecision(12));
  const share = (part: number) => (max > min ? round((part / (max - min)) * 100) : 0);
  const fill = Math.max(0, Math.min(100, share(amount - min)));
  // The bar ends at its range. The text says how far the amount went over it.
  const percent = Math.round(share(amount - min)) + '%';
  const text = valueText ?? percent;
  const ring = variant === 'ring' && !parts;
  const drawn = ring || (variant === 'upright' && !parts);
  const beside = ring && text.length > (size === 'sm' ? 4 : 5);
  return (
    <div
      {...props}
      {...styleOptions({ size, tone, variant: parts ? 'segmented' : drawn && variant })}
      {...styleOptions({ level: drawn && levelOf(amount, low, high, optimum) })}
      id={id}
      style={drawn ? ({ ...style, '--fui-meter-fill': fill } as CSSProperties) : style}
      data-fui="meter"
    >
      <label htmlFor={meter}>{label}</label>
      {(ring || !drawn) && <span data-part="value">{beside ? percent : text}</span>}
      {beside && <span data-part="amount">{text}</span>}
      <meter
        id={meter}
        min={min}
        max={max}
        low={low === min ? undefined : low}
        high={high === max ? undefined : high}
        optimum={optimum === (min + max) / 2 ? undefined : optimum}
        value={amount}
        aria-valuetext={text}
        aria-describedby={help != null ? meter + '-help' : undefined}
      />
      {target !== undefined && !drawn && (
        <span
          data-part="target"
          style={{ '--fui-meter-target': share(target - min) } as CSSProperties}
          aria-hidden="true"
        />
      )}
      {ring && (
        <svg data-part="ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" />
          <circle cx="18" cy="18" r="16" pathLength="100" />
        </svg>
      )}
      {parts && (
        <>
          <div data-part="bar" aria-hidden="true">
            {parts.map(
              (part, index) =>
                part.value > 0 && (
                  <span
                    key={index}
                    data-series={series(index)}
                    style={{ inlineSize: share(part.value) + '%' }}
                  />
                ),
            )}
          </div>
          <ul role="list" data-part="legend">
            {parts.map((part, index) => (
              <li key={index} data-series={series(index)}>
                {part.label} <b>{part.text ?? part.value}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {help != null && (
        <small data-part="help" id={meter + '-help'}>
          {help}
        </small>
      )}
    </div>
  );
}

/** The browser colors a bar by the same rules; a ring is drawn by hand and has to be told. */
function levelOf(value: number, low: number, high: number, optimum: number) {
  if (optimum < low) return value <= low ? undefined : value <= high ? 'warning' : 'danger';
  if (optimum > high) return value >= high ? undefined : value >= low ? 'warning' : 'danger';
  return value < low || value > high ? 'warning' : undefined;
}
