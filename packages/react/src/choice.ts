'use client';
import { useEffect, useId, type ChangeEvent, type ReactNode } from 'react';

/** One of several choices, for a RadioGroup or a CheckboxGroup that makes its own controls. */
export interface Choice<Value extends string = string> {
  value: Value;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean | undefined;
}

/**
 * Radios form one group through a shared name. Without one from the application they get a name
 * that means nothing outside the page, so it is left out of the form's data.
 */
export function useRadioName(name?: string) {
  const generated = useId();
  useEffect(() => {
    if (name !== undefined) return;
    const omit = (event: FormDataEvent) => event.formData.delete(generated);
    document.addEventListener('formdata', omit, true);
    return () => document.removeEventListener('formdata', omit, true);
  }, [name, generated]);
  return name ?? generated;
}

type Change = (event: ChangeEvent<HTMLInputElement>) => void;
/** One handler for `onChange` and for `onValueChange`, which gets what `read` makes of the input. */
export const reportValue = <Value>(
  onChange: Change | undefined,
  onValueChange: ((value: Value) => void) | undefined,
  read: (input: HTMLInputElement) => Value,
): Change | undefined =>
  onValueChange
    ? (event) => {
        onChange?.(event);
        onValueChange(read(event.currentTarget));
      }
    : onChange;
export const textOf = (input: HTMLInputElement) => input.value;

export function choiceState<T>(own: T, value: T | undefined, defaultValue: T | undefined) {
  return value === undefined
    ? { defaultChecked: own === defaultValue || undefined }
    : { checked: own === value };
}
