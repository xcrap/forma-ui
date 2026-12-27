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
import { awaitedChild } from './awaited-child.js';
import { ButtonRoot } from './button-root.js';
import { Checkbox } from './checkbox.js';
import { Icon, RadioGroup } from './essentials.js';
import {
  heightOf,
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
import { NamedTable } from './insights/named-table.js';
import { NativeBox, NativeSelect } from './native-choice.js';
import type { Parts } from './parts.js';

export type ComponentSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type StatusTone = 'success' | 'warning' | 'danger' | 'info';
/** What a color means. Leave it out for the neutral look of a component. */
export type Tone = 'accent' | 'info' | 'success' | 'warning' | 'danger';
export type ButtonAppearance = 'solid' | 'soft' | 'outline' | 'ghost' | 'frameless';

/** The edges that a quiet button lines up with by what is seen of it. */
export type Inset =
  'start' | 'end' | 'block' | 'start end' | 'start block' | 'end block' | 'start end block';

export type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: ComponentSize | undefined;
  variant?: ButtonVariant | undefined;
  /** What the action means. It combines with every variant and appearance. */
  tone?: Tone | undefined;
  /** How much ink it takes. It wins over the look of `variant`. */
  appearance?: ButtonAppearance | undefined;
  /** As wide as its container. */
  fullWidth?: boolean | undefined;
  /** A number at the end, such as unread replies. */
  count?: ReactNode;
  /**
   * Show a spinner and ignore activation. The button keeps its width, name and focus. Without this
   * prop it does so by itself while a promise runs that `onClick` returns.
   */
  loading?: boolean | undefined;
  /**
   * Show a tick for a moment when the promise of `onClick` went well. A handler that catches an
   * error itself has to throw it again, or its button says that it worked.
   */
  doneTick?: boolean | undefined;
  /** A square button for one icon. Give it an `aria-label`. */
  iconOnly?: boolean | undefined;
  /**
   * Line up the words or the glyph of a quiet button with the edge around it, in place of the box
   * that nobody sees.
   */
  inset?: Inset | undefined;
  /** A text to copy, or a function that returns one or the promise of one. */
  copy?: string | (() => string | Promise<string>) | undefined;
  /** The id of the element to copy from. It is selected where the browser does not allow copying. */
  copyFrom?: string | undefined;
};

