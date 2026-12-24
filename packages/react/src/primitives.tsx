import {
  cloneElement,
  Fragment,
  isValidElement,
  useId,
  type ComponentPropsWithRef,
  type ElementType,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { Checkbox } from './checkbox.js';
import { Icon, RadioGroup } from './essentials.js';
import {
  styleOptions,
  takeLooks,
  type ControlLooks,
  type FieldLooks,
} from './essentials/options.js';
import { RemoveButton } from './essentials/remove-button.js';
import { CheckboxGroup, Field, type FieldProps } from './field.js';
import { FieldLabel } from './field-label.js';
import { Segmented } from './inputs.js';
import { Progress } from './essentials/progress.js';
import { InputGroup, type InputGroupProps } from './input-group.js';
import { CardTable } from './insights/card-table.js';
import type { Parts } from './parts.js';

export type ComponentSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type StatusTone = 'success' | 'warning' | 'danger' | 'info';
/** What a color means. Leave it out for the neutral look of a component. */
export type Tone = 'accent' | 'info' | 'success' | 'warning' | 'danger';
export type ButtonAppearance = 'solid' | 'soft' | 'outline' | 'ghost' | 'frameless';

export type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: ComponentSize;
  variant?: ButtonVariant;
  /** What the action means. It combines with every variant and appearance. */
  tone?: Tone;
  /** How much ink it takes. It wins over the look of `variant`. */
  appearance?: ButtonAppearance;
  /** As wide as its container. */
  fullWidth?: boolean;
  /** A number at the end, such as unread replies. */
  count?: ReactNode;
  /** Show a spinner and ignore activation. The button keeps its width, name and focus. */
  loading?: boolean;
  /** A square button for one icon. Give it an `aria-label`. */
  iconOnly?: boolean;
};

const buttonOptions = ({
  size,
  variant,
  tone,
  appearance,
  fullWidth,
  iconOnly,
}: Pick<ButtonProps, 'size' | 'variant' | 'tone' | 'appearance' | 'fullWidth' | 'iconOnly'>) => ({
  ...styleOptions({
    size,
    variant,
    tone,
    appearance,
    'full-width': fullWidth,
    'icon-only': iconOnly,
  }),
  'data-ui': 'button',
});
const withCount = (children: ReactNode, count: ReactNode) =>
  count == null ? (
    children
  ) : (
    <>
      {children}
      <span data-part="count">{count}</span>
    </>
  );

export function Button({
  size,
  variant,
  tone,
  appearance,
  fullWidth,
  count,
  loading,
  iconOnly,
  type = 'button',
  onClick,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      {...buttonOptions({ size, variant, tone, appearance, fullWidth, iconOnly })}
      {...(loading && { 'aria-busy': true, 'aria-disabled': true })}
      // A plain button cannot submit the form a second time while the first request runs.
      type={loading ? 'button' : type}
      onClick={loading ? undefined : onClick}
    >
      {withCount(children, count)}
    </button>
  );
}

export type ButtonLinkProps = ComponentPropsWithRef<'a'> &
  Pick<
    ButtonProps,
    'size' | 'variant' | 'tone' | 'appearance' | 'fullWidth' | 'count' | 'iconOnly'
  > & {
    /** The link component of your router. It receives every prop of the link. */
    linkAs?: ElementType;
  };

/** A link that looks like a Button, for going to another page. */
export function ButtonLink({
  size,
  variant,
  tone,
  appearance,
  fullWidth,
  count,
  iconOnly,
  linkAs: Link = 'a',
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link {...props} {...buttonOptions({ size, variant, tone, appearance, fullWidth, iconOnly })}>
      {withCount(children, count)}
    </Link>
  );
}

export type BadgeProps = Omit<ComponentPropsWithRef<'span'>, 'ref'> & {
  ref?: Ref<HTMLElement>;
  /** What the color means. */
  tone?: Tone;
  /** The older name of `tone`. */
  variant?: BadgeVariant;
  /** `frameless` is the dot and the word alone, in line with the text around them. */
  appearance?: 'soft' | 'solid' | 'outline' | 'frameless';
  size?: ComponentSize;
  dot?: boolean;
  /** A number in place of words. */
  count?: number;
  /** The highest number to show. `99` turns 120 into 99+. */
  max?: number;
  /** On the corner of the button or the avatar that it stands in. */
  placement?: 'corner';
  /** Makes it a link. With `onClick` alone it is a button. */
  href?: string;
  /** An arrow at the end, for a badge that opens a menu. */
  indicator?: boolean;
  onRemove?: () => void;
  /** The name of the button that removes it. */
  removeLabel?: string;
};

