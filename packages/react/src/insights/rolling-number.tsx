'use client';
import { rollingNumberBehaviors } from 'formafui/behaviors';
import { useImperativeHandle, type ComponentPropsWithRef, type ElementType, type Ref } from 'react';
import type { ComponentSize } from '../primitives.js';
import { styleOptions } from '../essentials/options.js';
import { useBehavior, usePageLanguage } from '../use-behavior.js';

/** Words and numbers, and what is left out: `{count} left`, or `{paid && 'Paid'}`. */
export type RollingLine =
  | string
  | number
  | false
  | null
  | undefined
  | readonly (string | number | false | null | undefined)[];

const written = (line: RollingLine) =>
  [line]
    .flat()
    .filter((piece) => piece !== false)
    .join('');

/** The same attributes as in HTML. What has no name there goes along as it is. */
function formatOptions(format: Intl.NumberFormatOptions = {}) {
  const { style, currency, unit, notation, signDisplay, ...others } = format;
  const { minimumFractionDigits: least, maximumFractionDigits: most, ...more } = others;
  const hasDigits = least !== undefined && least === most;
  const rest = hasDigits ? more : others;
  const isCurrency = style === 'currency';
  const isUnit = style === 'unit';
  return {
    style: isCurrency || isUnit ? undefined : style,
    currency: isCurrency ? currency : undefined,
    unit: isUnit ? unit : undefined,
    notation,
    sign: signDisplay,
    digits: hasDigits ? String(least) : undefined,
    format: Object.keys(rest).length ? JSON.stringify(rest) : undefined,
  };
}

interface RollingLooks {
  /** `up` or `down` for every change. Without it the digits go up when the number grows. */
  direction?: 'up' | 'down' | undefined;
  /** `fade` changes in place, where movement would be too much. */
  motion?: 'roll' | 'fade' | undefined;
}

export type RollingNumberProps = Omit<ComponentPropsWithRef<'data'>, 'children' | 'value' | 'ref'> &
  RollingLooks & {
    ref?: Ref<HTMLElement> | undefined;
    /** Without a size it is as large as the text around it. */
    size?: ComponentSize | undefined;
    /** All digits equally wide: for a number that changes all the time, or numbers in a column. */
    tabular?: boolean | undefined;
    /** With `whole` the currency, the decimals and the unit step back. */
    emphasis?: 'whole' | undefined;
  } & (
    | {
        value: number;
        /** `Intl.NumberFormat` options, such as `{ style: 'currency', currency: 'EUR' }`. */
        format?: Intl.NumberFormatOptions | undefined;
        /** The language of the number. Without one it is the `lang` of the page. */
        locale?: string | undefined;
        children?: undefined;
        dateTime?: undefined;
      }
    | {
        /** A text of your own, such as a time. It is written in a `<time>`. */
        children: RollingLine;
        /** The same time for machines. */
        dateTime?: string | undefined;
        value?: undefined;
        format?: undefined;
        /** The language of the text, when it is not that of the page. */
        locale?: string | undefined;
      }
  );

/** A number whose digits roll to its next value. */
export function RollingNumber({
  value,
  format,
  locale,
  size,
  tabular,
  emphasis,
  direction,
  motion,
  children,
  ref,
  ...props
}: RollingNumberProps) {
  const isText = value === undefined;
  const root = useBehavior<HTMLElement>(rollingNumberBehaviors, { structure: isText });
  const language = usePageLanguage(root, locale);
  useImperativeHandle(ref, () => root.current!, [root, isText]);
  const Tag = (isText ? 'time' : 'data') as ElementType;
  return (
    <Tag
      {...props}
      {...styleOptions({
        size,
        tabular,
        emphasis,
        direction,
        motion: motion === 'roll' ? undefined : motion,
        ...formatOptions(format),
        locale: isText ? locale : language,
      })}
      ref={root}
      value={value}
      data-fui="rolling-number"
      suppressHydrationWarning
    >
      {isText
        ? written(children)
        : new Intl.NumberFormat(language, format).format(value).replace('-', '\u2212')}
    </Tag>
  );
}

export type RollingTextProps = Omit<ComponentPropsWithRef<'span'>, 'children'> &
  RollingLooks & { children?: RollingLine };

/** A short line that rolls to its next text. */
export function RollingText({ children, direction, motion, ref, ...props }: RollingTextProps) {
  const root = useBehavior<HTMLSpanElement>(rollingNumberBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <span
      {...props}
      {...styleOptions({ direction, motion: motion === 'roll' ? undefined : motion })}
      ref={root}
      data-fui="rolling-text"
    >
      {written(children)}
    </span>
  );
}
