import type { ComponentProps } from 'react';
import { styleOptions } from './essentials/options.js';

export function Stack(props: ComponentProps<'div'>) {
  return <div {...props} data-ui="stack" />;
}
export function Cluster({
  align,
  ...props
}: ComponentProps<'div'> & { align?: 'between' | 'end' }) {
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
/** A label that holds one text block and one switch, checkbox or select. */
export function SettingsRow({
  controlPosition,
  ...props
}: ComponentProps<'label'> & { controlPosition?: 'leading' | 'trailing' }) {
  return (
    <label {...props} {...styleOptions({ position: controlPosition })} data-ui="settings-row" />
  );
}
