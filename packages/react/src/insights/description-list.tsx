import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { Parts } from '../parts.js';
import type { ComponentSize } from '../primitives.js';
import { styleOptions } from '../essentials/options.js';

export type DescriptionListProps = ComponentPropsWithRef<'dl'> & {
  /** `inline` puts terms beside their details and stacks them when space runs out. */
  layout?: 'inline' | 'stacked' | 'grid' | undefined;
  dividers?: boolean | undefined;
  size?: ComponentSize | undefined;
  /** `end` puts the details under each other at the end, for amounts. */
  align?: 'start' | 'end' | undefined;
  /** The most columns of a `grid`. A narrow list has fewer. */
  columns?: 2 | 3 | 4 | undefined;
};

export function DescriptionList({
  layout,
  dividers,
  size,
  align,
  columns,
  ...props
}: DescriptionListProps) {
  return (
    <dl
      {...props}
      {...styleOptions({ layout, dividers, size, align, columns })}
      data-fui="description-list"
    />
  );
}

export type DescriptionItemProps = ComponentPropsWithRef<'div'> & {
  term: ReactNode;
  /** A small button or link at the end of the row. */
  action?: ReactNode;
  /** The sum of the rows above it. */
  total?: boolean | undefined;
  parts?: Parts<{ term: 'dt'; details: 'dd'; action: 'dd' }> | undefined;
};

export function DescriptionItem({
  term,
  action,
  total,
  parts,
  children,
  ...props
}: DescriptionItemProps) {
  return (
    <div {...props} data-part={total ? 'total' : undefined}>
      <dt {...parts?.term}>{term}</dt>
      <dd {...parts?.details}>{children}</dd>
      {action != null && (
        <dd {...parts?.action} data-part="action">
          {action}
        </dd>
      )}
    </div>
  );
}
