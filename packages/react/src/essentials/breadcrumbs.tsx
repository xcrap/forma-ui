'use client';
import type { ComponentPropsWithRef, ElementType, ReactNode } from 'react';
import type { Parts } from '../parts.js';
import type { ComponentSize } from '../primitives.js';
import { useWords } from '../words.js';
import { MoreSteps } from './controls.js';
import { styleOptions } from './options.js';

export function Breadcrumbs({
  items,
  label,
  separator,
  size,
  maxItems,
  truncate,
  linkAs: Link = 'a',
  parts,
  ...props
}: ComponentPropsWithRef<'nav'> & {
  items: readonly { label: ReactNode; href?: string | undefined }[];
  label?: string | undefined;
  separator?: 'chevron' | 'slash' | undefined;
  size?: ComponentSize | undefined;
  /** More steps than this wait in a menu after the first one. */
  maxItems?: number | undefined;
  /** Stay on one line, and cut long names. */
  truncate?: boolean | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  /** `current` is a last step without an `href`, and `more` the button with the dots. */
  parts?:
    | Parts<{
        list: 'ol';
        item: 'li';
        link: 'a';
        current: 'span';
        more: 'button';
        panel: 'div';
      }>
    | undefined;
}) {
  const word = useWords('breadcrumbs');
  const folds = maxItems !== undefined && items.length > Math.max(2, maxItems);
  // The first step, the dots, and as many of the last ones as there is room for.
  const tail = folds ? items.length - Math.max(1, maxItems - 2) : 1;
  return (
    <nav
      {...props}
      {...styleOptions({ separator, size, truncate })}
      data-fui="breadcrumbs"
      aria-label={props['aria-label'] ?? label ?? word('label')}
    >
      <ol {...parts?.list}>
        {items.map((item, i) => {
          const current = i === items.length - 1 ? 'page' : undefined;
          return i > 0 && i < tail ? (
            i === 1 && (
              <li {...parts?.item} key={i}>
                <MoreSteps steps={items.slice(1, tail)} linkAs={Link} parts={parts} />
              </li>
            )
          ) : (
            <li {...parts?.item} key={i}>
              {item.href ? (
                <Link {...parts?.link} href={item.href} aria-current={current}>
                  {item.label}
                </Link>
              ) : (
                <span {...(current && parts?.current)} aria-current={current}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
