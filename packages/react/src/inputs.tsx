'use client';

import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  buttonGroupBehaviors,
  numberInputBehaviors,
  passwordInputBehaviors,
  ratingBehaviors,
  segmentedBehaviors,
} from 'formafui/behaviors';
import { Icon } from './essentials.js';
import { choiceState, reportValue, textOf, useRadioName } from './choice.js';
import { styleOptions, takeLooks, type FieldLooks } from './essentials/options.js';
import { useNumber } from './language.js';
import { NativeBox } from './native-choice.js';
import type { ComponentSize, Tone } from './primitives.js';
import { join, type Parts } from './parts.js';
import { useBehavior } from './use-behavior.js';
import { useWords } from './words.js';

type FieldsetProps = Omit<ComponentPropsWithRef<'fieldset'>, 'children' | 'defaultValue'>;
type FieldInputProps = Omit<
  ComponentPropsWithRef<'input'>,
  'children' | 'prefix' | 'size' | 'type'
> &
  FieldLooks;

export interface SegmentedOption<Value extends string = string> {
  value: Value;
  label: string;
  icon?: ReactNode;
  /** A number after the label, such as how many there are. */
  count?: ReactNode;
  disabled?: boolean | undefined;
}

type SegmentValue<Value extends string> = {
  value?: Value | undefined;
  defaultValue?: Value | undefined;
  onValueChange?: ((value: Value) => void) | undefined;
};

export type SegmentedProps<
  Value extends string = string,
  Clearable extends boolean = false,
> = FieldsetProps & {
  /** Leave it out only inside a FormField, which brings its own label. */
  legend?: ReactNode;
  /** Keep the legend for assistive technology only. */
  hideLegend?: boolean | undefined;
  /** Two to five short choices, or more of them with the `ghost` appearance. */
  options: readonly SegmentedOption<Value>[];
  /** The form field. Without it the choice stays out of the submitted data. */
  name?: string | undefined;
  size?: ComponentSize | undefined;
  /** What the choice means. */
  tone?: Tone | undefined;
  /**
   * `solid` fills the choice, `outline` draws a frame instead of a well. `ghost` has neither, and
   * goes on in the next line where the options do not fit.
   */
  appearance?: 'soft' | 'solid' | 'outline' | 'ghost' | undefined;
  /** Show the icons alone. The labels still name the choices. */
  iconOnly?: boolean | undefined;
  fullWidth?: boolean | undefined;
  required?: boolean | undefined;
  parts?:
    | Parts<{
        legend: 'legend';
        track: 'div';
        option: 'label';
        input: 'input';
        label: 'span';
        count: 'span';
      }>
    | undefined;
} & (Clearable extends true
    ? /** Press the selected option again to clear it. An empty string means no choice. */
      { clearable: true } & SegmentValue<Value | ''>
    : { clearable?: false | undefined } & SegmentValue<Value>);

