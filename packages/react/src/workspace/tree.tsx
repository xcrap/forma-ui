'use client';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
} from 'react';
import { treeBehaviors } from 'formafui/behaviors';
import { atOnce } from '../at-once.js';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import type { ComponentSize } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';

export interface TreeItem {
  /** Unique in the whole tree. */
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  /** A short note at the end of the row, such as a size or a count. */
  meta?: ReactNode;
  /** Makes the row a link. */
  href?: string | undefined;
  disabled?: boolean | undefined;
  items?: readonly TreeItem[] | undefined;
  /** There are rows below it that are not here yet. `onLoadItems` asks for them. */
  lazy?: boolean | undefined;
  /** Attributes for this row alone, such as `data-testid`. */
  props?: PartProps<'div'> | undefined;
}

type TreeParts = Parts<{
  item: 'div';
  chevron: 'span';
  check: 'span';
  label: 'span';
  meta: 'span';
}>;

type SingleChoice = {
  selection?: 'single' | undefined;
  /** Pass `null` for a controlled tree without a selection. */
  selected?: string | null | undefined;
  defaultSelected?: string | undefined;
  onSelectedChange?: ((value: string) => void) | undefined;
};
type MultipleChoice = {
  /** A box on every row. A branch follows from the rows below it. */
  selection: 'multiple';
  /** The rows without a branch. A branch in this list stands for all that is below it. */
  selected?: readonly string[] | undefined;
  defaultSelected?: readonly string[] | undefined;
  onSelectedChange?: ((values: string[]) => void) | undefined;
};

export type TreeProps = TreeBase & (SingleChoice | MultipleChoice);
type TreeBase = Omit<ComponentPropsWithRef<'ul'>, 'children'> & {
  label: string;
  items: readonly TreeItem[];
  expanded?: readonly string[] | undefined;
  defaultExpanded?: readonly string[] | undefined;
  onExpandedChange?: ((expanded: string[]) => void) | undefined;
  /**
   * Gets the rows of a `lazy` item when it opens for the first time. Give the item its `items` then.
   * If the promise fails, the branch folds and can be tried again.
   */
  onLoadItems?: ((value: string) => void | Promise<unknown>) | undefined;
  size?: ComponentSize | undefined;
  guides?: 'line' | 'none' | undefined;
  /** The link component of your router. */
  linkAs?: ElementType | undefined;
  /** `item` is every row. */
  parts?: TreeParts | undefined;
};

const branchesOf = (items: readonly TreeItem[]): string[] =>
  items.flatMap((item) =>
    item.items ? [item.value, ...branchesOf(item.items)] : item.lazy ? [item.value] : [],
  );

/** The chosen rows with the branches that are full, as the script works them out in the page. */
function withBranches(items: readonly TreeItem[], chosen: ReadonlySet<string>) {
  const marked = new Set<string>();
  /** Whether all that can be chosen in a list is chosen. Nothing to choose gives undefined. */
  const visit = (list: readonly TreeItem[], inherited: boolean): boolean | undefined => {
    let full: boolean | undefined;
    for (const item of list) {
      const on = inherited || chosen.has(item.value);
      const below = item.items?.length ? visit(item.items, on && !item.disabled) : on;
      if (below) marked.add(item.value);
      if (!item.disabled && below !== undefined) full = (full ?? true) && below;
    }
    return full;
  };
  visit(items, false);
  return marked;
}

/** Runs once every listener has seen the event, unless one of them refused it. */
function whenAllowed(event: Event, change: () => void) {
  queueMicrotask(() => {
    if (!event.defaultPrevented) change();
  });
}