export function Badge({
  tone,
  variant,
  appearance,
  size,
  dot,
  count,
  max = Infinity,
  placement,
  href,
  indicator,
  onRemove,
  removeLabel,
  children,
  ref,
  ...props
}: BadgeProps) {
  // One element to type. The attributes that only a link or a button has are added to it.
  const Box = (href != null ? 'a' : props.onClick && !onRemove ? 'button' : 'span') as 'span';
  const name = typeof children === 'string' ? children : '';
  return (
    <Box
      {...(href != null && { href })}
      {...((Box as string) === 'button' && { type: 'button' })}
      {...props}
      ref={ref as Ref<HTMLSpanElement>}
      {...styleOptions({
        tone,
        variant,
        appearance,
        size,
        dot,
        count: count !== undefined,
        placement,
        indicator,
      })}
      data-ui="badge"
    >
      {count === undefined ? children : count > max ? `${max}+` : count}
      {onRemove && <RemoveButton name={name} label={removeLabel} onRemove={onRemove} />}
    </Box>
  );
}

export type CardProps = ComponentPropsWithRef<'div'> & {
  /**
   * `panel` has a header, a body and a footer that reach the edges. `media` has a picture beside
   * the text.
   */
  layout?: 'panel' | 'media';
  size?: ComponentSize;
  appearance?: 'outline' | 'soft' | 'frameless';
  tone?: Tone;
  selected?: boolean;
  /** As wide as its container, for a panel. */
  fullWidth?: boolean;
};

export function Card({ layout, size, appearance, tone, selected, fullWidth, ...props }: CardProps) {
  return (
    <div
      {...props}
      {...styleOptions({ layout, size, appearance, tone, selected, 'full-width': fullWidth })}
      data-ui="card"
    />
  );
}

/** The link in the title of a card. It covers the card, so the whole of it can be pressed. */
export function CardLink(props: ComponentPropsWithRef<'a'>) {
  return <a {...props} data-part="link" />;
}

export { Field };
export type { CheckboxGroupProps, FieldMessages, FieldProps } from './field.js';

/** `size` is taken by the native attributes, so the control height has its own name. */
export type ControlSizeProps = { controlSize?: ComponentSize };
export type { ControlLooks, FieldLooks };
export type InputProps = ComponentPropsWithRef<'input'> &
  FieldLooks & {
    /** A button at the end that empties it. Then the input stands in an InputGroup. */
    clearable?: boolean;
    /** Show that the value is being checked. */
    loading?: boolean;
  };

export function Input({ clearable, loading, ...props }: InputProps) {
  const [looks, input] = takeLooks(props);
  // `loading={false}` keeps the group, so the input and its focus stay when the answer is there.
  const grouped = clearable || loading !== undefined;
  const control = <input {...input} {...(!grouped && looks)} data-ui="input" />;
  if (!grouped) return control;
  const { controlSize: size, tone, appearance, fullWidth } = props;
  return (
    <InputGroup {...{ size, tone, appearance, fullWidth, clearable, loading }}>
      {control}
    </InputGroup>
  );
}

export type SelectProps = ComponentPropsWithRef<'select'> & FieldLooks;

export function Select(props: SelectProps) {
  const [looks, select] = takeLooks(props);
  return <select {...select} {...looks} data-ui="select" />;
}

export type TextareaProps = ComponentPropsWithRef<'textarea'> &
  FieldLooks & {
    /** `auto` makes it as tall as its text. */
    resize?: 'vertical' | 'fixed' | 'auto';
    /** With `resize="auto"`: the most lines it shows before it scrolls. */
    maxRows?: number;
  };

