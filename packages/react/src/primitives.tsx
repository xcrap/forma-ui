import {
  cloneElement,
  Fragment,
  isValidElement,
  useId,
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Checkbox } from './checkbox.js';
import { Icon, RadioGroup } from './essentials.js';
import { styleOptions } from './essentials/options.js';
import { FieldLabel } from './field-label.js';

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

export type ButtonLinkProps = ComponentPropsWithRef<'a'> &
  Pick<ButtonProps, 'size' | 'variant' | 'iconOnly'>;

/** A link that looks like a Button, for going to another page. */
export function ButtonLink({ size, variant, iconOnly, ...props }: ButtonLinkProps) {
  return (
    <a
      {...props}
      {...styleOptions({ 'icon-only': iconOnly })}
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

type ControlProps = {
  id?: string;
  required?: boolean;
  role?: string;
  children?: ReactNode;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: ComponentPropsWithRef<'input'>['aria-invalid'];
};
type FieldPart = ReactElement<ControlProps>;

const controls = new Set<unknown>([
  ...['input', 'select', 'textarea', 'progress', 'meter'],
  ...[Input, Select, Textarea, Checkbox, Switch, Progress],
]);
const groups = new Set<unknown>(['fieldset', CheckboxGroup, RadioGroup]);
/** What stands beside a control and is never the control itself. */
const extras = new Set<unknown>(['button', 'svg', Button, Icon, InputAddon]);

/**
 * The elements a label can be for. `known` ones are controls and groups. An `unknown` one is a
 * component that may pass the props on to its own control.
 */
function findControls(node: ReactNode) {
  const known: FieldPart[] = [];
  const unknown: FieldPart[] = [];
  // Not Children.forEach, which throws when a component takes plain objects as children.
  for (const part of [node].flat(Infinity as 1)) {
    if (!isValidElement<ControlProps>(part) || extras.has(part.type)) continue;
    const { children, role } = part.props;
    const holder = part.type === InputGroup || part.type === Fragment;
    if (controls.has(part.type) || groups.has(part.type) || (!holder && role?.endsWith('group'))) {
      known.push(part);
      continue;
    }
    const inner = findControls(children);
    if (holder || typeof part.type === 'string') {
      known.push(...inner.known);
      unknown.push(...inner.unknown);
    } else if (inner.known.length === 1) {
      // A component around the control, such as a Tooltip.
      known.push(inner.known[0]);
    } else unknown.push(part);
  }
  return { known, unknown };
}

/** The same tree with one element replaced. Children keep their places, so nothing mounts again. */
function replace(node: ReactNode, target: FieldPart, next: FieldPart): ReactNode {
  if (node === target) return next;
  if (Array.isArray(node)) return node.map((part) => replace(part, target, next));
  if (!isValidElement<ControlProps>(node)) return node;
  const { children } = node.props;
  if (!Array.isArray(children) && !isValidElement(children)) return node;
  const parts = Array.isArray(children) ? children : [children];
  return cloneElement(node, undefined, ...parts.map((part) => replace(part, target, next)));
}

export type FormFieldProps = Omit<FieldProps, 'id' | 'children'> & {
  label: ReactNode;
  /** The id of the control, unless that has its own. The ids of the hint and the error start with it. */
  id?: string;
  hint?: ReactNode;
  /** Shown below the control, which is then marked as invalid. */
  error?: ReactNode;
  /** Marks the label and requires the control. In a RadioGroup, also set it on the radios. */
  required?: boolean;
  /** Marks the label. Pass the word itself when the page is not in English. */
  optional?: boolean | string;
  /**
   * One control or one group of choices, also inside an InputGroup, a Tooltip or a fragment.
   * Your own component has to pass id, required and the aria attributes on.
   */
  children: ReactElement;
};

/** A Field that connects its label, hint and error to the control inside it. */
export function FormField({
  label,
  id,
  hint,
  error,
  required,
  optional,
  children,
  ...props
}: FormFieldProps) {
  const generated = useId();
  const { known, unknown } = findControls(children);
  const target = known[0] ?? (unknown.length === 1 ? unknown[0] : undefined);
  const own = target?.props ?? {};
  const control = own.id ?? id ?? generated;
  const hintId = hint ? control + '-hint' : undefined;
  const errorId = error ? control + '-error' : undefined;
  const describedBy = [own['aria-describedby'], hintId, errorId].filter(Boolean).join(' ');
  // A label names a control by pointing at it. Anything else may be a group, which it cannot name.
  const labelId = target && !controls.has(target.type) ? control + '-label' : undefined;
  const connected =
    target &&
    cloneElement(target, {
      id: control,
      required: groups.has(target.type) ? undefined : (required ?? own.required),
      'aria-labelledby': own['aria-labelledby'] ?? labelId,
      'aria-describedby': describedBy || undefined,
      'aria-invalid': error ? true : own['aria-invalid'],
    });
  return (
    <Field {...props}>
      <FieldLabel id={labelId} control={control} group={!!target && groups.has(target.type)}>
        {label}
        {(required || optional) && ' '}
        {required && (
          <span data-part="required" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span data-part="optional">{optional === true ? 'Optional' : optional}</span>}
      </FieldLabel>
      {connected ? replace(children, target, connected) : children}
      {hint && (
        <small data-part="hint" id={hintId}>
          {hint}
        </small>
      )}
      {error && (
        <small data-part="error" id={errorId}>
          {error}
        </small>
      )}
    </Field>
  );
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

export { Checkbox };
export type { CheckboxProps } from './checkbox.js';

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

export type SeparatorProps = ComponentPropsWithRef<'hr'> & {
  stroke?: 'solid' | 'dashed';
  orientation?: 'horizontal' | 'vertical';
};

export function Separator({ stroke, orientation, ...props }: SeparatorProps) {
  return (
    <hr
      {...props}
      {...styleOptions({ stroke })}
      aria-orientation={orientation ?? props['aria-orientation']}
      data-ui="separator"
    />
  );
}

/** Lets a wide table scroll inside its own frame. */
export function TableScroll(props: ComponentPropsWithRef<'div'>) {
  return <div {...props} data-ui="table-scroll" />;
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