function TreeNodes({
  items,
  open,
  chosen,
  boxes,
  linkAs: Link,
  parts,
}: {
  items: readonly TreeItem[];
  open: ReadonlySet<string>;
  chosen: ReadonlySet<string>;
  boxes: boolean;
  linkAs: ElementType;
  parts?: TreeParts | undefined;
}) {
  return items.map((item) => {
    const lazy = item.lazy && !item.items;
    const own = join(parts?.item, item.props);
    const row = (
      <>
        {(item.items || lazy) && (
          <span {...parts?.chevron} data-part="chevron" aria-hidden="true" />
        )}
        {boxes && <span {...parts?.check} data-part="check" aria-hidden="true" />}
        {item.icon}
        <span {...parts?.label} data-part="label">
          {item.label}
        </span>
        {item.meta != null && (
          <span {...parts?.meta} data-part="meta">
            {item.meta}
          </span>
        )}
      </>
    );
    return (
      <li
        key={item.value}
        data-value={item.value}
        {...styleOptions({
          expanded: (item.items || lazy) && open.has(item.value),
          selected: chosen.has(item.value),
          disabled: item.disabled,
          lazy,
        })}
      >
        {item.href && !item.disabled ? (
          <Link {...own} data-part="item" href={item.href}>
            {row}
          </Link>
        ) : (
          <div {...own} data-part="item">
            {row}
          </div>
        )}
        {item.items && (
          <ul>
            <TreeNodes
              items={item.items}
              open={open}
              chosen={chosen}
              boxes={boxes}
              linkAs={Link}
              parts={parts}
            />
          </ul>
        )}
      </li>
    );
  });
}

export function Tree({
  label,
  items,
  expanded,
  defaultExpanded = [],
  onExpandedChange,
  onLoadItems,
  selection,
  selected,
  defaultSelected,
  onSelectedChange,
  size,
  guides,
  linkAs = 'a',
  parts,
  ref,
  ...props
}: TreeProps) {
  // Kept here and not only in the page, because an item can leave the list and come back.
  const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
  const [ownSelected, setOwnSelected] = useState(defaultSelected);
  const open = expanded ?? ownExpanded;
  const boxes = selection === 'multiple';
  const picked = new Set([(selected === undefined ? ownSelected : selected) ?? []].flat());
  const chosen = boxes ? withBranches(items, picked) : picked;
  const waiting = useRef(new Set<string>());
  const root = useBehavior<HTMLUListElement>(treeBehaviors, {
    event: 'fui:tree-expand',
    onEvent(event) {
      // The page only knows the branches in it. The others keep their place in the list.
      const shown = new Set(branchesOf(items));
      const next = [...open.filter((value) => !shown.has(value)), ...event.detail.values];
      if (expanded !== undefined) event.preventDefault();
      else whenAllowed(event, () => setOwnExpanded(next));
      // Before the next press, which goes on from this one.
      atOnce(() => onExpandedChange?.(next));
    },
    refresh: true,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function changed(event: Event) {
      const { value, values } = (
        event as CustomEvent<{ value: string; values?: string[] | undefined }>
      ).detail;
      const next = values ?? value;
      if (selected !== undefined) event.preventDefault();
      else whenAllowed(event, () => setOwnSelected(next));
      atOnce(() => (onSelectedChange as ((next: string | string[]) => void) | undefined)?.(next));
    }
    element.addEventListener('fui:tree-select', changed);
    return () => element.removeEventListener('fui:tree-select', changed);
  }, [onSelectedChange, root, selected]);
  useEffect(() => {
    const element = root.current;
    if (!element || !onLoadItems) return;
    async function load(event: Event) {
      const { value, fail } = (event as CustomEvent<{ value: string; fail: () => void }>).detail;
      if (waiting.current.has(value)) return;
      waiting.current.add(value);
      try {
        await onLoadItems!(value);
      } catch {
        fail();
      }
      waiting.current.delete(value);
    }
    element.addEventListener('fui:tree-load', load);
    return () => element.removeEventListener('fui:tree-load', load);
  }, [onLoadItems, root]);

  return (
    <ul
      {...props}
      {...styleOptions({ size, guides, selection: boxes && 'multiple' })}
      data-fui="tree"
      aria-label={label}
      ref={root}
    >
      <TreeNodes
        items={items}
        open={new Set(open)}
        chosen={chosen}
        boxes={boxes}
        linkAs={linkAs}
        parts={parts}
      />
    </ul>
  );
}