export function Textarea({ resize, maxRows, style, ...props }: TextareaProps) {
  const [looks, textarea] = takeLooks(props);
  const cap = maxRows && {
    '--fui-textarea-max-height': `calc(${maxRows}lh + var(--fui-space-4) + 2 * var(--fui-line-width))`,
  };
  return (
    <textarea
      {...textarea}
      {...looks}
      {...styleOptions({ resize })}
      style={{ ...cap, ...style } as CSSProperties}
      data-ui="textarea"
    />
  );
}

export { InputGroup };
export type { InputGroupProps };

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
/** Groups of radios, which hand `required` on to them. */
const choices = new Set<unknown>([RadioGroup, Segmented]);
const groups = new Set<unknown>(['fieldset', CheckboxGroup, ...choices]);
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
  /**
   * Shown below the control, which is then marked as invalid. For what only you can know, like an
   * answer from the server. `messages` has the words for the rules on the control itself.
   */
  error?: ReactNode;
  /** Marks the label and requires the control. Radios of your own need it too. */
  required?: boolean;
  /** Marks the label, with a word of your own if you pass one. */
  optional?: boolean | string;
  /** Keep the label for assistive technology only, where the place says what the control is. */
  hideLabel?: boolean;
  /** Count the characters against the `maxLength` of the control. */
  showCount?: boolean;
  /** Count against this number instead. People can type past it, and are told by how much. */
  characterLimit?: number;
  /**
   * One control or one group of choices, also inside an InputGroup, a Tooltip or a fragment.
   * Your own component has to pass id, required and the aria attributes on.
   */
  children: ReactElement;
  parts?: Parts<{ label: 'label'; hint: 'small'; count: 'small'; error: 'small' }>;
};

/** A Field that connects its label, hint and error to the control inside it. */
export function FormField({
  label,
  id,
  hint,
  error,
  required,
  optional,
  hideLabel,
  showCount,
  characterLimit,
  parts,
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
      // The attribute is for radios and controls. No other fieldset can hand it on.
      required:
        groups.has(target.type) && !choices.has(target.type)
          ? undefined
          : (required ?? own.required),
      'aria-labelledby': own['aria-labelledby'] ?? labelId,
      'aria-describedby': describedBy || undefined,
      'aria-invalid': error ? true : own['aria-invalid'],
    });
  return (
    <Field {...props} {...styleOptions({ label: hideLabel && 'hidden' })}>
      <FieldLabel
        {...parts?.label}
        id={labelId}
        control={control}
        group={!!target && groups.has(target.type)}
        optional={optional}
      >
        {label}
        {(required || optional) && ' '}
        {required && (
          <span data-part="required" aria-hidden="true">
            *
          </span>
        )}
      </FieldLabel>
      {connected ? replace(children, target, connected) : children}
      {hint && (
        <small {...parts?.hint} data-part="hint" id={hintId}>
          {hint}
        </small>
      )}
      {(showCount || characterLimit) && (
        <small {...parts?.count} data-part="count" data-limit={characterLimit} />
      )}
      {error && (
        <small {...parts?.error} data-part="error" id={errorId}>
          {error}
        </small>
      )}
    </Field>
  );
}

export type SwitchProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> &
  ControlLooks & {
    /** Short words inside the track, one for each state. Give both. */
    onLabel?: string;
    offLabel?: string;
    /** A tick or a cross on the thumb. */
    mark?: boolean;
  };

export function Switch({ onLabel, offLabel, mark, ...props }: SwitchProps) {
  const [looks, input] = takeLooks(props);
  return (
    <input
      {...input}
      {...looks}
      {...styleOptions({ on: onLabel, off: offLabel, mark })}
      {...{ switch: '' }}
      type="checkbox"
      role="switch"
      data-ui="switch"
    />
  );
}

export { Checkbox };
export type { CheckboxProps } from './checkbox.js';

export { CheckboxGroup };

export function CheckboxOption(props: ComponentPropsWithRef<'label'>) {
  return <label {...props} data-part="option" />;
}

export { Progress };
export type { ProgressProps } from './essentials/progress.js';

export { Avatar, AvatarGroup } from './essentials/avatar.js';
export type { AvatarGroupProps, AvatarProps, Presence } from './essentials/avatar.js';
export { avatarToneOf, initialsOf, type AvatarTone } from './essentials/person.js';

