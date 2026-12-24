'use client';
import {
  useEffect,
  useId,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { selectMenuBehaviors } from '@forma-ui/core/behaviors';
import type { IconName } from './essentials/icon-names.js';
import { styleOptions, takeLooks, type FieldLooks } from './essentials/options.js';
import { join, type Parts } from './parts.js';
import { useBehavior } from './use-behavior.js';
import { useWords } from './words.js';

export interface SelectMenuOption<Value extends string = string> {
  value: Value;
  label: string;
  description?: string;
  icon?: IconName;
  /** The two letters of a country, for its flag. */
  flag?: string;
  /** The address of a small round picture, such as a photo. An empty one shows the first letter. */
  image?: string;
  /** What the closed button says in place of the label. */
  shortLabel?: string;
  keywords?: string;
  /** It stays in the list, faint, and cannot be chosen. Say why in `description`. */
  disabled?: boolean;
  /** Neighbors with the same group stand under its name. */
  group?: string;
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
    multiple?: false;
    /** `inline` puts the label inside the button, for a filter above a list. */
    layout?: 'stacked' | 'inline';
    placeholder?: string;
    clearable?: boolean;
    /** The search field: always, never, or only over a long list. */
    search?: 'always' | 'auto' | 'never';
    /** `false` when the server filters: listen to `onSearchChange` and pass new options. */
    filter?: boolean;
    onSearchChange?: (query: string) => void;
    /** An empty string means that nothing is chosen, where that can be: `clearable` or `inline`. */
    onValueChange?: (value: Value | '') => void;
    /** Show that options are on their way. */
    loading?: boolean;
    /** Shown when no option matches the search. */
    emptyLabel?: string;
    parts?: Parts<{ root: 'div'; label: 'label'; select: 'select' }>;
  };
/** With `multiple` the list stays open while rows are ticked, and the button counts them. */
export type SelectMenuMultipleProps<Value extends string = string> = Omit<
  SelectMenuProps<Value>,
  'multiple' | 'value' | 'defaultValue' | 'onValueChange'
> & {
  multiple: true;
  value?: readonly Value[];
  defaultValue?: readonly Value[];
  onValueChange?: (value: Value[]) => void;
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
    layout?: 'stacked';
    clearable?: false;
    onValueChange?: (value: Value) => void;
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
  const [looks, select] = takeLooks(props);
  const uid = useId();
  const controlId = id || uid;
  const root = useBehavior<HTMLDivElement>(selectMenuBehaviors, {
    event: 'fui:search',
    onEvent: (event: CustomEvent<{ query: string }>) => onSearchChange?.(event.detail.query),
    structure: [layout, search, multiple].join(':'),
    refresh: true,
  });
  const { value } = props;
  const say = useWords('select-menu');
  const empty = placeholder ?? say('placeholder');
  // A form reset selects the default option, and React marks none when it controls the value.
  useEffect(() => {
    if (value == null) return;
    const chosen = [value].flat().map(String);
    for (const option of root.current!.querySelector('select')!.options)
      option.defaultSelected = chosen.includes(option.value);
  }, [root, value, options]);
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
      <select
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
        {renderOptions(options)}
      </select>
    </div>
  );
}
