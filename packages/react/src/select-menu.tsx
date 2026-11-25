'use client';
import { useEffect, useId, useRef, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { enhance } from '@forma-ui/core';
import type { IconName } from './essentials/icon-names.js';

export interface SelectMenuOption {
  value: string;
  label: string;
  description?: string;
  icon?: IconName;
  keywords?: string;
  disabled?: boolean;
}
export type SelectMenuProps = Omit<ComponentPropsWithoutRef<'select'>, 'children' | 'multiple'> & {
  label: ReactNode;
  options: readonly SelectMenuOption[];
  placeholder?: string;
  clearable?: boolean;
};
export function SelectMenu({
  label,
  options,
  placeholder = 'Choose an option…',
  clearable = false,
  id,
  ...props
}: SelectMenuProps) {
  const uid = useId();
  const controlId = id || uid;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (root.current) return enhance(root.current);
  }, []);
  useEffect(() => {
    root.current?.dispatchEvent(new Event('ui:refresh'));
  });
  return (
    <div
      data-ui="select-menu"
      data-placeholder={placeholder}
      data-clearable={clearable ? '' : undefined}
      ref={root}
    >
      <label htmlFor={controlId}>{label}</label>
      <select {...props} id={controlId} data-ui="select">
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            data-icon={option.icon}
            data-description={option.description}
            data-keywords={option.keywords}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
