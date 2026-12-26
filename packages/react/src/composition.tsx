import type { ComponentProps, ReactNode } from 'react';
import { styleOptions } from './essentials/options.js';
import type { Parts } from './parts.js';
import type { ComponentSize } from './primitives.js';
import { TipCluster } from './tips.js';

export function Stack(props: ComponentProps<'div'>) {
  return <div {...props} data-fui="stack" />;
}
export function Cluster({
  align,
  tips,
  ...props
}: ComponentProps<'div'> & {
  align?: 'between' | 'end' | undefined;
  /** Show the `aria-label` of the icon buttons inside as a hint. */
  tips?: boolean | undefined;
}) {
  if (tips) return <TipCluster {...props} data-align={align} />;
  return <div {...props} data-fui="cluster" data-align={align} />;
}
export type PageHeaderProps = Omit<ComponentProps<'header'>, 'title'> & {
  title: ReactNode;
  /** The level of the title among the headings of the page. */
  level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  /** Over the title: `Breadcrumbs`, or a `Link` back to the list. */
  above?: ReactNode;
  /** After the last word of the title, such as one or two badges. */
  beside?: ReactNode;
  /** A number after the title, as large as the title and quieter. */
  count?: ReactNode;
  /** One or two lines under the title. */
  description?: ReactNode;
  /** Buttons at the end. They go under the text where both do not fit, and stay in one piece. */
  actions?: ReactNode;
  size?: ComponentSize | undefined;
  /** A quiet line under it all. */
  divider?: boolean | undefined;
  /** What belongs to the head and stands below it: tabs or a filter bar. */
  children?: ReactNode;
  parts?:
    | Parts<{
        above: 'div';
        heading: 'div';
        title: 'h1';
        beside: 'span';
        count: 'span';
        description: 'p';
        actions: 'div';
        below: 'div';
      }>
    | undefined;
};

/** The head of a page: where it is, what it is and what can be done here. */
export function PageHeader({
  title,
  level = 1,
  above,
  beside,
  count,
  description,
  actions,
  size,
  divider,
  children,
  parts,
  ...props
}: PageHeaderProps) {
  const Title = `h${level}` as const;
  return (
    <header {...props} {...styleOptions({ size, divider })} data-fui="page-header">
      {above != null && (
        <div {...parts?.above} data-part="above">
          {above}
        </div>
      )}
      <div {...parts?.heading} data-part="heading">
        <Title {...parts?.title} data-part="title">
          {title}
        </Title>
        {count != null && (
          <>
            {' '}
            <span {...parts?.count} data-part="count">
              {count}
            </span>
          </>
        )}
        {beside != null && (
          <>
            {' '}
            <span {...parts?.beside} data-part="beside">
              {beside}
            </span>
          </>
        )}
        {description != null && (
          <p {...parts?.description} data-part="description">
            {description}
          </p>
        )}
      </div>
      {actions != null && (
        <div {...parts?.actions} data-part="actions">
          {actions}
        </div>
      )}
      {children != null && (
        <div {...parts?.below} data-part="below">
          {children}
        </div>
      )}
    </header>
  );
}
export function CardHeader({
  actions,
  children,
  ...props
}: ComponentProps<'div'> & {
  /** Buttons at the end. They go under the title where both do not fit. */
  actions?: ReactNode;
}) {
  return (
    <div {...props} data-part="header">
      {actions == null ? (
        children
      ) : (
        <>
          <div>{children}</div>
          <div data-part="actions">{actions}</div>
        </>
      )}
    </div>
  );
}
export function CardBody({
  flush,
  ...props
}: ComponentProps<'div'> & {
  /** Without padding, for a table or a list that brings its own. */
  flush?: boolean | undefined;
}) {
  return <div {...props} {...styleOptions({ flush })} data-part="body" />;
}
export function CardFooter(props: ComponentProps<'div'>) {
  return <div {...props} data-part="footer" />;
}
export function CardTitle({
  level = 3,
  ...props
}: ComponentProps<'h3'> & {
  /** The level of the title among the headings of the page. It looks the same at each. */
  level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
}) {
  const Title = `h${level}` as const;
  return <Title {...props} data-part="title" />;
}
export function Description(props: ComponentProps<'p'>) {
  return <p {...props} data-part="description" />;
}
/** Related rows under one `<legend>`. */
export function SettingsGroup({
  layout,
  ...props
}: ComponentProps<'fieldset'> & {
  /** `cards` frames every row, with the options that belong to it. */
  layout?: 'list' | 'cards' | undefined;
}) {
  return <fieldset {...props} data-fui="settings-group" data-layout={layout} />;
}
/** Settings that depend on the SettingsRow before it, and show while that one is on. */
export function SettingsOptions(props: ComponentProps<'div'>) {
  return <div {...props} data-part="options" />;
}
export { SettingsRow } from './field.js';
