'use client';
import { useEffect, useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { selectMenuBehaviors } from '@forma-ui/core/behaviors';
import type { IconName } from './essentials/icon-names.js';
import { useBehavior } from './use-behavior.js';

export interface SelectMenuOption {
  value: string;
  label: string;
  description?: string;
  icon?: IconName;
  keywords?: string;
  disabled?: boolean;
  /** Neighbors with the same group stand under its name. */
  group?: string;
}
export type SelectMenuProps = Omit<ComponentPropsWithRef<'select'>, 'children' | 'multiple'> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: ReactNode;
  options: readonly SelectMenuOption[];
  placeholder?: string;
  clearable?: boolean;
  /** Show that options are on their way. */
  loading?: boolean;
  /** Shown when no option matches the search. */
  emptyLabel?: string;
};

function renderOption(option: SelectMenuOption) {
  return (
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
  );
}

function renderOptions(options: readonly SelectMenuOption[]) {
  const runs: SelectMenuOption[][] = [];
  for (const option of options) {
    const run = runs.at(-1);
    if (run && run[0]!.group === option.group) run.push(option);
    else runs.push([option]);
  }
  return runs.map((run) =>
    run[0]!.group ? (
      <optgroup key={'group-' + run[0]!.value} label={run[0]!.group}>
        {run.map(renderOption)}
      </optgroup>
    ) : (
      run.map(renderOption)
    ),
  );
}

export function SelectMenu({
  label,
  options,
  placeholder = 'Choose an option…',
  clearable = false,
  loading,
  emptyLabel,
  id,
  ...props
}: SelectMenuProps) {
  const uid = useId();
  const controlId = id || uid;
  const root = useBehavior<HTMLDivElement>(selectMenuBehaviors, { refresh: true });
  const { value } = props;
  // A form reset selects the default option, and React marks none when it controls the value.
  useEffect(() => {
    if (value == null) return;
    for (const option of root.current!.querySelector('select')!.options)
      option.defaultSelected = option.value === String(value);
  }, [root, value, options]);
  return (
    <div
      data-ui="select-menu"
      data-placeholder={placeholder}
      data-clearable={clearable ? '' : undefined}
      data-loading={loading ? '' : undefined}
      data-empty-label={emptyLabel}
      ref={root}
    >
      {label != null && <label htmlFor={controlId}>{label}</label>}
      <select {...props} id={controlId} data-ui="select">
        <option value="">{placeholder}</option>
        {renderOptions(options)}
      </select>
    </div>
  );
}
