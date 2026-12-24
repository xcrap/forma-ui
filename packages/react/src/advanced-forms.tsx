'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  autocompleteBehaviors,
  calendarBehaviors,
  colorPickerBehaviors,
  datePickerBehaviors,
  datetimePickerBehaviors,
  fileUploadBehaviors,
  otpInputBehaviors,
  phoneInputBehaviors,
  pillboxBehaviors,
  timePickerBehaviors,
  type BehaviorList,
} from '@forma-ui/core/behaviors';
import { useBehavior } from './use-behavior.js';

type InputFieldProps = Omit<ComponentProps<'input'>, 'children' | 'type'> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: ReactNode;
};

export type AutocompleteSuggestion = string | { value: string; label: string };
export type AutocompleteProps = InputFieldProps & {
  suggestions: readonly AutocompleteSuggestion[];
  minQueryLength?: number;
  /** Show that suggestions are on their way. */
  loading?: boolean;
  /** Shown when nothing matches. Without it the list closes, because any text can be right. */
  emptyLabel?: string;
};

export function Autocomplete({
  label,
  suggestions,
  id,
  minQueryLength,
  loading,
  emptyLabel,
  ...props
}: AutocompleteProps) {
  const generated = useId();
  const control = id ?? generated;
  const list = control + '-suggestions';
  const root = useBehavior<HTMLDivElement>(autocompleteBehaviors, {
    structure: list,
    refresh: true,
  });
  return (
    <div
      data-ui="autocomplete"
      data-min-query={minQueryLength}
      data-loading={loading ? '' : undefined}
      data-empty-label={emptyLabel}
      ref={root}
    >
      {label != null && <label htmlFor={control}>{label}</label>}
      <input {...props} type="text" data-ui="input" id={control} list={list} />
      <datalist id={list}>
        {suggestions.map((item) =>
          typeof item === 'string' ? (
            <option key={item} value={item} />
          ) : (
            <option key={item.value} value={item.value} label={item.label} />
          ),
        )}
      </datalist>
    </div>
  );
}

export type TimePreset = { label: string; value: string; end?: string };
export type TemporalFieldProps = InputFieldProps & {
  presets?: readonly TimePreset[];
  /** The name of the group of presets. */
  presetsLabel?: string;
  end?: { label: ReactNode } & Omit<ComponentProps<'input'>, 'children' | 'type'>;
};

export type CalendarProps = TemporalFieldProps & {
  weekStartsOn?: 'monday' | 'sunday';
};

type TemporalKind = 'calendar' | 'date-picker' | 'datetime-picker' | 'time-picker';