const buttonOptions = ({
  size,
  variant,
  tone,
  appearance,
  fullWidth,
  iconOnly,
  inset,
}: Pick<
  ButtonProps,
  'size' | 'variant' | 'tone' | 'appearance' | 'fullWidth' | 'iconOnly' | 'inset'
>) => ({
  ...styleOptions({
    size,
    variant,
    tone,
    appearance,
    'full-width': fullWidth,
    'icon-only': iconOnly,
    inset,
  }),
  'data-fui': 'button',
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

export function Button(all: ButtonProps) {
  const {
    size,
    variant,
    tone,
    appearance,
    fullWidth,
    count,
    iconOnly,
    inset,
    type = 'button',
    children,
    ...props
  } = all;
  const looks = buttonOptions({ size, variant, tone, appearance, fullWidth, iconOnly, inset });
  const content = withCount(children, count);
  // Only a button that a script answers needs one. Any other stays plain, also from a server. One
  // that is still undefined counts, or the button would lose the focus when it comes.
  if (['onClick', 'loading', 'copy', 'copyFrom', 'doneTick'].some((name) => name in all))
    return (
      <ButtonRoot {...props} {...looks} type={type}>
        {content}
      </ButtonRoot>
    );
  return (
    <button {...props} {...looks} type={type}>
      {content}
    </button>
  );
}

export type ButtonLinkProps = ComponentPropsWithRef<'a'> &
  Pick<
    ButtonProps,
    'size' | 'variant' | 'tone' | 'appearance' | 'fullWidth' | 'count' | 'iconOnly' | 'inset'
  > & {
    /** The link component of your router. It receives every prop of the link. */
    linkAs?: ElementType | undefined;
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
  inset,
  linkAs: Link = 'a',
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      {...props}
      {...buttonOptions({ size, variant, tone, appearance, fullWidth, iconOnly, inset })}
    >
      {withCount(children, count)}
    </Link>
  );
}

export type BadgeProps = Omit<ComponentPropsWithRef<'span'>, 'ref'> & {
  ref?: Ref<HTMLElement> | undefined;
  /** What the color means. */
  tone?: Tone | undefined;
  /** The older name of `tone`. */
  variant?: BadgeVariant | undefined;
  /** `frameless` is the dot and the word alone, in line with the text around them. */
  appearance?: 'soft' | 'solid' | 'outline' | 'frameless' | undefined;
  size?: ComponentSize | undefined;
  dot?: boolean | undefined;
  /** A number in place of words. */
  count?: number | undefined;
  /** The highest number to show. `99` turns 120 into 99+. */
  max?: number | undefined;
  /** On the corner of the button or the avatar that it stands in. */
  placement?: 'corner' | undefined;
  /** Makes it a link. With `onClick` alone it is a button. */
  href?: string | undefined;
  /** An arrow at the end, for a badge that opens a menu. */
  indicator?: boolean | undefined;
  onRemove?: (() => void) | undefined;
  /** The name of the button that removes it. */
  removeLabel?: string | undefined;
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
      data-fui="badge"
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
  layout?: 'panel' | 'media' | undefined;
  size?: ComponentSize | undefined;
  appearance?: 'outline' | 'soft' | 'frameless' | undefined;
  tone?: Tone | undefined;
  selected?: boolean | undefined;
  /** As wide as its container, for a panel. */
  fullWidth?: boolean | undefined;
};

export function Card({ layout, size, appearance, tone, selected, fullWidth, ...props }: CardProps) {
  return (
    <div
      {...props}
      {...styleOptions({ layout, size, appearance, tone, selected, 'full-width': fullWidth })}
      data-fui="card"
    />
  );
}

/** The link in the title of a card. It covers the card, so the whole of it can be pressed. */
export function CardLink(props: ComponentPropsWithRef<'a'>) {
  return <a {...props} data-part="link" />;
}

export { Field };
export type { CheckboxGroupProps, FieldMessages, FieldProps } from './field.js';

/** The older name of `size`. Every control still takes it. */
export type ControlSizeProps = { controlSize?: ComponentSize | undefined };
export type { ControlLooks, FieldLooks };
export type InputProps = Omit<ComponentPropsWithRef<'input'>, 'size'> &
  FieldLooks & {
    /**
     * A button at the end that empties it. The input then stands in an InputGroup, which takes the
     * `className` and the `style`. `false` keeps the group, so that an input which gets its button
     * later does not lose the focus.
     */
    clearable?: boolean | undefined;
    /** A button at the end that copies what is in it, also with `readOnly`. In a group as well. */
    copyable?: boolean | undefined;
    /** Show that the value is being checked. `false` keeps the group as well. */
    loading?: boolean | undefined;
  };

export function Input({ clearable, copyable, loading, ...props }: InputProps) {
  const [looks, input] = takeLooks(props);
  if (clearable === undefined && copyable === undefined && loading === undefined)
    return <input {...input} {...looks} data-fui="input" />;
  const { tone, appearance, fullWidth } = props;
  const { className, style, ...control } = input;
  return (
    <InputGroup
      size={heightOf(props)}
      {...{ className, style, tone, appearance, fullWidth, clearable, copyable, loading }}
    >
      <input {...control} data-fui="input" />
    </InputGroup>
  );
}

export type SelectProps = Omit<ComponentPropsWithRef<'select'>, 'size'> & FieldLooks;

export function Select(props: SelectProps) {
  const [looks, select] = takeLooks(props, true);
  return <NativeSelect {...select} {...looks} data-fui="select" />;
}

export type TextareaProps = ComponentPropsWithRef<'textarea'> &
  FieldLooks & {
    /** `auto` makes it as tall as its text. */
    resize?: 'vertical' | 'fixed' | 'auto' | undefined;
    /** With `resize="auto"`: the most lines it shows before it scrolls. */
    maxRows?: number | undefined;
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
      data-fui="textarea"
    />
  );
}

export { InputGroup };
export type { InputGroupProps };

