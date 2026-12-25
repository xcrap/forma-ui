import type { ComponentProps, ReactNode } from 'react';
import { styleOptions } from './essentials/options.js';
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
export function CardTitle(props: ComponentProps<'h3'>) {
  return <h3 {...props} data-part="title" />;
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
