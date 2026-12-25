'use client';
import { fieldBehaviors } from 'formafui/behaviors';
import {
  useImperativeHandle,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
} from 'react';
import type { Choice } from './choice.js';
import { styleOptions, type FieldLooks } from './essentials/options.js';
import { NativeBox } from './native-choice.js';
import { useBehavior } from './use-behavior.js';

/** What to say when a rule of the control is broken. The browser has a sentence for the others. */
export interface FieldMessages {
  required?: string | undefined;
  /** Not an address, for `type="email"` and `type="url"`. */
  type?: string | undefined;
  pattern?: string | undefined;
  /** Shorter than `minLength`. */
  short?: string | undefined;
  /** Longer than `maxLength`. */
  long?: string | undefined;
  min?: string | undefined;
  max?: string | undefined;
  step?: string | undefined;
  /** Something that the control cannot read, like half a date. */
  bad?: string | undefined;
  /** For every rule without words of its own. */
  any?: string | undefined;
}

/** They reach every control inside. */
type Looks = Omit<FieldLooks, 'size' | 'controlSize' | 'fullWidth'> & {
  size?: FieldLooks['controlSize'] | undefined;
};

export type FieldProps = ComponentPropsWithRef<'div'> &
  Looks & {
    /** `inline` puts the label beside its control. `--fui-field-label-width` lines several up. */
    layout?: 'stacked' | 'inline' | undefined;
    messages?: FieldMessages | undefined;
  };

/** The element of a component that says what is wrong with the controls inside it. */
function useFieldRoot<T extends HTMLElement>(ref: Ref<T> | undefined, structure?: boolean) {
  const root = useBehavior<T>(fieldBehaviors, { refresh: true, structure });
  useImperativeHandle(ref, () => root.current!, [root]);
  return root;
}

/** Holds a label, a control and what is said about it. A broken rule is reported below the control. */
export function Field({
  layout,
  size,
  tone,
  appearance,
  messages = {},
  ref,
  ...props
}: FieldProps) {
  const root = useFieldRoot(ref);
  const words = Object.entries(messages).map(([rule, text]) => [
    rule === 'any' ? 'error' : 'error-' + rule,
    text,
  ]);
  return (
    <div
      {...props}
      {...styleOptions({ layout, size, tone, appearance, ...Object.fromEntries(words) })}
      // An error in here is the page's to take away, and not that of the next edit.
      data-controlled=""
      data-fui="field"
      ref={root}
    />
  );
}

export type CheckboxGroupProps<Value extends string = string> = Omit<
  ComponentPropsWithRef<'fieldset'>,
  'defaultValue'
> &
  Omit<Looks, 'appearance'> & {
    /** Leave it out only inside a FormField, which brings its own label. */
    legend?: ReactNode;
    layout?: 'list' | 'inline' | 'cards' | 'pills' | undefined;
    /** The choices. Without them, put CheckboxOptions inside. */
    options?: readonly Choice<Value>[] | undefined;
    /** The form field of the `options`. */
    name?: string | undefined;
    /** The label of a box at the top that turns all the others on and off. */
    selectAll?: ReactNode;
    /** At least one has to be chosen. */
    required?: boolean | undefined;
    value?: readonly Value[] | undefined;
    defaultValue?: readonly Value[] | undefined;
    onValueChange?: ((values: Value[]) => void) | undefined;
  };

export function CheckboxGroup<Value extends string = string>({
  legend,
  layout,
  size,
  tone,
  options,
  name,
  selectAll,
  required,
  value,
  defaultValue,
  onValueChange,
  children,
  ref,
  ...props
}: CheckboxGroupProps<Value>) {
  const root = useFieldRoot(ref, selectAll != null);
  const boxes = () =>
    Array.from(
      root.current!.querySelectorAll<HTMLInputElement>(
        ':scope > label > input:not([data-select-all])',
      ),
    );
  const report = (chosen: HTMLInputElement[]) =>
    onValueChange?.(chosen.map((box) => box.value as Value));
  function changeAll({ currentTarget: { checked } }: ChangeEvent<HTMLInputElement>) {
    const all = boxes();
    const chosen = all.filter((box) => (box.disabled ? box.checked : checked));
    if (!value) for (const box of all) box.checked = chosen.includes(box);
    report(chosen);
  }
  const open = options?.filter((option) => !option.disabled);
  const isOn = (option: Choice<Value>) => (value ?? defaultValue)?.includes(option.value);
  return (
    <fieldset
      {...props}
      // The inline list predates the other layouts and is a variant in the stylesheet.
      {...styleOptions({
        size,
        tone,
        required,
        [layout === 'inline' ? 'variant' : 'layout']: layout,
      })}
      data-fui="checkbox-group"
      ref={root}
    >
      {legend != null && <legend>{legend}</legend>}
      {selectAll != null && (
        <label data-part="option">
          <input
            type="checkbox"
            data-fui="checkbox"
            data-select-all=""
            form={props.form}
            // The behavior shows its state. Without options it also presses the boxes.
            {...(open && {
              'data-controlled': '',
              defaultChecked: open.length > 0 && open.every(isOn),
              onChange: changeAll,
            })}
          />
          <span data-part="label">{selectAll}</span>
        </label>
      )}
      {options?.map((option) => (
        <label key={option.value} data-part="option">
          <NativeBox
            type="checkbox"
            data-fui="checkbox"
            name={name}
            form={props.form}
            value={option.value}
            disabled={option.disabled}
            {...(value
              ? { checked: value.includes(option.value) }
              : { defaultChecked: defaultValue?.includes(option.value) })}
            onChange={() => report(boxes().filter((box) => box.checked))}
          />
          <span data-part="label">
            {option.icon}
            {option.label}
          </span>
          {option.description != null && <span data-part="description">{option.description}</span>}
        </label>
      ))}
      {children}
    </fieldset>
  );
}

/** A label that holds one text block and one switch, checkbox or select. */
export function SettingsRow({
  controlPosition,
  size,
  ref,
  ...props
}: ComponentPropsWithRef<'label'> & {
  controlPosition?: 'leading' | 'trailing' | undefined;
  size?: Looks['size'] | undefined;
}) {
  return (
    <label
      {...props}
      {...styleOptions({ position: controlPosition, size })}
      data-fui="settings-row"
      ref={useFieldRoot(ref)}
    />
  );
}