export function InputAddon(props: ComponentPropsWithRef<'span'>) {
  return <span {...props} data-part="addon" />;
}

type ControlProps = {
  id?: string | undefined;
  required?: boolean | undefined;
  role?: string | undefined;
  children?: ReactNode;
  'aria-labelledby'?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: ComponentPropsWithRef<'input'>['aria-invalid'] | undefined;
};
type FieldPart = ReactElement<ControlProps>;

// These are functions, because a list at the top of the file holds on to every component in it. One
// Button would then bring them all.
const isOneOf = (type: unknown, ...list: unknown[]) => list.includes(type);
const isControl = (type: unknown) =>
  isOneOf(type, 'input', 'select', 'textarea', 'progress', 'meter') ||
  isOneOf(type, Input, Select, Textarea, Checkbox, Switch, Progress);
/** Groups of radios, which hand `required` on to them. */
const isChoice = (type: unknown) => isOneOf(type, RadioGroup, Segmented);
const isGroup = (type: unknown) => isChoice(type) || isOneOf(type, 'fieldset', CheckboxGroup);
/** What stands beside a control and is never the control itself. */
const isExtra = (type: unknown) => isOneOf(type, 'button', 'svg', Button, Icon, InputAddon);

/**
 * The elements a label can be for. `known` ones are controls and groups. An `unknown` one is a
 * component that may pass the props on to its own control.
 */
