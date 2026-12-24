import type { ComponentProps } from 'react';
import { styleOptions } from './essentials/options.js';
import { TipCluster } from './tips.js';

export function Stack(props: ComponentProps<'div'>) {
  return <div {...props} data-ui="stack" />;
}
export function Cluster({
  align,
  tips,
  ...props
}: ComponentProps<'div'> & {
  align?: 'between' | 'end';
  /** Show the `aria-label` of the icon buttons inside as a hint. */
  tips?: boolean;
}) {
  if (tips) return <TipCluster {...props} data-align={align} />;
  return <div {...props} data-ui="cluster" data-align={align} />;
}
export function CardHeader(props: ComponentProps<'div'>) {
  return <div {...props} data-part="header" />;
}
export function CardBody(props: ComponentProps<'div'>) {
  return <div {...props} data-part="body" />;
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
export function SettingsGroup(props: ComponentProps<'fieldset'>) {
  return <fieldset {...props} data-ui="settings-group" />;
}
export { SettingsRow } from './field.js';
