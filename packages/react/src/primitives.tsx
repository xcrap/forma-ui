import type { ComponentPropsWithRef, ReactNode } from 'react';
import { styleOptions } from './essentials/options.js';

export type ComponentSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

export type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: ComponentSize;
  variant?: ButtonVariant;
  /** Show a spinner and ignore activation. The button keeps its width, name and focus. */
  loading?: boolean;
  /** A square button for one icon. Give it an `aria-label`. */
  iconOnly?: boolean;
};

export function Button({
  size,
  variant,
  loading,
  iconOnly,
  type = 'button',
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      {...styleOptions({ 'icon-only': iconOnly })}
      {...(loading && { 'aria-busy': true, 'aria-disabled': true })}
      // A plain button cannot submit the form a second time while the first request runs.
      type={loading ? 'button' : type}
      onClick={loading ? undefined : onClick}
      data-ui="button"
      data-size={size}
      data-variant={variant}
    />
  );
}

export type BadgeProps = ComponentPropsWithRef<'span'> & {
  variant?: BadgeVariant;
  appearance?: 'soft' | 'solid' | 'outline';
  size?: ComponentSize;
  dot?: boolean;
};

export function Badge({ variant, appearance, size, dot, ...props }: BadgeProps) {
  return (
    <span
      {...props}
      {...styleOptions({ appearance, size, dot })}
      data-ui="badge"
      data-variant={variant}
    />
  );
}

export type CardProps = ComponentPropsWithRef<'div'> & { layout?: 'panel' };

export function Card({ layout, ...props }: CardProps) {
  return <div {...props} {...styleOptions({ layout })} data-ui="card" />;
}

export type FieldProps = ComponentPropsWithRef<'div'> & { layout?: 'stacked' | 'inline' };

export function Field({ layout, ...props }: FieldProps) {
  return <div {...props} {...styleOptions({ layout })} data-ui="field" />;
}

/** `size` is taken by the native attributes, so the control height has its own name. */
export type ControlSizeProps = { controlSize?: ComponentSize };
export type InputProps = ComponentPropsWithRef<'input'> & ControlSizeProps;

export function Input({ controlSize, ...props }: InputProps) {
  return <input {...props} {...styleOptions({ size: controlSize })} data-ui="input" />;
}

export type SelectProps = ComponentPropsWithRef<'select'> & ControlSizeProps;

export function Select({ controlSize, ...props }: SelectProps) {
  return <select {...props} {...styleOptions({ size: controlSize })} data-ui="select" />;
}

export type TextareaProps = ComponentPropsWithRef<'textarea'> &
  ControlSizeProps & { resize?: 'vertical' | 'fixed' };

export function Textarea({ controlSize, resize, ...props }: TextareaProps) {
  return (
    <textarea {...props} {...styleOptions({ size: controlSize, resize })} data-ui="textarea" />
  );
}

export type InputGroupProps = ComponentPropsWithRef<'div'> & { size?: ComponentSize };

/** One field made of an Input and what belongs to it: an icon, a unit, a prefix or a button. */
export function InputGroup({ size, ...props }: InputGroupProps) {
  return <div {...props} {...styleOptions({ size })} data-ui="input-group" />;
}

export function InputAddon(props: ComponentPropsWithRef<'span'>) {
  return <span {...props} data-part="addon" />;
}

export type SwitchProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> &
  ControlSizeProps;

export function Switch({ controlSize, ...props }: SwitchProps) {
  return (
    <input
      {...props}
      {...styleOptions({ size: controlSize })}
      {...{ switch: '' }}
      type="checkbox"
      role="switch"
      data-ui="switch"
    />
  );
}

export { Checkbox, type CheckboxProps } from './checkbox.js';

export type CheckboxGroupProps = ComponentPropsWithRef<'fieldset'> & {
  layout?: 'list' | 'inline' | 'cards' | 'pills';
};

export function CheckboxGroup({ layout, ...props }: CheckboxGroupProps) {
  // The inline list predates the other layouts and is a variant in the stylesheet.
  const options = layout === 'inline' ? { variant: layout } : { layout };
  return <fieldset {...props} {...styleOptions(options)} data-ui="checkbox-group" />;
}

export function CheckboxOption(props: ComponentPropsWithRef<'label'>) {
  return <label {...props} data-part="option" />;
}

export type ProgressProps = ComponentPropsWithRef<'progress'> & { tone?: StatusTone };

export function Progress({ tone, ...props }: ProgressProps) {
  return <progress {...props} {...styleOptions({ tone })} data-ui="progress" />;
}

export type AvatarProps = ComponentPropsWithRef<'span'> & {
  size?: ComponentSize;
  shape?: 'circle' | 'rounded' | 'square';
  tone?: 'neutral' | 'ochre' | 'sage' | 'iris';
};

export function Avatar({ size, shape, tone, ...props }: AvatarProps) {
  return <span {...props} {...styleOptions({ shape, tone })} data-ui="avatar" data-size={size} />;
}

/** Overlapping avatars. Set `--ui-avatar-ring` when the group does not sit on a surface. */
export function AvatarGroup(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-ui="avatar-group" />;
}

export type SeparatorProps = ComponentPropsWithRef<'hr'> & { stroke?: 'solid' | 'dashed' };

export function Separator({ stroke, ...props }: SeparatorProps) {
  return <hr {...props} {...styleOptions({ stroke })} data-ui="separator" />;
}

export type TableProps = ComponentPropsWithRef<'table'> & {
  density?: 'comfortable' | 'compact';
  appearance?: 'plain' | 'striped';
  /** Rows respond to the pointer by default. Pass `false` for a table that is only read. */
  hover?: boolean;
};

export function Table({ density, appearance, hover, ...props }: TableProps) {
  return (
    <table
      {...props}
      {...styleOptions({
        density,
        appearance,
        hover: hover === undefined ? undefined : String(hover),
      })}
      data-ui="table"
    />
  );
}

export type SortDirection = 'ascending' | 'descending' | 'none';
export type TableSortHeaderProps = ComponentPropsWithRef<'th'> & {
  direction?: SortDirection;
  /** Called when the reader asks for another order. The rows stay under your control. */
  onSort?: () => void;
};

export function TableSortHeader({
  direction = 'none',
  onSort,
  children,
  ...props
}: TableSortHeaderProps) {
  return (
    <th scope="col" {...props} aria-sort={direction}>
      <button type="button" onClick={onSort}>
        {children}
      </button>
    </th>
  );
}

export type TableEmptyProps = Omit<ComponentPropsWithRef<'tr'>, 'title'> & {
  /** How many columns the message spans. */
  columns: number;
  title: ReactNode;
};

export function TableEmpty({ columns, title, children, ...props }: TableEmptyProps) {
  return (
    <tr {...props}>
      <td data-part="empty" colSpan={columns}>
        <strong>{title}</strong>
        {children != null && <small>{children}</small>}
      </td>
    </tr>
  );
}
