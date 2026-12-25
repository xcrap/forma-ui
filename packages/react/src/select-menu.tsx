'use client';
import {
  useId,
  useMemo,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { selectMenuBehaviors } from 'formafui/behaviors';
import type { IconName } from './essentials/icon-names.js';
import { styleOptions, takeLooks, type FieldLooks } from './essentials/options.js';
import { NativeSelect } from './native-choice.js';
import { join, type Parts } from './parts.js';
import { useBehavior } from './use-behavior.js';
import { useWords } from './words.js';

export interface SelectMenuOption<Value extends string = string> {
  value: Value;
  label: string;
  description?: string | undefined;
  icon?: IconName | undefined;
  /** The two letters of a country, for its flag. */
  flag?: string | undefined;
  /** The address of a small round picture, such as a photo. An empty one shows the first letter. */
  image?: string | undefined;
  /** What the closed button says in place of the label. */
  shortLabel?: string | undefined;
  keywords?: string | undefined;
  /** It stays in the list, faint, and cannot be chosen. Say why in `description`. */
  disabled?: boolean | undefined;
  /** Neighbors with the same group stand under its name. */
  group?: string | undefined;
}
/** `className` and `style` go to the outer element, and everything else goes to the select. */
export type SelectMenuProps<Value extends string = string> = Omit<
  ComponentPropsWithRef<'select'>,
  'children' | 'multiple' | 'size'
> &
  FieldLooks & {
    /** Leave it out only inside a FormField, which brings its own label, or beside an `aria-label`. */
    label?: ReactNode;
    options: readonly SelectMenuOption<Value>[];
    /** Several choices. Then `value` and `defaultValue` are arrays, and so is what is reported. */
    multiple?: false | undefined;
    /** `inline` puts the label inside the button, for a filter above a list. */
    layout?: 'stacked' | 'inline' | undefined;
    placeholder?: string | undefined;
    clearable?: boolean | undefined;
    /** The search field: always, never, or only over a long list. */
    search?: 'always' | 'auto' | 'never' | undefined;
    /** `false` when the server filters: listen to `onSearchChange` and pass new options. */
    filter?: boolean | undefined;
    onSearchChange?: ((query: string) => void) | undefined;
    /** An empty string means that nothing is chosen, where that can be: `clearable` or `inline`. */
    onValueChange?: ((value: Value | '') => void) | undefined;
    /** Show that options are on their way. */
    loading?: boolean | undefined;
    /** Shown when no option matches the search. */
    emptyLabel?: string | undefined;
    parts?: Parts<{ root: 'div'; label: 'label'; select: 'select' }> | undefined;
  };
/** With `multiple` the list stays open while rows are ticked, and the button counts them. */
export type SelectMenuMultipleProps<Value extends string = string> = Omit<
  SelectMenuProps<Value>,
  'multiple' | 'value' | 'defaultValue' | 'onValueChange'
> & {
  multiple: true;
  value?: readonly Value[] | undefined;
  defaultValue?: readonly Value[] | undefined;
  onValueChange?: ((value: Value[]) => void) | undefined;
};

function renderOption(option: SelectMenuOption) {
  return (
    <option
      key={option.value}
      value={option.value}
      disabled={option.disabled}
      data-icon={option.icon}
      data-flag={option.flag}
      data-image={option.image}
      data-short-label={option.shortLabel}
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

export function SelectMenu<Value extends string = string>(
  // Without a way to choose nothing, what is chosen is always one of the options.
  props: Omit<SelectMenuProps<Value>, 'layout' | 'clearable' | 'onValueChange'> & {
    layout?: 'stacked' | undefined;
    clearable?: false | undefined;
    onValueChange?: ((value: Value) => void) | undefined;
  },
): ReactElement;
export function SelectMenu<Value extends string = string>(
  props: SelectMenuMultipleProps<Value>,
): ReactElement;
export function SelectMenu<Value extends string = string>(
  props: SelectMenuProps<Value>,
): ReactElement;
export function SelectMenu({
  label,
  options,
  multiple,
  placeholder,
  layout,
  clearable = false,
  search,
  filter = true,
  onSearchChange,
  onValueChange,
  onChange,
  loading,
  emptyLabel,
  id,
  className,
  style,
  parts,
  ...props
}: SelectMenuProps | SelectMenuMultipleProps) {
  const [looks, select] = takeLooks(props, true);
  const uid = useId();
  const controlId = id || uid;
  const root = useBehavior<HTMLDivElement>(selectMenuBehaviors, {
    event: 'fui:search',
    onEvent: (event: CustomEvent<{ query: string }>) => onSearchChange?.(event.detail.query),
    structure: [layout, search, multiple, controlId].join(':'),
    refresh: true,
  });
  const say = useWords('select-menu');
  const empty = placeholder ?? say('placeholder');
  // Another choice is no reason to go through thousands of options again.
  const rows = useMemo(() => renderOptions(options), [options]);
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      {...styleOptions({ layout, search, filter: filter ? undefined : 'none' })}
      data-fui="select-menu"
      data-placeholder={empty}
      data-clearable={clearable ? '' : undefined}
      data-loading={loading ? '' : undefined}
      data-empty-label={emptyLabel}
      ref={root}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={controlId}>
          {label}
        </label>
      )}
      <NativeSelect
        {...join(parts?.select, {
          ...select,
          onChange(event: ChangeEvent<HTMLSelectElement>) {
            onChange?.(event);
            const { selectedOptions, value } = event.target;
            const next = multiple ? Array.from(selectedOptions, (option) => option.value) : value;
            (onValueChange as ((value: string | string[]) => void) | undefined)?.(next);
          },
        })}
        id={controlId}
        multiple={multiple}
        data-fui="select"
      >
        {!multiple && !options.some((option) => option.value === '') && (
          <option value="">{empty}</option>
        )}
        {rows}
      </NativeSelect>
    </div>
  );
}
