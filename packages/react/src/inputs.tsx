'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import {
  numberInputBehaviors,
  passwordInputBehaviors,
  ratingBehaviors,
  segmentedBehaviors,
} from '@forma-ui/core/behaviors';
import { Icon } from './essentials.js';
import { styleOptions } from './essentials/options.js';
import type { ComponentSize, ControlSizeProps } from './primitives.js';
import { useBehavior } from './use-behavior.js';

type FieldsetProps = Omit<ComponentPropsWithRef<'fieldset'>, 'children' | 'defaultValue'>;
type FieldInputProps = Omit<
  ComponentPropsWithRef<'input'>,
  'children' | 'prefix' | 'size' | 'type'
> &
  ControlSizeProps;

/**
 * Radios form one group through a shared name. Without one from the application they get a name
 * that means nothing outside the page, so it is left out of the form's data.
 */
function useRadioName(name?: string) {
  const generated = useId();
  useEffect(() => {
    if (name !== undefined) return;
    const omit = (event: FormDataEvent) => event.formData.delete(generated);
    document.addEventListener('formdata', omit, true);
    return () => document.removeEventListener('formdata', omit, true);
  }, [name, generated]);
  return name ?? generated;
}

export interface SegmentedOption {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export type SegmentedProps = FieldsetProps & {
  legend: ReactNode;
  /** Keep the legend for assistive technology only. */
  hideLegend?: boolean;
  /** Two to five short choices. */
  options: readonly SegmentedOption[];
  /** The form field. Without it the choice stays out of the submitted data. */
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  size?: ComponentSize;
  /** Show the icons alone. The labels still name the choices. */
  iconOnly?: boolean;
  fullWidth?: boolean;
  required?: boolean;
};

/** One choice among a few, always in view. Native radios, so it submits and resets with its form. */
export function Segmented({
  legend,
  hideLegend,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  size,
  iconOnly,
  fullWidth,
  required,
  form,
  ref,
  ...props
}: SegmentedProps) {
  const radioName = useRadioName(name);
  const root = useBehavior<HTMLFieldSetElement>(segmentedBehaviors, { refresh: true });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset
      {...props}
      {...styleOptions({ size, 'icon-only': iconOnly, 'full-width': fullWidth })}
      data-ui="segmented"
      ref={root}
    >
      <legend data-part={hideLegend ? 'sr-label' : undefined}>{legend}</legend>
      <div data-part="track">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={radioName}
              form={form}
              value={option.value}
              {...choiceState(option.value, value, defaultValue)}
              onChange={() => onValueChange?.(option.value)}
              disabled={option.disabled}
              required={required}
              aria-label={iconOnly ? option.label : undefined}
            />
            {option.icon}
            {!iconOnly && <span>{option.label}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function choiceState<T>(own: T, value: T | undefined, defaultValue: T | undefined) {
  return value === undefined
    ? { defaultChecked: own === defaultValue || undefined }
    : { checked: own === value };
}

export type NumberInputProps = FieldInputProps & {
  /** `split` puts a button on either side of a centered value. */
  layout?: 'end' | 'split';
  prefix?: ReactNode;
  suffix?: ReactNode;
  incrementLabel?: string;
  decrementLabel?: string;
};

/** A native number input with buttons. Everything except `className` and `style` goes to the input. */
export function NumberInput({
  layout,
  prefix,
  suffix,
  incrementLabel = 'Increase',
  decrementLabel = 'Decrease',
  controlSize,
  className,
  style,
  ...props
}: NumberInputProps) {
  const root = useBehavior<HTMLDivElement>(numberInputBehaviors, { refresh: true });
  return (
    <div
      {...styleOptions({ size: controlSize, layout })}
      className={className}
      style={style}
      data-ui="number-input"
      ref={root}
    >
      {prefix != null && <span data-part="addon">{prefix}</span>}
      <input {...props} type="number" />
      {suffix != null && <span data-part="addon">{suffix}</span>}
      <button type="button" data-part="decrement" tabIndex={-1} aria-label={decrementLabel}>
        <Icon name="minus" />
      </button>
      <button type="button" data-part="increment" tabIndex={-1} aria-label={incrementLabel}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

export interface PasswordRequirement {
  label: string;
  /** The source of a regular expression that the password has to match. Compiled with the `u` flag. */
  pattern: string;
}

export type PasswordInputProps = FieldInputProps & {
  revealLabel?: string;
  /** Shown inside the field while caps lock is on. */
  capsLockLabel?: string;
  /** A checklist that ticks itself off, with a bar that fills along. */
  requirements?: readonly PasswordRequirement[];
  /** Names the bar. */
  requirementsLabel?: string;
  /** Read after each requirement, in place of `Met` and `Not met`. */
  metLabel?: string;
  unmetLabel?: string;
};

/** A password field that can show itself. Everything except `className` and `style` goes to the input. */
export function PasswordInput({
  revealLabel = 'Show password',
  capsLockLabel,
  requirements,
  requirementsLabel = 'Password requirements',
  metLabel,
  unmetLabel,
  controlSize,
  className,
  style,
  id,
  'aria-describedby': describedBy,
  ...props
}: PasswordInputProps) {
  // The input's type belongs to React here, or its next render would hide the password again.
  const [revealed, setRevealed] = useState(false);
  const root = useBehavior<HTMLDivElement>(passwordInputBehaviors, {
    event: 'ui:reveal',
    onEvent: (event) => setRevealed(event.detail.revealed),
    refresh: true,
  });
  const generated = useId();
  const inputId = id ?? generated;
  const listId = inputId + '-requirements';
  const described = [describedBy, requirements && listId].filter(Boolean).join(' ');
  return (
    <div
      {...styleOptions({ size: controlSize })}
      className={className}
      style={style}
      data-ui="password-input"
      ref={root}
    >
      <div data-part="control">
        <input
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...props}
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
          type="button"
          data-part="reveal"
          aria-label={revealLabel}
          aria-pressed={revealed}
          aria-controls={inputId}
        >
          <Icon name="eye" />
          <Icon name="eye-off" />
        </button>
      </div>
      {requirements && (
        <>
          <meter min={0} max={requirements.length} value={0} aria-label={requirementsLabel} />
          <ul
            id={listId}
            data-part="requirements"
            data-met-label={metLabel}
            data-unmet-label={unmetLabel}
          >
            {requirements.map((requirement) => (
              <li key={requirement.label} data-pattern={requirement.pattern}>
                <span>{requirement.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const starLabels = ['1 star', '2 stars', '3 stars', '4 stars', '5 stars'] as const;

export type RatingProps = FieldsetProps & {
  legend: ReactNode;
  /** Keep the legend for assistive technology only. */
  hideLegend?: boolean;
  /** The form field. Without it the choice stays out of the submitted data. */
  name?: string;
  /** Whole stars from 1 to 5. Zero is an empty rating. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  size?: ComponentSize;
  /** The name of each star, from one to five. */
  labels?: readonly string[];
  /** The name of the empty choice that clears the rating. A required rating has none. */
  clearLabel?: string | false;
  required?: boolean;
};

/** Five native radios drawn as stars. */
export function Rating({
  legend,
  hideLegend,
  name,
  value,
  defaultValue,
  onValueChange,
  size,
  labels = starLabels,
  required,
  clearLabel = required ? false : 'No rating',
  form,
  ref,
  ...props
}: RatingProps) {
  const root = useBehavior<HTMLFieldSetElement>(ratingBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const field = { type: 'radio', name: useRadioName(name), form, required } as const;
  return (
    <fieldset {...props} {...styleOptions({ size })} data-ui="rating" ref={root}>
      <legend data-part={hideLegend ? 'sr-label' : undefined}>{legend}</legend>
      <div data-part="stars">
        {labels.map((label, index) => (
          <label key={index}>
            <input
              {...field}
              value={index + 1}
              {...choiceState(index + 1, value, defaultValue)}
              onChange={() => onValueChange?.(index + 1)}
            />
            <span>{label}</span>
          </label>
        ))}
        {clearLabel !== false && (
          <label data-part="clear">
            <input
              {...field}
              value=""
              {...choiceState(0, value, defaultValue)}
              onChange={() => onValueChange?.(0)}
            />
            <span>{clearLabel}</span>
          </label>
        )}
      </div>
    </fieldset>
  );
}

export type RatingValueProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** From 0 to 5. The stars round to the nearest half. */
  value: number;
  size?: ComponentSize;
  /** By default the score to one decimal, as in `4.6 out of 5 stars`. */
  label?: string;
};

/** A score to read. The stars are a picture, so the label carries the figure. */
export function RatingValue({ value, size, label, ...props }: RatingValueProps) {
  // An average of no ratings is NaN.
  const score = Math.min(5, Math.max(0, value || 0));
  return (
    <span
      {...props}
      {...styleOptions({ size, value: Math.round(score * 2) / 2 })}
      role="img"
      aria-label={label ?? `${Math.round(score * 10) / 10} out of 5 stars`}
      data-ui="rating"
    />
  );
}

export type ButtonGroupProps = ComponentPropsWithRef<'div'> & {
  /** Names the group for assistive technology. */
  label: string;
  orientation?: 'horizontal' | 'vertical';
};

/** Joins Buttons, Toggles and Dropdowns that act on the same thing. */
export function ButtonGroup({ label, orientation, role = 'group', ...props }: ButtonGroupProps) {
  return (
    <div
      {...props}
      {...styleOptions({ orientation })}
      role={role}
      aria-label={label}
      data-ui="button-group"
    />
  );
}
