import type { ComponentPropsWithRef, ReactNode } from 'react';
import { styleOptions } from '../essentials/options.js';

export type DescriptionListProps = ComponentPropsWithRef<'dl'> & {
  /** `inline` puts terms beside their details and stacks them when space runs out. */
  layout?: 'inline' | 'stacked' | 'grid';
  dividers?: boolean;
};

export function DescriptionList({ layout, dividers, ...props }: DescriptionListProps) {
  return <dl {...props} {...styleOptions({ layout, dividers })} data-ui="description-list" />;
}

export type DescriptionItemProps = ComponentPropsWithRef<'div'> & {
  term: ReactNode;
  /** A small button or link at the end of the row. */
  action?: ReactNode;
};

export function DescriptionItem({ term, action, children, ...props }: DescriptionItemProps) {
  return (
    <div {...props}>
      <dt>{term}</dt>
      <dd>{children}</dd>
      {action != null && <dd data-part="action">{action}</dd>}
    </div>
  );
}
