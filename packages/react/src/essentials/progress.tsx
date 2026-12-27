import { useId, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { join, type Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { styleOptions } from './options.js';

export type ProgressProps = Omit<ComponentPropsWithRef<'progress'>, 'children'> & {
  tone?: Tone | undefined;
  size?: ComponentSize | undefined;
  /** The same value as a ring. */
  layout?: 'bar' | 'ring' | undefined;
  /** Cut a bar into as many pieces as the work has parts. */
  steps?: number | undefined;
  /** What it is about, over the bar or beside the ring. It also names the bar. */
  label?: ReactNode;
  /** Print the percentage. */
  showValue?: boolean | undefined;
  /** Other words for the value, such as “2 of 5 files”. */
  valueText?: ReactNode;
  /** With a `label` or a value, `bar` is the bar itself. */
  parts?: Parts<{ label: 'span'; value: 'span'; bar: 'progress' }> | undefined;
};

/** Leave out `value` while nobody knows how long it takes. */
export function Progress({
  tone,
  size,
  layout,
  steps,
  label,
  showValue,
  valueText,
  parts,
  className,
  style,
  ...props
}: ProgressProps) {
  const labelId = useId();
  // Nothing of nothing, such as a list that is still empty, is no share at all.
  const done = Number(props.value) / Number(props.max ?? 1) || 0;
  const share = props.value == null ? undefined : Math.min(1, Math.max(0, done));
  const ring = layout === 'ring';
  const grouped = label != null || showValue || valueText != null;
  const own = {
    ...(ring && share !== undefined && { '--fui-progress-value': share }),
    ...(steps && { '--fui-progress-steps': steps }),
  } as CSSProperties;
  const bar = (
    <progress
      {...(label != null && !props['aria-label'] && { 'aria-labelledby': labelId })}
      {...join(parts?.bar, {
        ...props,
        className: grouped ? undefined : className,
        style: grouped ? own : { ...own, ...style },
      })}
      {...styleOptions({ tone, size, layout: ring ? layout : undefined, steps })}
      data-fui="progress"
    />
  );
  if (!grouped) return bar;
  return (
    <div className={className} style={style} data-fui="progress-group">
      {label != null && (
        <span {...parts?.label} id={labelId} data-part="label">
          {label}
        </span>
      )}
      {(showValue || valueText != null) && share !== undefined && (
        <span {...parts?.value} data-part="value" aria-hidden={valueText == null || undefined}>
          {valueText ?? Math.round(share * 100) + '%'}
        </span>
      )}
      {bar}
    </div>
  );
}
