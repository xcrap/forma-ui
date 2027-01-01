import type {
  ComponentPropsWithRef,
  CSSProperties,
  ElementType,
  MouseEventHandler,
  ReactNode,
  Ref,
} from 'react';
import { Avatar, type Presence } from './essentials/avatar.js';
import { NativeBox } from './native-choice.js';
import { join, type Parts } from './parts.js';
import type { ComponentSize, Tone } from './primitives.js';
import type { IconName } from './essentials/icon-names.js';
import { styleOptions, takeLooks, type ControlLooks } from './essentials/options.js';

export { iconNames, type IconName } from './essentials/icon-names.js';
export { Breadcrumbs } from './essentials/breadcrumbs.js';
export { HoldButton, type HoldButtonProps } from './essentials/hold-button.js';
export { ItemList } from './essentials/item-list.js';
export { Knob, type KnobProps, type KnobState } from './essentials/knob.js';
export { Ruler, type RulerProps } from './essentials/ruler.js';
export { Link, type LinkProps } from './essentials/link.js';
export { Navbar, Pagination, RadioGroup, Slider, Toggle } from './essentials/controls.js';
export type {
  NavbarProps,
  PaginationProps,
  RadioGroupProps,
  SliderProps,
  ToggleProps,
} from './essentials/controls.js';
export { Callout, type CalloutProps } from './essentials/callout.js';
export { SwipeAction, SwipeList, SwipeListItem } from './essentials/swipe-list.js';
export type {
  SwipeActionDetails,
  SwipeActionProps,
  SwipeListItemProps,
  SwipeListProps,
} from './essentials/swipe-list.js';

export function Brand({
  mark,
  size,
  display,
  linkAs: Link = 'a',
  parts,
  children,
  ...props
}: ComponentPropsWithRef<'a'> & {
  mark?: ReactNode;
  size?: ComponentSize | undefined;
  /** `mark` shows the symbol alone and keeps the name for assistive technology. */
  display?: 'full' | 'mark' | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  parts?: Parts<{ mark: 'span' }> | undefined;
}) {
  return (
    <Link {...props} {...styleOptions({ size, display })} data-fui="brand">
      {mark != null && (
        <span {...parts?.mark} data-part="mark" aria-hidden="true">
          {mark}
        </span>
      )}
      <span>{children}</span>
    </Link>
  );
}

export function Flag({
  country,
  label,
  size,
  shape,
  ...props
}: ComponentPropsWithRef<'span'> & {
  country: string;
  label: string;
  /** `text` makes it as high as the text around it. */
  size?: ComponentSize | 'text' | undefined;
  shape?: 'rectangle' | 'circle' | undefined;
}) {
  return (
    <span
      {...props}
      {...styleOptions({ shape })}
      role="img"
      aria-label={label}
      data-fui="flag"
      data-country={country}
      data-size={size}
    >
      {country.toUpperCase()}
    </span>
  );
}

interface CopyOptions {
  /** What the color means. `muted` steps back. */
  tone?: 'default' | 'muted' | Tone | undefined;
  align?: 'start' | 'center' | 'end' | undefined;
  /** Cut after this many lines, with an ellipsis. The whole text stays readable to assistive technology. */
  lines?: 1 | 2 | 3 | 4 | undefined;
}

export function Heading({
  level = 2,
  size,
  tone,
  align,
  lines,
  ...props
}: ComponentPropsWithRef<'h2'> &
  CopyOptions & {
    level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
    size?: ComponentSize | 'xl' | '2xl' | 'display' | undefined;
  }) {
  const Head = `h${level}` as const;
  return <Head {...props} {...styleOptions({ size, tone, align, lines })} data-fui="heading" />;
}

export type IconProps = ComponentPropsWithRef<'span'> & {
  /** One of the built-in icons. Leave it out for a drawing of your own. */
  name?: IconName | undefined;
  /** The address of an SVG file. Its shape takes the color of the text. */
  src?: string | undefined;
  /** An `<svg>` element, for a drawing with colors of its own. */
  children?: ReactNode;
  label?: string | undefined;
  /** `text` makes it as high as the text around it. */
  size?: ComponentSize | 'text' | undefined;
  tone?: 'default' | 'muted' | Tone | undefined;
};