export type SeparatorProps = Omit<ComponentPropsWithRef<'hr'>, 'ref'> & {
  stroke?: 'solid' | 'dashed';
  orientation?: 'horizontal' | 'vertical';
  tone?: Tone;
  /** Where the words between the lines stand. */
  align?: 'start' | 'center' | 'end';
  ref?: Ref<HTMLHRElement & HTMLDivElement>;
  /** A word or two between the lines, such as “or”. */
  children?: ReactNode;
};

export function Separator({
  stroke,
  orientation,
  tone,
  align,
  children,
  ...props
}: SeparatorProps) {
  const look = styleOptions({ stroke, tone, align });
  // Words inside an element with the role of a separator would not be read out.
  if (children != null)
    return (
      <div {...props} {...look} data-ui="separator">
        <span>{children}</span>
      </div>
    );
  return (
    <hr
      {...props}
      {...look}
      aria-orientation={orientation ?? props['aria-orientation']}
      data-ui="separator"
    />
  );
}

/** Lets a wide table scroll inside its own frame. */
export type TableScrollProps = ComponentPropsWithRef<'div'> & {
  /** What stays in view while the rest scrolls. `--fui-table-height` limits the height. */
  sticky?: 'head' | 'column' | 'both';
};

export function TableScroll({ sticky, ...props }: TableScrollProps) {
  return <div {...props} {...styleOptions({ sticky })} data-ui="table-scroll" />;
}

export type TableProps = ComponentPropsWithRef<'table'> & {
  size?: ComponentSize;
  density?: 'comfortable' | 'compact';
  /** Lines between rows by default, `grid` between columns as well. */
  dividers?: 'rows' | 'grid' | 'none';
  /** On a phone, `cards` turns each row into a block with the names of the columns inside. */
  narrow?: 'scroll' | 'cards';
  /** Checkboxes in the first column select rows. Needs a `TableFrame` around the table. */
  selectable?: boolean;
  /** Header buttons order the rows on the page. Needs a `TableFrame` around the table. */
  sortable?: boolean;
  /** Column widths change by dragging and with the arrow keys. Needs a `TableFrame`. */
  resizable?: boolean;
  /** New rows are on their way. The old ones stay and step back. */
  loading?: boolean;
  /** By itself a table has no box and lines up with the text around it. `framed` draws one. */
  appearance?: 'plain' | 'striped' | 'framed' | 'frameless';
  /** `quiet` fields look like the text around them until the pointer or the keys reach them. */
  fields?: 'framed' | 'quiet';
  /** Rows that do something answer the pointer. Pass `true` for others, or `false` for none. */
  hover?: boolean;
};

export function Table({
  size,
  density,
  dividers,
  narrow,
  selectable,
  sortable,
  resizable,
  loading,
  appearance,
  fields,
  hover,
  ...props
}: TableProps) {
  const Root = narrow === 'cards' ? CardTable : 'table';
  return (
    <Root
      aria-busy={loading || undefined}
      {...props}
      {...styleOptions({
        size,
        density,
        dividers,
        narrow,
        selectable,
        sortable,
        resizable,
        appearance,
        fields: fields === 'framed' ? undefined : fields,
        hover: hover === undefined ? undefined : String(hover),
      })}
      data-ui="table"
    />
  );
}

export type TableRowProps = ComponentPropsWithRef<'tr'> & {
  tone?: StatusTone;
  selected?: boolean;
  /** Steps back, such as an order that was cancelled. */
  muted?: boolean;
};

export function TableRow({ tone, selected, muted, ...props }: TableRowProps) {
  return <tr {...props} {...styleOptions({ tone, selected, muted })} />;
}

export type TableExpandProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  /** The id of the `TableDetail` that it opens. */
  controls: string;
  open?: boolean;
  /** Such as `Details of Tide tables`. */
  'aria-label': string;
};

export function TableExpand({ controls, open = false, ...props }: TableExpandProps) {
  return (
    <button
      type="button"
      {...props}
      data-part="expand"
      aria-expanded={open}
      aria-controls={controls}
    />
  );
}

/** The row that opens under another. It goes right after the row with its button. */
export function TableDetail({
  id,
  open = false,
  ...props
}: ComponentPropsWithRef<'tr'> & { id: string; open?: boolean }) {
  return <tr {...props} id={id} hidden={!open} data-part="detail" />;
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
