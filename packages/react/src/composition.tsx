import type { ComponentProps } from 'react';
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
