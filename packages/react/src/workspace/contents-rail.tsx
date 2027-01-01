'use client';
import { useImperativeHandle, type ComponentPropsWithRef, type ReactNode } from 'react';
import { contentsRailBehaviors } from 'formafui/behaviors';
import { styleOptions } from '../essentials/options.js';
import { keyed } from '../keyed.js';
import { join, type PartProps, type Parts } from '../parts.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export interface ContentsRailItem {
  label: ReactNode;
  /** The id of the heading, after a `#`. */
  href: string;
  /** The smaller headings below it. */
  items?: readonly ContentsRailItem[] | undefined;
  /** Attributes for this link alone, such as `data-testid`. */
  props?: PartProps<'a'> | undefined;
}

export type ContentsRailProps = Omit<ComponentPropsWithRef<'nav'>, 'children'> & {
  /** Names the list for assistive technology. “On this page” when it is left out. */
  label?: string | undefined;
  /** The headings. They are on the page before any script, as a plain list of links. */
  items?: readonly ContentsRailItem[] | undefined;
  /** In place of `items`: the id of an element. The list is made from the headings in it. */
  article?: string | undefined;
  /** Which headings to take from the `article`, as a selector: `h2, h3`. */
  headings?: string | undefined;
  /** At which edge of the text the lines stand. `end` is the default. */
  placement?: 'start' | 'end' | undefined;
  face?: 'lines' | 'dots' | undefined;
  /** `list` is always open, in a column of its own. On a small screen it folds like the other. */
  layout?: 'rail' | 'list' | undefined;
  parts?: Parts<{ list: 'ol'; item: 'li'; link: 'a' }> | undefined;
};

/** The contents of a long text: a fine line for each heading, and the list that opens from them. */
export function ContentsRail({
  label,
  items,
  article,
  headings,
  placement,
  face,
  layout,
  parts,
  ref,
  ...props
}: ContentsRailProps) {
  const word = useWords('contents-rail');
  const root = useBehavior<HTMLElement>(contentsRailBehaviors, { structure: !items });
  useImperativeHandle(ref, () => root.current!, [root]);
  const list = (items: readonly ContentsRailItem[]) => (
    <ol {...parts?.list}>
      {keyed(items, ({ href }) => href).map(({ item, key }) => (
        <li {...parts?.item} key={key}>
          <a {...join(parts?.link, item.props)} href={item.href}>
            {item.label}
          </a>
          {item.items?.length ? list(item.items) : null}
        </li>
      ))}
    </ol>
  );
  return (
    <nav
      aria-label={props['aria-labelledby'] ? undefined : (label ?? word('label'))}
      {...props}
      ref={root}
      {...styleOptions({ article, headings, placement, face, layout })}
      data-fui="contents-rail"
    >
      {items && list(items)}
    </nav>
  );
}
