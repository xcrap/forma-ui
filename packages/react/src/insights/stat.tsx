import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { ComponentSize, StatusTone } from '../primitives.js';
import { Icon } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';

export interface StatChange {
  /** The difference as people should read it, sign included, such as `+12.4%`. */
  value: ReactNode;
  direction: 'up' | 'down' | 'flat';
  /** Whether the change is welcome. Up is not always good, so nothing is assumed. */
  tone?: StatusTone;
  /** What the figure is compared with, such as `from last week`. */
  period?: ReactNode;
  /** The spoken name of the arrow. Set it when the page is not in English. */
  directionLabel?: string;
}

export type StatProps = Omit<ComponentPropsWithRef<'dl'>, 'children'> & {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  change?: StatChange;
  help?: ReactNode;
  /** Oldest value first. The last point is the current period. */
  trend?: readonly number[];
  trendVariant?: 'line' | 'bars';
  /** Describe the trend in words. Without it, the range and the ends are read out. */
  trendLabel?: string;
  size?: ComponentSize;
  /** `split` places the trend beside the figure instead of below it. */
  layout?: 'stacked' | 'split';
};

const directions = {
  up: ['arrow-up', 'Up'],
  down: ['arrow-down', 'Down'],
  flat: ['minus', 'No change'],
} as const;

export function Stat({
  label,
  value,
  unit,
  change,
  help,
  trend,
  trendVariant,
  trendLabel,
  size,
  layout,
  ...props
}: StatProps) {
  return (
    <dl {...props} {...styleOptions({ size, layout })} data-ui="stat">
      <dt>{label}</dt>
      <dd data-part="value">
        <bdi>{value}</bdi>
        {unit != null && <span data-part="unit">{unit}</span>}
      </dd>
      {change && (
        <dd data-part="change" data-direction={change.direction} data-tone={change.tone}>
          <span data-part="delta">
            <Icon
              name={directions[change.direction][0]}
              label={change.directionLabel ?? directions[change.direction][1]}
            />
            <bdi>{change.value}</bdi>
          </span>
          {change.period != null && <span data-part="period">{change.period}</span>}
        </dd>
      )}
      {help != null && <dd data-part="help">{help}</dd>}
      {trend?.some(Number.isFinite) && (
        <dd data-part="trend" data-variant={trendVariant}>
          <Trend values={trend} bars={trendVariant === 'bars'} label={trendLabel} />
        </dd>
      )}
    </dl>
  );
}

/** Two decimals, or three digits below one: 14 / 3 is read out as 4.67. */
const spoken = (value: number) =>
  Number(Math.abs(value) < 1 ? value.toPrecision(3) : value.toFixed(2));

/** One unit across is one period and one unit up is one unit of the value. The stylesheet turns it upright. */
function Trend({
  values,
  bars,
  label,
}: {
  values: readonly number[];
  bars: boolean;
  label?: string;
}) {
  // Data from elsewhere can hold a null. That period stays empty and the line runs over it.
  const points = [...values.entries()].filter(([, value]) => Number.isFinite(value));
  const amounts = points.map(([, value]) => value);
  const lowest = Math.min(...amounts);
  const highest = Math.max(...amounts);
  // Bars are lengths, so they start at zero. A line only shows its shape.
  const floor = bars ? Math.min(0, lowest) : lowest;
  const range = (bars ? Math.max(0, highest) : highest) - floor;
  // SVG keeps about seven digits. Large values that differ by little are counted from the lowest.
  const base = !bars && range * 1e4 < Math.abs(floor) ? floor : 0;
  const height = (value: number) => Number((value - base).toPrecision(12));
  // A level trend has no range to draw, so it runs through the middle.
  const box = range ? [height(floor), Number(range.toPrecision(12))] : [height(floor) - 0.5, 1];
  // A single period is the current one, and stands at the end.
  const last = values.length - 1;
  const across = bars ? [0, values.length - 0.25] : [last ? 0 : -1, last || 1];
  const end = points.at(-1)!;
  const dot = `M${end[0]} ${height(end[1])}h0`;
  return (
    <svg
      viewBox={[across[0], box[0], across[1], box[1]].join(' ')}
      preserveAspectRatio="none"
      role="img"
      aria-label={
        label ??
        `From ${spoken(amounts[0]!)} to ${spoken(end[1])}, lowest ${spoken(lowest)}, highest ${spoken(highest)}`
      }
    >
      {bars ? (
        points.map(([index, value]) => (
          <rect
            key={index}
            x={index}
            y={value < 0 ? value : undefined}
            width="0.75"
            height={Math.abs(value)}
          />
        ))
      ) : (
        <>
          <polyline
            points={points.map(([index, value]) => index + ',' + height(value)).join(' ')}
          />
          <path data-mark="ring" d={dot} />
          <path data-mark="last" d={dot} />
        </>
      )}
    </svg>
  );
}

export type StatGroupProps = ComponentPropsWithRef<'div'> & {
  label: string;
  /** The most columns in a row. Narrow groups use fewer. Stats need not fill the last row. */
  columns?: 2 | 3 | 4;
};

/** Several stats on one surface. Labels, figures and trends line up across each row. */
export function StatGroup({ label, columns, ...props }: StatGroupProps) {
  return (
    <div
      role="group"
      aria-label={label}
      {...props}
      {...styleOptions({ columns })}
      data-ui="stat-group"
    />
  );
}
