import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { ComponentSize } from './primitives.js';
import type { IconName } from './essentials/icon-names.js';
import { styleOptions } from './essentials/options.js';

export { iconNames, type IconName } from './essentials/icon-names.js';
export { Navbar, Pagination, Slider, Toggle } from './essentials/controls.js';

export function Brand({
  mark,
  display,
  children,
  ...props
}: ComponentPropsWithRef<'a'> & {
  mark?: ReactNode;
  /** `mark` shows the symbol alone and keeps the name for assistive technology. */
  display?: 'full' | 'mark';
}) {
  return (
    <a {...props} {...styleOptions({ display })} data-ui="brand">
      {mark != null && (
        <span data-part="mark" aria-hidden="true">
          {mark}
        </span>
      )}
      <span>{children}</span>
    </a>
  );
}

export function Breadcrumbs({
  items,
  label = 'Breadcrumb',
  separator,
  ...props
}: ComponentPropsWithRef<'nav'> & {
  items: readonly { label: ReactNode; href?: string }[];
  label?: string;
  separator?: 'chevron' | 'slash';
}) {
  return (
    <nav
      {...props}
      {...styleOptions({ separator })}
      data-ui="breadcrumbs"
      aria-label={props['aria-label'] ?? label}
    >
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            {item.href ? (
              <a href={item.href} aria-current={i === items.length - 1 ? 'page' : undefined}>
                {item.label}
              </a>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Callout({
  tone,
  heading,
  icon,
  children,
  ...props
}: ComponentPropsWithRef<'aside'> & {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  heading: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <aside {...props} data-ui="callout" data-tone={tone}>
      {icon && (
        <span data-part="icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <div>
        <strong data-part="heading">{heading}</strong>
        <div data-part="body">{children}</div>
      </div>
    </aside>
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
  size?: ComponentSize;
  shape?: 'rectangle' | 'circle';
}) {
  return (
    <span
      {...props}
      {...styleOptions({ shape })}
      role="img"
      aria-label={label}
      data-ui="flag"
      data-country={country}
      data-size={size}
    >
      {country.toUpperCase()}
    </span>
  );
}

export function Heading({
  level = 2,
  size,
  ...props
}: ComponentPropsWithRef<'h2'> & { level?: 1 | 2 | 3 | 4 | 5 | 6; size?: ComponentSize | 'xl' }) {
  const Head = `h${level}` as const;
  return <Head {...props} data-ui="heading" data-size={size} />;
}

export function Icon({
  name,
  label,
  size,
  tone,
  ...props
}: ComponentPropsWithRef<'span'> & {
  name: IconName;
  label?: string;
  size?: ComponentSize;
  tone?: 'default' | 'muted' | 'accent';
}) {
  return (
    <span
      {...props}
      {...styleOptions({ tone })}
      data-ui="icon"
      data-icon={name}
      data-size={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export function Item({
  leading,
  trailing,
  description,
  children,
  ...props
}: ComponentPropsWithRef<'a'> & {
  leading?: ReactNode;
  trailing?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <a {...props} data-ui="item">
      {leading != null && <span data-part="leading">{leading}</span>}
      <span data-part="content">
        <strong>{children}</strong>
        {description != null && <small>{description}</small>}
      </span>
      {trailing != null && <span data-part="trailing">{trailing}</span>}
    </a>
  );
}

export function Profile({
  name,
  detail,
  avatar,
  ...props
}: Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  name: string;
  detail?: ReactNode;
  avatar: ReactNode;
}) {
  return (
    <span {...props} data-ui="profile">
      <span data-part="avatar" aria-hidden="true">
        {avatar}
      </span>
      <span data-part="identity">
        <strong>{name}</strong>
        {detail != null && <small>{detail}</small>}
      </span>
    </span>
  );
}

export function Radio(props: Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'>) {
  return <input {...props} data-ui="radio" type="radio" />;
}

export function RadioGroup({
  legend,
  layout,
  children,
  ...props
}: ComponentPropsWithRef<'fieldset'> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  legend?: ReactNode;
  layout?: 'list' | 'inline' | 'cards';
}) {
  return (
    <fieldset {...props} {...styleOptions({ variant: layout })} data-ui="radio-group">
      {legend != null && <legend>{legend}</legend>}
      {children}
    </fieldset>
  );
}

export function Skeleton({
  shape,
  animation,
  ...props
}: ComponentPropsWithRef<'span'> & {
  shape?: 'line' | 'avatar' | 'block';
  animation?: 'shimmer' | 'static';
}) {
  return (
    <span
      {...props}
      {...styleOptions({ animation })}
      data-ui="skeleton"
      data-shape={shape}
      aria-hidden="true"
    />
  );
}

export function Text({
  size,
  tone,
  ...props
}: ComponentPropsWithRef<'p'> & { size?: ComponentSize; tone?: 'default' | 'muted' | 'accent' }) {
  return <p {...props} data-ui="text" data-size={size} data-tone={tone} />;
}

export function Timeline({
  orientation,
  variant,
  ...props
}: ComponentPropsWithRef<'ol'> & {
  orientation?: 'vertical' | 'horizontal';
  variant?: 'steps' | 'activity';
}) {
  return <ol {...props} {...styleOptions({ orientation, variant })} data-ui="timeline" />;
}

export function TimelineItem({
  state,
  heading,
  children,
  ...props
}: ComponentPropsWithRef<'li'> & {
  state?: 'complete' | 'current' | 'upcoming';
  heading: ReactNode;
}) {
  return (
    <li
      {...props}
      data-state={state}
      aria-current={state === 'current' ? 'step' : props['aria-current']}
    >
      <strong>{heading}</strong>
      {children}
    </li>
  );
}