export function Icon({ name, src, label, size, tone, style, ...props }: IconProps) {
  // An address with a quote would end here, and the rest of it would be more styles.
  const address = src?.replace(/["\\\n\r\f]/g, (mark) => `\\${mark.charCodeAt(0).toString(16)} `);
  const image = src && ({ '--fui-icon-image': `url("${address}")` } as CSSProperties);
  return (
    <span
      {...props}
      {...styleOptions({ size, tone, icon: name ?? (src && 'custom') })}
      style={image ? { ...style, ...image } : style}
      data-fui="icon"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export type ItemProps = Omit<ComponentPropsWithRef<'a'>, 'ref' | 'onClick'> & {
  ref?: Ref<HTMLElement> | undefined;
  leading?: ReactNode;
  trailing?: ReactNode;
  description?: ReactNode;
  /** Buttons at the end. They stand beside the link of the row, not in it. */
  actions?: ReactNode;
  /** With `href` the item is a link, with this alone a button, and with neither a plain row. */
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  /** Framed on a surface by default. */
  appearance?: 'outline' | 'soft' | 'ghost' | undefined;
  selected?: boolean | undefined;
  disabled?: boolean | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  /** With `actions`, `link` is the link or button in the row. */
  parts?:
    | Parts<{ leading: 'span'; content: 'span'; link: 'a'; trailing: 'span'; actions: 'span' }>
    | undefined;
};

export function Item({
  leading,
  trailing,
  description,
  actions,
  size,
  tone,
  appearance,
  selected,
  disabled,
  href,
  target,
  rel,
  onClick,
  linkAs = 'a',
  parts,
  children,
  ref,
  ...props
}: ItemProps) {
  const link = { href: disabled ? undefined : href, target, rel, onClick };
  const kind = href != null ? 'a' : onClick ? 'button' : 'div';
  const state =
    kind === 'button'
      ? { type: 'button', disabled, 'aria-pressed': selected, onClick }
      : { 'aria-disabled': disabled || undefined, 'aria-current': selected || undefined };
  // One element to type. What only a link or a button has is added to it. A router's own link cannot
  // do without an address.
  const Kind = kind === 'a' && !disabled ? linkAs : kind;
  const Row = (actions == null ? Kind : 'div') as 'div';
  const inside = actions != null && kind !== 'div';
  const Title = Kind as 'a';
  return (
    <Row
      {...(actions == null && kind === 'a' && link)}
      {...(actions == null && (state as object))}
      {...(props as ComponentPropsWithRef<'div'>)}
      {...styleOptions({ size, tone, appearance, selected })}
      ref={ref as Ref<HTMLDivElement>}
      data-fui="item"
    >
      {leading != null && (
        <span {...parts?.leading} data-part="leading">
          {leading}
        </span>
      )}
      <span {...parts?.content} data-part="content">
        <strong>
          {inside ? (
            <Title
              {...join(parts?.link, { ...(kind === 'a' && link), ...(state as object) })}
              data-part="link"
            >
              {children}
            </Title>
          ) : (
            children
          )}
        </strong>
        {description != null && <small>{description}</small>}
      </span>
      {trailing != null && (
        <span {...parts?.trailing} data-part="trailing">
          {trailing}
        </span>
      )}
      {actions != null && (
        <span {...parts?.actions} data-part="actions">
          {actions}
        </span>
      )}
    </Row>
  );
}

/*
  `role="list"` is what the element is already. Safari takes that away from a list without bullets,
  so each of ours says it again.
*/

export type ProfileProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  name: string;
  detail?: ReactNode;
  /** An avatar of your own. By default one is made from the name and `src`. */
  avatar?: ReactNode;
  src?: string | undefined;
  presence?: Presence | undefined;
  size?: ComponentSize | undefined;
  orientation?: 'horizontal' | 'vertical' | undefined;
  parts?: Parts<{ avatar: 'span'; identity: 'span' }> | undefined;
};

export function Profile({
  name,
  detail,
  avatar,
  src,
  presence,
  size,
  orientation,
  parts,
  ...props
}: ProfileProps) {
  return (
    <span {...props} {...styleOptions({ size, orientation })} data-fui="profile">
      {/* The name stands beside it, so the picture only says whether the person is there. */}
      <span
        {...parts?.avatar}
        data-part="avatar"
        aria-hidden={presence && avatar == null ? undefined : true}
      >
        {avatar ?? <Avatar name={name} alt="" src={src} presence={presence} />}
      </span>
      <span {...parts?.identity} data-part="identity">
        <strong>{name}</strong>
        {detail != null && <small>{detail}</small>}
      </span>
    </span>
  );
}

export type RadioProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'size' | 'children'> &
  ControlLooks;

export function Radio(props: RadioProps) {
  const [looks, input] = takeLooks(props);
  return <NativeBox {...input} {...looks} data-fui="radio" type="radio" />;
}

export type SkeletonProps = ComponentPropsWithRef<'span'> & {
  /** `text` is as tall as the lines around it, so the words that arrive move nothing. */
  shape?: 'line' | 'text' | 'avatar' | 'button' | 'block' | undefined;
  /** The size of the avatar or button it stands for. */
  size?: ComponentSize | undefined;
  /** How many lines of text. The last of several is shorter. */
  lines?: number | undefined;
  animation?: 'shimmer' | 'pulse' | 'static' | undefined;
  /** The real thing with sample content, for a placeholder of exactly its size. */
  children?: ReactNode;
};

export function Skeleton({ shape, size, lines, animation, children, ...props }: SkeletonProps) {
  return (
    <span
      {...props}
      {...styleOptions({ animation, size })}
      data-fui="skeleton"
      data-shape={lines ? 'text' : shape}
      aria-hidden="true"
    >
      {lines ? Array.from({ length: lines }, (_, line) => <span key={line} />) : children}
    </span>
  );
}

export function Text({
  layout,
  paragraphs,
  as: Copy = layout ? 'div' : 'p',
  size,
  tone,
  align,
  lines,
  ...props
}: ComponentPropsWithRef<'p'> &
  CopyOptions & {
    /** The element, such as `span`, `li` or `blockquote`. */
    as?: ElementType | undefined;
    /** Sets the plain headings, lists, quotes and pictures that an editor or a CMS puts inside. */
    layout?: 'article' | undefined;
    /** In an article, `indent` marks a new paragraph by its first line and not by a space. */
    paragraphs?: 'indent' | undefined;
    size?: ComponentSize | undefined;
  }) {
  return (
    <Copy
      {...props}
      {...styleOptions({ size, tone, align, lines, layout, paragraphs })}
      data-fui="text"
    />
  );
}

export function Timeline({
  size,
  orientation,
  variant,
  times,
  ...props
}: ComponentPropsWithRef<'ol'> & {
  size?: ComponentSize | undefined;
  orientation?: 'vertical' | 'horizontal' | undefined;
  variant?: 'steps' | 'activity' | undefined;
  /** `start` puts the times in a column before the marks, where there is room for one. */
  times?: 'start' | undefined;
}) {
  return (
    <ol
      role="list"
      {...props}
      {...styleOptions({ size, orientation, variant, times })}
      data-fui="timeline"
    />
  );
}

export function TimelineItem({
  state,
  tone,
  icon,
  heading,
  time,
  dateTime,
  parts,
  children,
  ...props
}: ComponentPropsWithRef<'li'> & {
  state?: 'complete' | 'current' | 'upcoming' | undefined;
  /** What kind of event it was, such as `danger` for one that failed. */
  tone?: Tone | undefined;
  /** An icon in a larger circle instead of the dot. */
  icon?: ReactNode;
  heading: ReactNode;
  /** When it happened, as people read it. */
  time?: ReactNode;
  /** The same moment for machines, such as `2027-01-14T09:15`. */
  dateTime?: string | undefined;
  parts?: Parts<{ icon: 'span'; heading: 'strong'; time: 'time' }> | undefined;
}) {
  return (
    <li
      {...props}
      {...styleOptions({ state, tone })}
      aria-current={state === 'current' ? 'step' : props['aria-current']}
    >
      {icon != null && (
        <span {...parts?.icon} data-part="icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <strong {...parts?.heading}>{heading}</strong>
      {time != null && (
        <time {...parts?.time} dateTime={dateTime}>
          {time}
        </time>
      )}
      {children}
    </li>
  );
}

/** The events of one day under its name. */
export function TimelineGroup({
  heading,
  level = 3,
  size,
  times,
  children,
  ...props
}: ComponentPropsWithRef<'li'> & {
  heading: ReactNode;
  /** The heading level that fits the page around it. */
  level?: 2 | 3 | 4 | undefined;
  size?: ComponentSize | undefined;
  times?: 'start' | undefined;
}) {
  const Title = `h${level}` as const;
  return (
    <li {...props} data-part="group">
      <Title>{heading}</Title>
      <Timeline size={size} times={times}>
        {children}
      </Timeline>
    </li>
  );
}
