'use client';

import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react';
import { enhanceFilePicker } from '@forma-ui/core/file-picker';

export type FilterBarProps = ComponentProps<'form'>;

export function FilterBar({ children, ...props }: FilterBarProps) {
  return (
    <search aria-label={props['aria-label']} aria-labelledby={props['aria-labelledby']}>
      <form method="get" {...props} data-ui="filter-bar">
        {children}
      </form>
    </search>
  );
}

export type FilePickerProps = Omit<
  ComponentProps<'input'>,
  'type' | 'children' | 'value' | 'defaultValue'
> & {
  label: ReactNode;
  hint?: ReactNode;
};

export function FilePicker({
  id,
  label,
  hint,
  form,
  required,
  'aria-describedby': describedBy,
  ...props
}: FilePickerProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint != null ? `${inputId}-hint` : undefined;
  const description = [describedBy, hintId].filter(Boolean).join(' ') || undefined;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (root.current) return enhanceFilePicker(root.current);
  }, [form]);

  return (
    <div data-ui="file-picker" ref={root}>
      <label htmlFor={inputId}>
        {label}
        {required && ' '}
        {required && (
          <span data-part="required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <input
        {...props}
        type="file"
        id={inputId}
        form={form}
        required={required}
        aria-describedby={description}
      />
      {hintId && <small id={hintId}>{hint}</small>}
      <ul data-file-list="" />
    </div>
  );
}
