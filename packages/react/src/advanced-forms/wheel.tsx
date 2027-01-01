'use client';
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { wheelBehaviors } from 'formafui/behaviors';
import { styleOptions } from '../essentials/options.js';
import { NativeSelect } from '../native-choice.js';
import { join, type Parts } from '../parts.js';
import type { ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export type WheelProps = ComponentPropsWithRef<'fieldset'> & {
  legend: ReactNode;
  /** For a wheel that the page names already, as with a heading. It is still read out. */
  hideLegend?: boolean | undefined;
  /** `sm` for words on a phone, and `lg` where it is the one thing on the page. */
  size?: ComponentSize | undefined;
  /** A band behind the chosen row. */
  band?: boolean | undefined;
  parts?: Parts<{ legend: 'legend' }> | undefined;
};
type ColumnSelect = Omit<
  ComponentPropsWithRef<'select'>,
  'multiple' | 'size' | 'value' | 'defaultValue'
>;
export type WheelColumnProps = ColumnSelect & {
  /** Names the drum. It is read out, and without JavaScript it stands over the select. */
  label: ReactNode;
  value?: string | number | undefined;
  defaultValue?: string | number | undefined;
  /** Hears every value on the way. `onChange` hears the one at which the drum came to rest. */
  onValueChange?: ((value: string) => void) | undefined;
  /** The first value follows the last one, as with the hours of a day. */
  loop?: boolean | undefined;
  /** Small, beside the chosen value. */
  unit?: ReactNode;
  /** As large as the value and between two drums, such as the colon of a time. */
  sign?: ReactNode;
  /** `className`, `style` and everything else go to the select. */
  parts?: Parts<{ label: 'label'; unit: 'span'; sign: 'span' }> | undefined;
};

/** Drums that are turned by hand: a time, a duration, a day. Each one is a `WheelColumn`. */
export function Wheel({
  legend,
  hideLegend,
  size,
  band,
  parts,
  children,
  ref,
  ...props
}: WheelProps) {
  const root = useBehavior<HTMLFieldSetElement>(wheelBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset {...props} {...styleOptions({ size, band })} data-fui="wheel" ref={root}>
      <legend {...parts?.legend} data-part={hideLegend ? 'sr-label' : undefined}>
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

/** One drum of a `Wheel`, around a native select with its `<option>`s. */
export function WheelColumn({
  label,
  value,
  defaultValue,
  onValueChange,
  loop,
  unit,
  sign,
  parts,
  ...select
}: WheelColumnProps) {
  const own = useRef<HTMLLabelElement>(null);
  const refresh = () =>
    void own.current?.closest('[data-fui="wheel"]')?.dispatchEvent(new Event('fui:refresh'));
  // Before it is painted, so the drum starts as the value changes.
  useLayoutEffect(refresh, [value, label, select.required]);
  return (
    <>
      <label {...join(parts?.label, { ref: own })}>
        {label}{' '}
        <NativeSelect
          {...join(select, {
            onInput({ currentTarget }) {
              onValueChange?.(currentTarget.value);
              // The page can keep the old value, and the drum has to go back to it.
              queueMicrotask(refresh);
            },
            onChange: () => queueMicrotask(refresh),
          } satisfies ColumnSelect)}
          {...styleOptions({ loop })}
          data-fui="select"
          value={value}
          defaultValue={defaultValue}
        />
      </label>
      {unit != null && (
        <span {...parts?.unit} data-part="unit" aria-hidden="true">
          {unit}
        </span>
      )}
      {sign != null && (
        <span {...parts?.sign} data-part="sign" aria-hidden="true">
          {sign}
        </span>
      )}
    </>
  );
}
