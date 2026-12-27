'use client';
import { dialBehaviors } from 'formafui/behaviors';
import { dialText } from 'formafui/hydrated';
import {
  useId,
  useImperativeHandle,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { styleOptions } from '../essentials/options.js';
import type { Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useBehavior, usePageLanguage } from '../use-behavior.js';
import { formatOptions } from './format-options.js';
import { levelOf } from './level.js';

export type DialProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** What is measured. It stands under the number, and names the dial. */
  label: ReactNode;
  /** Only read out, where the page has the name above the dial already. */
  hideLabel?: boolean | undefined;
  value: number;
  min?: number | undefined;
  max?: number | undefined;
  /** Below `low` and above `high` the value leaves its comfortable range. */
  low?: number | undefined;
  high?: number | undefined;
  /** Where a good value lies. It decides which side of `low` and `high` is the bad one. */
  optimum?: number | undefined;
  /** What the number counts, such as `Mbps` or `%`. It stands under the number. */
  unit?: string | undefined;
  /** `Intl.NumberFormat` options, such as `{ minimumFractionDigits: 1 }`. */
  format?: Intl.NumberFormatOptions | undefined;
  /** The language of the numbers. Without one it is the `lang` of the page. */
  locale?: string | undefined;
  /** The value in words, for a screen reader. Defaults to the number and its unit. */
  valueText?: string | undefined;
  help?: ReactNode;
  /** How many parts the scale has. Each of their ends gets its number. */
  scale?: number | undefined;
  /** How much of a circle the ring is. */
  sweep?: 'three-quarters' | 'full' | 'half' | undefined;
  /** What the ring is made of. `fine` has more and thinner ticks, `line` has none. */
  face?: 'ticks' | 'fine' | 'line' | undefined;
  size?: ComponentSize | undefined;
  /** A fixed tone for the ring and the needle, for a range without thresholds. */
  tone?: Tone | undefined;
  parts?:
    | Parts<{
        label: 'label';
        value: 'span';
        number: 'b';
        meter: 'meter';
        help: 'small';
      }>
    | undefined;
};

/** A round gauge for a value that changes while somebody watches. */
export function Dial({
  label,
  hideLabel,
  value,
  min = 0,
  max = 100,
  low = min,
  high = max,
  optimum = (min + max) / 2,
  unit,
  format,
  locale,
  valueText,
  help,
  scale,
  sweep,
  face,
  size,
  tone,
  parts,
  id,
  style,
  ref,
  ...props
}: DialProps) {
  const root = useBehavior<HTMLDivElement>(dialBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const language = usePageLanguage(root, locale);
  const generated = useId();
  const meter = (id ?? generated) + '-meter';
  const numbers = new Intl.NumberFormat(language, format);
  // Like the browser: the level is that of a value in the range, and what is not a number is 0.
  const inRange = (number: number) => Math.max(min, Math.min(number, max));
  const amount = Number.isFinite(value) ? value : inRange(0);
  const { text, marks, chars } = dialText(numbers, { value: amount, min, max }, scale);
  const share = max > min ? (inRange(amount) - min) / (max - min) : 0;
  return (
    <div
      {...props}
      {...styleOptions({
        size,
        tone,
        scale: scale || undefined,
        sweep: sweep === 'three-quarters' ? undefined : sweep,
        face: face === 'ticks' ? undefined : face,
        level: levelOf(inRange(amount), low, high, optimum),
        ...formatOptions(format),
        locale: language,
      })}
      ref={root}
      id={id}
      style={
        {
          ...style,
          '--_place': Number(share.toFixed(4)),
          '--_chars': chars,
        } as CSSProperties
      }
      data-fui="dial"
    >
      <span data-part="face" aria-hidden="true" style={{ '--_parts': scale } as CSSProperties}>
        {/* The ticks that are not lit, and those that are. */}
        {[0, 1].map((ring) => (
          <svg key={ring}>
            <circle />
            <circle />
          </svg>
        ))}
        <i />
        {marks.map((mark, index) => (
          <span key={index} style={{ '--_p': index / scale! } as CSSProperties}>
            {mark}
          </span>
        ))}
      </span>
      <label {...parts?.label} htmlFor={meter} data-part={hideLabel ? 'sr-label' : undefined}>
        {label}
      </label>
      <span {...parts?.value} data-part="value">
        <b {...parts?.number}>{text}</b>
        {unit && ' ' + unit}
      </span>
      <meter
        {...parts?.meter}
        id={meter}
        min={min}
        max={max}
        low={low === min ? undefined : low}
        high={high === max ? undefined : high}
        optimum={optimum === (min + max) / 2 ? undefined : optimum}
        value={amount}
        aria-valuetext={valueText ?? [text, unit].filter(Boolean).join(' ')}
        aria-describedby={help != null ? meter + '-help' : undefined}
      />
      {help != null && (
        <small {...parts?.help} data-part="help" id={meter + '-help'}>
          {help}
        </small>
      )}
    </div>
  );
}