function TemporalField({
  kind,
  behaviors,
  presets,
  presetsLabel = 'Presets',
  weekStartsOn,
  label,
  id,
  end,
  ...props
}: CalendarProps & { kind: TemporalKind; behaviors: BehaviorList }) {
  const root = useBehavior<HTMLDivElement>(behaviors, {
    structure: [Boolean(end), weekStartsOn].join(':'),
    refresh: true,
  });
  const generated = useId();
  const control = id ?? generated;
  const endId = end?.id ?? control + '-end';
  const type =
    kind === 'time-picker' ? 'time' : kind === 'datetime-picker' ? 'datetime-local' : 'date';
  const { label: endLabel, ...endProps } = end ?? {};
  return (
    <div ref={root} data-ui={kind} data-week-start={weekStartsOn}>
      <div data-part="fields">
        <div>
          {label != null && <label htmlFor={control}>{label}</label>}
          <input {...props} data-ui="input" id={control} type={type} />
        </div>
        {end && (
          <div>
            <label htmlFor={endId}>{endLabel}</label>
            <input
              min={props.min}
              max={props.max}
              step={props.step}
              disabled={props.disabled}
              readOnly={props.readOnly}
              form={props.form}
              {...endProps}
              data-ui="input"
              type={type}
              id={endId}
            />
          </div>
        )}
      </div>
      {presets && presets.length > 0 && (
        <div data-part="presets" role="group" aria-label={presetsLabel}>
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              data-preset={preset.value}
              data-end={preset.end}
              disabled={props.disabled || props.readOnly}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {kind === 'calendar' && <div data-part="month" />}
    </div>
  );
}

export function Calendar(props: CalendarProps) {
  return <TemporalField {...props} kind="calendar" behaviors={calendarBehaviors} />;
}
export function DatePicker(props: CalendarProps) {
  return <TemporalField {...props} kind="date-picker" behaviors={datePickerBehaviors} />;
}
export function DatetimePicker(props: TemporalFieldProps) {
  return <TemporalField {...props} kind="datetime-picker" behaviors={datetimePickerBehaviors} />;
}
export function TimePicker(props: TemporalFieldProps) {
  return <TemporalField {...props} kind="time-picker" behaviors={timePickerBehaviors} />;
}

export interface ColorSwatch {
  value: string;
  label: string;
}
export type ColorPickerProps = InputFieldProps & {
  swatches?: readonly ColorSwatch[];
  hexLabel?: string;
  showSwatchLabels?: boolean;
  mixer?: 'collapsed' | 'expanded';
};

export function ColorPicker({
  label,
  id,
  swatches = [],
  hexLabel = 'Hex color',
  showSwatchLabels,
  mixer,
  ...props
}: ColorPickerProps) {
  const generated = useId();
  const control = id ?? generated;
  const root = useBehavior<HTMLDivElement>(colorPickerBehaviors, {
    structure: mixer,
    refresh: true,
  });
  return (
    <div ref={root} data-ui="color-picker" data-mixer={mixer}>
      {label != null && <label htmlFor={control}>{label}</label>}
      <div data-part="color-fields">
        <input {...props} id={control} type="color" />
        <input
          data-ui="input"
          data-part="hex"
          aria-label={hexLabel}
          type="text"
          spellCheck={false}
          maxLength={7}
          pattern="#[0-9a-fA-F]{6}"
          required
          disabled={props.disabled}
          readOnly={props.readOnly}
          defaultValue={props.value ?? props.defaultValue ?? '#000000'}
          form={props.form}
        />
      </div>
      {swatches.length > 0 && (
        <div data-part="swatches" data-labels={showSwatchLabels ? '' : undefined}>
          {swatches.map(({ value, label: name }) => (
            <button
              key={value}
              type="button"
              aria-label={name}
              data-color={value}
              style={{ '--swatch': value } as CSSProperties}
              disabled={props.disabled || props.readOnly}
            >
              {showSwatchLabels ? name : undefined}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type OtpInputProps = InputFieldProps & {
  length?: number;
  format?: 'numeric' | 'alphanumeric';
  masked?: boolean;
  appearance?: 'boxed' | 'underline';
};

export function OtpInput({
  id,
  label,
  length = 6,
  format = 'numeric',
  masked,
  appearance,
  ...props
}: OtpInputProps) {
  const generated = useId();
  const control = id ?? generated;
  const root = useBehavior<HTMLDivElement>(otpInputBehaviors, {
    structure: String(length),
    refresh: true,
  });
  return (
    <div data-ui="otp-input" data-appearance={appearance} ref={root}>
      {label != null && <label htmlFor={control}>{label}</label>}
      <div data-part="code">
        <input
          inputMode={format === 'numeric' ? 'numeric' : 'text'}
          autoComplete="one-time-code"
          pattern={(format === 'numeric' ? '[0-9]' : '[A-Za-z0-9]') + '{' + length + '}'}
          maxLength={length}
          size={length}
          spellCheck={false}
          {...props}
          data-ui="input"
          id={control}
          type={masked ? 'password' : 'text'}
        />
      </div>
    </div>
  );
}

export interface DialingCountry {
  code: string;
  label: string;
  prefix: string;
  nationalPrefix?: string;
}
export type PhoneInputProps = InputFieldProps & {
  countries: readonly DialingCountry[];
  defaultCountry?: string;
  layout?: 'separate' | 'joined';
  countryLabel?: string;
};

export function PhoneInput({
  id,
  label,
  countries,
  defaultCountry,
  layout,
  countryLabel = 'Calling code',
  ...props
}: PhoneInputProps) {
  const generated = useId();
  const control = id ?? generated;
  const root = useBehavior<HTMLDivElement>(phoneInputBehaviors, { refresh: true });
  return (
    <div ref={root} data-ui="phone-input" data-layout={layout}>
      {label != null && <label htmlFor={control}>{label}</label>}
      <div data-part="phone-fields">
        <select
          data-ui="select"
          aria-label={countryLabel}
          defaultValue={defaultCountry}
          disabled={props.disabled || props.readOnly}
          form={props.form}
        >
          {countries.map((country) => (
            <option
              key={country.code}
              value={country.code}
              data-prefix={country.prefix}
              data-national-prefix={country.nationalPrefix}
            >
              {country.label} {country.prefix}
            </option>
          ))}
        </select>
        <input
          autoComplete="tel"
          pattern={'\\+[1-9][0-9]{1,14}'}
          {...props}
          data-ui="input"
          type="tel"
          id={control}
        />
      </div>
    </div>
  );
}

export interface PillboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}
export type PillboxProps = Omit<
  ComponentProps<'fieldset'>,
  'children' | 'defaultValue' | 'onChange'
> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: ReactNode;
  options: readonly PillboxOption[];
  summary?: string;
  searchLabel?: string;
  emptyLabel?: string;
  appearance?: 'solid' | 'outline';
  maxSelections?: number;
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (values: string[]) => void;
};

export function Pillbox({
  label,
  options,
  name,
  value,
  defaultValue = [],
  onValueChange,
  summary = 'Choose options',
  maxSelections,
  searchLabel,
  emptyLabel,
  appearance,
  form,
  ref,
  ...props
}: PillboxProps) {
  const root = useBehavior<HTMLFieldSetElement>(pillboxBehaviors, {
    structure: options.length > 0,
    refresh: true,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset
      {...props}
      form={form}
      data-ui="pillbox"
      ref={root}
      data-limit={maxSelections}
      data-appearance={appearance}
      data-search-label={searchLabel}
      data-empty-label={emptyLabel}
    >
      {label != null && <legend>{label}</legend>}
      <div data-part="pills" />
      <details>
        <summary>{summary}</summary>
        <div data-part="choices">
          {options.map((option) => (
            <label key={option.value}>
              <input
                type="checkbox"
                data-ui="checkbox"
                name={name}
                form={form}
                value={option.value}
                disabled={option.disabled}
                checked={value ? value.includes(option.value) : undefined}
                defaultChecked={value ? undefined : defaultValue.includes(option.value)}
                onChange={() => {
                  if (root.current)
                    onValueChange?.(
                      Array.from(
                        root.current.querySelectorAll<HTMLInputElement>('input:checked'),
                        (input) => input.value,
                      ),
                    );
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
      </details>
    </fieldset>
  );
}

export type FileUploadProps = Omit<InputFieldProps, 'value' | 'defaultValue'> & {
  hint?: ReactNode;
  dropLabel?: ReactNode;
  layout?: 'dropzone' | 'inline';
  previewImages?: boolean;
};

export function FileUpload({
  label,
  id,
  hint,
  dropLabel = 'Drop files here or browse',
  layout,
  previewImages,
  'aria-describedby': describedBy,
  ...props
}: FileUploadProps) {
  const root = useBehavior<HTMLDivElement>(fileUploadBehaviors, { refresh: true });
  const generated = useId();
  const control = id ?? generated;
  const hintId = hint ? control + '-hint' : undefined;
  return (
    <div
      data-ui="file-upload"
      ref={root}
      data-layout={layout}
      data-preview-images={previewImages ? '' : undefined}
    >
      {label != null && <label htmlFor={control}>{label}</label>}
      <div data-part="dropzone">
        <span data-part="upload-icon" aria-hidden="true">
          <span data-ui="icon" data-icon="upload" />
        </span>
        <strong>{dropLabel}</strong>
        {hint && <small id={hintId}>{hint}</small>}
        <input
          {...props}
          id={control}
          type="file"
          aria-describedby={[describedBy, hintId].filter(Boolean).join(' ') || undefined}
        />
      </div>
      <ul data-part="files" />
      <div data-part="status" role="status" />
    </div>
  );
}
export { SelectMenu, type SelectMenuProps, type SelectMenuOption } from './select-menu.js';
