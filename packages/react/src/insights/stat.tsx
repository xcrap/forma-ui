'use client';
import {
  useId,
  type ComponentPropsWithRef,
  type ElementType,
  type MouseEventHandler,
  type ReactNode,
} from 'react';
import { join, type Parts } from '../parts.js';
import { Progress, type ComponentSize, type StatusTone, type Tone } from '../primitives.js';
import { useNumber } from '../language.js';
import { useWords } from '../words.js';
import { Icon } from '../essentials.js';
import { styleOptions } from '../essentials/options.js';

export interface StatChange {
  /** The difference as people should read it, sign included, such as `+12.4%`. */
  value: ReactNode;
  direction: 'up' | 'down' | 'flat';
  /** Whether the change is welcome. Up is not always good, so nothing is assumed. */
  tone?: StatusTone | undefined;
  /** What the figure is compared with, such as `from last week`. */
  period?: ReactNode;
  /** The spoken name of the arrow. Set it when the page is not in English. */
  directionLabel?: string | undefined;
}

export interface StatTarget {
  value: number;
  max: number;
  /** The goal in words, such as `62% of 20,000`. */
  label: ReactNode;
  tone?: Tone | undefined;
}

export type StatProps = Omit<ComponentPropsWithRef<'dl'>, 'children' | 'onClick'> & {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  change?: StatChange | undefined;
  help?: ReactNode;
  /** What it counts, on a quiet ground before the label. */
  icon?: ReactNode;
  iconTone?: Tone | undefined;
  /** Makes the whole stat a link. */
  href?: string | undefined;
  /** Makes the whole stat a button. With `href` it runs before the link is followed. */
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  /** The figure whose rows a list shows now. A link says `aria-current`, a button `aria-pressed`. */
  selected?: boolean | undefined;
  /** How far the figure is from its goal, as a thin bar over the words. */
  target?: StatTarget | undefined;
  /** Colors the figure and its trend, for one that needs attention. */
  tone?: Tone | undefined;
  /** `outline` gives a stat that stands alone a surface of its own. */
  appearance?: 'plain' | 'outline' | undefined;
  /** Oldest value first. The last point is the current period. */
  trend?: readonly number[] | undefined;
  trendVariant?: 'line' | 'bars' | undefined;
  /** Describe the trend in words. Without it, the range and the ends are read out. */
  trendLabel?: string | undefined;
  size?: ComponentSize | undefined;
  /** `split` places the trend beside the figure instead of below it. */
  layout?: 'stacked' | 'split' | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  parts?:
    | Parts<{
        label: 'dt';
        icon: 'span';
        link: 'a';
        value: 'dd';
        unit: 'span';
        change: 'dd';
        delta: 'span';
        period: 'span';
        help: 'dd';
        target: 'dd';
        trend: 'dd';
      }>
    | undefined;
};

const arrows = { up: 'arrow-up', down: 'arrow-down', flat: 'minus' } as const;

export function Stat({
  label,
  value,
  unit,
  change,
  help,
  icon,
  iconTone,
  href,
  onClick,
  selected,
  target,
  tone,
  appearance,
  trend,
  trendVariant,
  trendLabel,
  size,
  layout,
  linkAs: Link = 'a',
  parts,
  ...props
}: StatProps) {
  const say = useWords('stat');
  const ownId = useId();
  const valueId = parts?.value?.id ?? ownId;
  const pressable = Boolean(href) || onClick !== undefined;
  const link = join(parts?.link, {
    onClick,
    'aria-describedby': valueId,
    'data-part': 'link',
    children: label,
  });
  return (
    <dl {...props} {...styleOptions({ size, layout, tone, appearance })} data-fui="stat">
      <dt {...parts?.label}>
        {icon != null && (
          <span {...parts?.icon} data-part="icon" data-tone={iconTone} aria-hidden="true">
            {icon}
          </span>
        )}
        {href ? (
          <Link {...link} href={href} aria-current={selected ? 'true' : undefined} />
        ) : pressable ? (
          <button type="button" {...link} aria-pressed={selected} />
        ) : (
          label
        )}
      </dt>
      <dd {...parts?.value} id={pressable ? valueId : parts?.value?.id} data-part="value">
        <bdi>{value}</bdi>
        {unit != null && (
          <span {...parts?.unit} data-part="unit">
            {unit}
          </span>
        )}
      </dd>
      {change && (
        <dd
          {...parts?.change}
          data-part="change"
          data-direction={change.direction}
          data-tone={change.tone}
        >
          <span {...parts?.delta} data-part="delta">
            <Icon
              name={arrows[change.direction]}
              label={change.directionLabel ?? say(`${change.direction}Label`)}
            />
            <bdi>{change.value}</bdi>
          </span>
          {change.period != null && (
            <span {...parts?.period} data-part="period">
              {change.period}
            </span>
          )}
        </dd>
      )}
      {help != null && (
        <dd {...parts?.help} data-part="help">
          {help}
        </dd>
      )}
      {target && (
        <dd {...parts?.target} data-part="target">
          <Progress value={target.value} max={target.max} tone={target.tone} aria-hidden="true" />
          <span>{target.label}</span>
        </dd>
      )}
      {trend?.some(Number.isFinite) && (
        <dd {...parts?.trend} data-part="trend" data-variant={trendVariant}>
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
  label?: string | undefined;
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
  const say = useWords('stat');
  const written = useNumber();
  return (
    <svg
      viewBox={[across[0], box[0], across[1], box[1]].join(' ')}
      preserveAspectRatio="none"
      role="img"
      aria-label={
        label ??
        say('trendLabel', {
          first: written(spoken(amounts[0]!)),
          last: written(spoken(end[1])),
          lowest: written(spoken(lowest)),
          highest: written(spoken(highest)),
        })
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
          <path data-mark="last" d={dot} />
        </>
      )}
    </svg>
  );
}

export type StatGroupProps = ComponentPropsWithRef<'div'> & {
  label: string;
  /** The most columns in a row. Narrow groups use fewer. Stats need not fill the last row. */
  columns?: 2 | 3 | 4 | undefined;
  /** `framed` puts one frame around the group, with lines between the stats. */
  appearance?: 'plain' | 'framed' | undefined;
};

/** Several stats on one surface. Labels, figures and trends line up across each row. */
export function StatGroup({ label, columns, appearance, ...props }: StatGroupProps) {
  return (
    <div
      role="group"
      aria-label={label}
      {...props}
      {...styleOptions({ columns, appearance })}
      data-fui="stat-group"
    />
  );
}