function findControls(node: ReactNode) {
  const known: FieldPart[] = [];
  const unknown: FieldPart[] = [];
  // Not Children.forEach, which throws when a component takes plain objects as children.
  for (const part of [node].flat(Infinity as 1)) {
    if (!isValidElement<ControlProps>(part) || isExtra(part.type)) continue;
    const { children, role } = part.props;
    const holder = part.type === InputGroup || part.type === Fragment;
    if (isControl(part.type) || isGroup(part.type) || (!holder && role?.endsWith('group'))) {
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
  id?: string | undefined;
  hint?: ReactNode;
  /**
   * Shown below the control, which is then marked as invalid. For what only you can know, like an
   * answer from the server. `messages` has the words for the rules on the control itself.
   */
  error?: ReactNode;
  /** Marks the label and requires the control. Radios of your own need it too. */
  required?: boolean | undefined;
  /** Marks the label, with a word of your own if you pass one. */
  optional?: boolean | string | undefined;
  /** Keep the label for assistive technology only, where the place says what the control is. */
  hideLabel?: boolean | undefined;
  /** Count the characters against the `maxLength` of the control. */
  showCount?: boolean | undefined;
  /** Count against this number instead. People can type past it, and are told by how much. */
  characterLimit?: number | undefined;
  /**
   * One control or one group of choices, also inside an InputGroup, a Tooltip or a fragment.
   * Your own component has to pass id, required and the aria attributes on.
   */
  children: ReactElement;
  parts?: Parts<{ label: 'label'; hint: 'small'; count: 'small'; error: 'small' }> | undefined;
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
  children: child,
  ...props
}: FormFieldProps) {
  const children = awaitedChild(child);
  const generated = useId();
  const { known, unknown } = findControls(children);
  const target = known[0] ?? (unknown.length === 1 ? unknown[0] : undefined);
  const own = target?.props ?? {};
  const control = own.id ?? id ?? generated;
  const hintId = hint ? control + '-hint' : undefined;
  const errorId = error ? control + '-error' : undefined;
  const describedBy = [own['aria-describedby'], hintId, errorId].filter(Boolean).join(' ');
  // A label names a control by pointing at it. Anything else may be a group, which it cannot name.
  const labelId = target && !isControl(target.type) ? control + '-label' : undefined;
  const connected =
    target &&
    cloneElement(target, {
      id: control,
      // The attribute is for controls. Our own groups hand it on, and no other fieldset can.
      required:
        typeof target.type === 'string' && !isControl(target.type)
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
        group={!!target && isGroup(target.type)}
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

export type SwitchProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'size' | 'children'> &
  ControlLooks & {
    /** Short words inside the track, one for each state. Give both. */
    onLabel?: string | undefined;
    offLabel?: string | undefined;
    /** A tick or a cross on the thumb. */
    mark?: boolean | undefined;
  };

export function Switch({ onLabel, offLabel, mark, ...props }: SwitchProps) {
  const [looks, input] = takeLooks(props);
  return (
    <NativeBox
      {...input}
      {...looks}
      {...styleOptions({ on: onLabel, off: offLabel, mark })}
      {...{ switch: '' }}
      type="checkbox"
      role="switch"
      data-fui="switch"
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
  stroke?: 'solid' | 'dashed' | undefined;
  orientation?: 'horizontal' | 'vertical' | undefined;
  tone?: Tone | undefined;
  /** Where the words between the lines stand. */
  align?: 'start' | 'center' | 'end' | undefined;
  ref?: Ref<HTMLHRElement & HTMLDivElement> | undefined;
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
      <div {...props} {...look} data-fui="separator">
        <span>{children}</span>
      </div>
    );
  return (
    <hr
      {...props}
      {...look}
      aria-orientation={orientation ?? props['aria-orientation']}
      data-fui="separator"
    />
  );
}

export { TableScroll, type TableScrollProps } from './insights/table-scroll.js';

export type TableProps = ComponentPropsWithRef<'table'> & {
  size?: ComponentSize | undefined;
  density?: 'comfortable' | 'compact' | undefined;
  /** Lines between rows by default, `grid` between columns as well. */
  dividers?: 'rows' | 'grid' | 'none' | undefined;
  /** On a phone, `cards` turns each row into a block with the names of the columns inside. */
  narrow?: 'scroll' | 'cards' | undefined;
  /** Checkboxes in the first column select rows. Needs a `TableFrame` around the table. */
  selectable?: boolean | undefined;
  /** Header buttons order the rows on the page. Needs a `TableFrame` around the table. */
  sortable?: boolean | undefined;
  /** Column widths change by dragging and with the arrow keys. Needs a `TableFrame`. */
  resizable?: boolean | undefined;
  /** New rows are on their way. The old ones stay and step back. */
  loading?: boolean | undefined;
  /** By itself a table has no box and lines up with the text around it. `framed` draws one. */
  appearance?: 'plain' | 'striped' | 'framed' | 'frameless' | undefined;
  /** `quiet` fields look like the text around them until the pointer or the keys reach them. */
  fields?: 'framed' | 'quiet' | undefined;
  /** Rows that do something answer the pointer. Pass `true` for others, or `false` for none. */
  hover?: boolean | undefined;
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
  const Root = narrow === 'cards' ? CardTable : NamedTable;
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
      data-fui="table"
    />
  );
}

export type TableRowProps = ComponentPropsWithRef<'tr'> & {
  tone?: StatusTone | undefined;
  selected?: boolean | undefined;
  /** Steps back, such as an order that was cancelled. */
  muted?: boolean | undefined;
};

export function TableRow({ tone, selected, muted, ...props }: TableRowProps) {
  return <tr {...props} {...styleOptions({ tone, selected, muted })} />;
}

export type TableExpandProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  /** The id of the `TableDetail` that it opens. */
  controls: string;
  open?: boolean | undefined;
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

export type TableDetailProps = ComponentPropsWithRef<'tr'> & {
  id: string;
  open?: boolean | undefined;
  /** From edge to edge, such as for a table, and not under the name of the row. */
  fullWidth?: boolean | undefined;
};

/** The row that opens under another. It goes right after the row with its button. */
export function TableDetail({ id, open = false, fullWidth, ...props }: TableDetailProps) {
  return (
    <tr
      {...props}
      {...styleOptions({ 'full-width': fullWidth })}
      id={id}
      hidden={!open}
      data-part="detail"
    />
  );
}

export type SortDirection = 'ascending' | 'descending' | 'none';
export type TableSortHeaderProps = ComponentPropsWithRef<'th'> & {
  direction?: SortDirection | undefined;
  /** Called when the reader asks for another order. The rows stay under your control. */
  onSort?: (() => void) | undefined;
};

export function TableSortHeader({
  direction = 'none',
  onSort,
  children,
  ...props
}: TableSortHeaderProps) {
  return (
    <th scope="col" {...props} aria-sort={direction === 'none' ? undefined : direction}>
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