/** One choice among a few, always in view. Native radios, so it submits and resets with its form. */
export function Segmented<Value extends string = string>({
  legend,
  hideLegend,
  options,
  name,
  clearable,
  value,
  defaultValue,
  onValueChange,
  size,
  tone,
  appearance,
  iconOnly,
  fullWidth,
  required,
  form,
  parts,
  ref,
  ...props
}: SegmentedProps<Value, boolean>) {
  const radioName = useRadioName(name);
  const root = useBehavior<HTMLFieldSetElement>(segmentedBehaviors, {
    refresh: true,
    structure: clearable && JSON.stringify(options.map((option) => option.value)),
    event: clearable ? 'fui:before-segment-change' : undefined,
    onEvent(event) {
      if (value !== undefined) event.preventDefault();
      if (clearable) onValueChange?.(event.detail.value as Value | '');
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset
      {...props}
      {...styleOptions({
        size,
        tone,
        appearance,
        clearable,
        'icon-only': iconOnly,
        'full-width': fullWidth,
      })}
      data-fui="segmented"
      ref={root}
    >
      {legend != null && (
        <legend {...parts?.legend} data-part={hideLegend ? 'sr-label' : undefined}>
          {legend}
        </legend>
      )}
      <div {...parts?.track} data-part="track">
        {options.map((option) => {
          const choice = (
            <label {...parts?.option} key={option.value}>
              <NativeBox
                {...join(parts?.input, { onChange: () => onValueChange?.(option.value) })}
                type="radio"
                name={radioName}
                form={form}
                value={option.value}
                {...choiceState(option.value, value, defaultValue)}
                disabled={option.disabled}
                required={required}
                aria-label={iconOnly ? option.label : undefined}
              />
              {option.icon}
              {!iconOnly && <span {...parts?.label}>{option.label}</span>}
              {option.count != null && (
                <span {...parts?.count} data-part="count">
                  {option.count}
                </span>
              )}
            </label>
          );
          return clearable ? <span key={option.value}>{choice}</span> : choice;
        })}
      </div>
    </fieldset>
  );
}

export type NumberInputProps = Omit<FieldInputProps, 'value'> & {
  /** `null` is an empty field. */
  value?: FieldInputProps['value'] | null | undefined;
  /** The number, or `null` while the field holds none. */
  onValueChange?: ((value: number | null) => void) | undefined;
  /** `split` puts a button on either side of a centered value. */
  layout?: 'end' | 'split' | undefined;
  prefix?: ReactNode;
  suffix?: ReactNode;
  incrementLabel?: string | undefined;
  decrementLabel?: string | undefined;
  /** The `children` of the two buttons replace their signs. */
  parts?:
    | Parts<{ addon: 'span'; decrement: 'button'; increment: 'button' }, 'decrement' | 'increment'>
    | undefined;
};

/** A native number input with buttons. Everything except `className` and `style` goes to the input. */
export function NumberInput({
  layout,
  prefix,
  suffix,
  incrementLabel,
  decrementLabel,
  value,
  onChange,
  onValueChange,
  parts,
  className,
  style,
  ...props
}: NumberInputProps) {
  const say = useWords('number-input');
  const [looks, input] = takeLooks(props);
  const root = useBehavior<HTMLDivElement>(numberInputBehaviors, { refresh: true });
  return (
    <div
      {...looks}
      {...styleOptions({ layout })}
      className={className}
      style={style}
      data-fui="number-input"
      ref={root}
    >
      {prefix != null && (
        <span {...parts?.addon} data-part="addon">
          {prefix}
        </span>
      )}
      <input
        {...input}
        {...(value !== undefined && { value: value ?? '' })}
        onChange={reportValue(onChange, onValueChange, ({ value, valueAsNumber }) =>
          value === '' ? null : valueAsNumber,
        )}
        type="number"
      />
      {suffix != null && (
        <span {...parts?.addon} data-part="addon">
          {suffix}
        </span>
      )}
      <button
        {...parts?.decrement}
        type="button"
        data-part="decrement"
        tabIndex={-1}
        aria-label={decrementLabel ?? say('decrementLabel')}
      >
        {parts?.decrement?.children ?? <Icon name="minus" />}
      </button>
      <button
        {...parts?.increment}
        type="button"
        data-part="increment"
        tabIndex={-1}
        aria-label={incrementLabel ?? say('incrementLabel')}
      >
        {parts?.increment?.children ?? <Icon name="plus" />}
      </button>
    </div>
  );
}

export interface PasswordRequirement {
  label: string;
  /** The source of a regular expression that the password has to match. Compiled with the `u` flag. */
  pattern: string;
}

export type PasswordInputProps = Omit<FieldInputProps, 'fullWidth'> & {
  onValueChange?: ((value: string) => void) | undefined;
  revealLabel?: string | undefined;
  /** Shown inside the field while caps lock is on. */
  capsLockLabel?: string | undefined;
  /** A checklist that ticks itself off, with a bar that fills along. */
  requirements?: readonly PasswordRequirement[] | undefined;
  /** Names the bar. */
  requirementsLabel?: string | undefined;
  /** Read after each requirement, in place of `Met` and `Not met`. */
  metLabel?: string | undefined;
  unmetLabel?: string | undefined;
  /** `requirement` is every line of the checklist, and `meter` the bar over it. */
  parts?:
    | Parts<{
        control: 'div';
        reveal: 'button';
        meter: 'meter';
        requirements: 'ul';
        requirement: 'li';
      }>
    | undefined;
};

/** A password field that can show itself. Everything except `className` and `style` goes to the input. */
export function PasswordInput({
  revealLabel,
  capsLockLabel,
  requirements,
  requirementsLabel,
  metLabel,
  unmetLabel,
  onChange,
  onValueChange,
  parts,
  className,
  style,
  id,
  'aria-describedby': describedBy,
  ...props
}: PasswordInputProps) {
  const say = useWords('password-input');
  const [looks, input] = takeLooks(props);
  // The input's type belongs to React here, or its next render would hide the password again.
  const [revealed, setRevealed] = useState(false);
  const root = useBehavior<HTMLDivElement>(passwordInputBehaviors, {
    event: 'fui:reveal',
    onEvent: (event) => setRevealed(event.detail.revealed),
    refresh: true,
  });
  const generated = useId();
  const inputId = id ?? generated;
  const listId = inputId + '-requirements';
  const described = [describedBy, requirements && listId].filter(Boolean).join(' ');
  return (
    <div {...looks} className={className} style={style} data-fui="password-input" ref={root}>
      <div {...parts?.control} data-part="control">
        <input
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...input}
          onChange={reportValue(onChange, onValueChange, textOf)}
          id={inputId}
          type={revealed ? 'text' : 'password'}
          aria-describedby={described || undefined}
        />
        {capsLockLabel && (
          <span data-part="caps-lock" role="status">
            <span hidden>{capsLockLabel}</span>
          </span>
        )}
        <button
          {...parts?.reveal}
          type="button"
          data-part="reveal"
          aria-label={revealLabel ?? say('revealLabel')}
          aria-pressed={revealed}
          aria-controls={inputId}
        >
          <Icon name="eye" />
          <Icon name="eye-off" />
        </button>
      </div>
      {requirements && (
        <>
          <meter
            {...parts?.meter}
            min={0}
            max={requirements.length}
            value={0}
            aria-label={requirementsLabel ?? say('requirementsLabel')}
          />
          <ul
            role="list"
            {...parts?.requirements}
            id={listId}
            data-part="requirements"
            data-met-label={metLabel}
            data-unmet-label={unmetLabel}
          >
            {requirements.map((requirement) => (
              <li
                {...parts?.requirement}
                key={requirement.label}
                data-pattern={requirement.pattern}
              >
                <span>{requirement.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export type RatingProps = FieldsetProps & {
  legend: ReactNode;
  /** Keep the legend for assistive technology only. */
  hideLegend?: boolean | undefined;
  /** The form field. Without it the choice stays out of the submitted data. */
  name?: string | undefined;
  /** Whole stars from 1 to 5. Zero is an empty rating. */
  value?: number | undefined;
  defaultValue?: number | undefined;
  onValueChange?: ((value: number) => void) | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  /** How many stars there are. */
  max?: number | undefined;
  /** Shows the rating and submits it, but takes no new one. */
  readOnly?: boolean | undefined;
  /** The name of each star, from one to the last. */
  labels?: readonly string[] | undefined;
  /** The name of the empty choice that clears the rating. A required rating has none. */
  clearLabel?: string | false | undefined;
  required?: boolean | undefined;
  /** `star` is the label around every radio. */
  parts?: Parts<{ legend: 'legend'; stars: 'div'; star: 'label'; clear: 'label' }> | undefined;
};

/** Native radios drawn as stars. */
export function Rating({
  legend,
  hideLegend,
  name,
  value,
  defaultValue,
  onValueChange,
  size,
  tone,
  max = 5,
  readOnly,
  labels,
  required,
  clearLabel,
  parts,
  form,
  ref,
  ...props
}: RatingProps) {
  const say = useWords('rating');
  const names =
    labels ?? Array.from({ length: max }, (_, index) => say('starLabel', { count: index + 1 }));
  const empty = clearLabel ?? (!required && say('clearLabel'));
  const root = useBehavior<HTMLFieldSetElement>(ratingBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const field = { type: 'radio', name: useRadioName(name), form, required } as const;
  const shown = value ?? defaultValue ?? 0;
  // Without a value from the page, only the stars know which one somebody has chosen since.
  useLayoutEffect(() => {
    const stars = root.current!.querySelectorAll('input');
    const lock = () => {
      for (const star of stars) star.disabled = Boolean(readOnly && !star.checked);
    };
    lock();
    // The first rating comes back after the event.
    const reset = () => setTimeout(lock);
    const owner = stars[0]?.form;
    owner?.addEventListener('reset', reset);
    return () => owner?.removeEventListener('reset', reset);
  });
  return (
    <fieldset
      {...props}
      {...styleOptions({ size, tone, readonly: readOnly })}
      data-fui="rating"
      ref={root}
    >
      <legend {...parts?.legend} data-part={hideLegend ? 'sr-label' : undefined}>
        {legend}
      </legend>
      <div {...parts?.stars} data-part="stars">
        {names.map((label, index) => (
          <label {...parts?.star} key={index}>
            <NativeBox
              {...field}
              value={index + 1}
              {...choiceState(index + 1, value, defaultValue)}
              // Only the one that is chosen can be reached, so there is nothing to change to.
              disabled={readOnly && index + 1 !== shown}
              onChange={() => onValueChange?.(index + 1)}
            />
            <span>{label}</span>
          </label>
        ))}
        {empty !== false && !readOnly && (
          <label {...parts?.clear} data-part="clear">
            <NativeBox
              {...field}
              value=""
              {...choiceState(0, value, defaultValue)}
              onChange={() => onValueChange?.(0)}
            />
            <span>{empty}</span>
          </label>
        )}
      </div>
    </fieldset>
  );
}

export type RatingValueProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** From 0 to `max`. The stars round to the nearest half. */
  value: number;
  max?: number | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  /** By default the score to one decimal, as in `4.6 out of 5 stars`. */
  label?: string | undefined;
};

/** A score to read. The stars are a picture, so the label carries the figure. */
export function RatingValue({
  value,
  max = 5,
  size,
  tone,
  label,
  style,
  ...props
}: RatingValueProps) {
  const say = useWords('rating');
  const written = useNumber();
  // An average of no ratings is NaN.
  const score = Math.min(max, Math.max(0, value || 0));
  const half = Math.round(score * 2) / 2;
  return (
    <span
      {...props}
      {...styleOptions({ size, tone, value: half })}
      style={
        max === 5
          ? style
          : ({ '--fui-rating-max': max, '--fui-rating-value': half, ...style } as CSSProperties)
      }
      role="img"
      aria-label={
        label ??
        say('scoreLabel', { value: written(Math.round(score * 10) / 10), max: written(max) })
      }
      data-fui="rating"
    />
  );
}

export type ButtonGroupProps = ComponentPropsWithRef<'div'> & {
  /** Names the group for assistive technology. */
  label: string;
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** One size for every member that has none of its own. */
  size?: ComponentSize | undefined;
  /** As wide as its container. Members share the room, and icon buttons stay square. */
  fullWidth?: boolean | undefined;
};

/** Joins Buttons, Toggles and Dropdowns that act on the same thing. */
export function ButtonGroup({
  label,
  orientation,
  size,
  fullWidth,
  role = 'group',
  ref,
  ...props
}: ButtonGroupProps) {
  const root = useBehavior<HTMLDivElement>(buttonGroupBehaviors, { structure: orientation });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <div
      {...props}
      {...styleOptions({ orientation, size, 'full-width': fullWidth })}
      ref={root}
      role={role}
      aria-label={label}
      data-fui="button-group"
    />
  );
}
