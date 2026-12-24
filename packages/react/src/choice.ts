'use client';
import { useEffect, useId, type ReactNode } from 'react';

/** One of several choices, for a RadioGroup or a CheckboxGroup that makes its own controls. */
export interface Choice {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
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

export function choiceState<T>(own: T, value: T | undefined, defaultValue: T | undefined) {
  return value === undefined
    ? { defaultChecked: own === defaultValue || undefined }
    : { checked: own === value };
}
