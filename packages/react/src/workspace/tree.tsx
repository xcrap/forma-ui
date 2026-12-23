'use client';
import {
  useEffect,
  useImperativeHandle,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { treeBehaviors } from '@forma-ui/core/behaviors';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';

export interface TreeItem {
  /** Unique in the whole tree. */
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  /** A short note at the end of the row, such as a size or a count. */
  meta?: ReactNode;
  /** Makes the row a link. */
  href?: string;
  disabled?: boolean;
  items?: readonly TreeItem[];
}

export type TreeProps = Omit<ComponentPropsWithRef<'ul'>, 'children'> & {
  label: string;
  items: readonly TreeItem[];
  expanded?: readonly string[];
  defaultExpanded?: readonly string[];
  onExpandedChange?: (expanded: string[]) => void;
  /** Pass `null` for a controlled tree without a selection. */
  selected?: string | null;
  defaultSelected?: string;
  onSelectedChange?: (value: string) => void;
  size?: 'sm' | 'md';
  guides?: 'line' | 'none';
};

const branchesOf = (items: readonly TreeItem[]): string[] =>
  items.flatMap((item) => (item.items ? [item.value, ...branchesOf(item.items)] : []));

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
}: {
  items: readonly TreeItem[];
  open: readonly string[];
  chosen?: string | null;
}) {
  return items.map((item) => {
    const row = (
      <>
        {item.items && <span data-part="chevron" aria-hidden="true" />}
        {item.icon}
        <span data-part="label">{item.label}</span>
        {item.meta != null && <span data-part="meta">{item.meta}</span>}
      </>
    );
    return (
      <li
        key={item.value}
        data-value={item.value}
        {...styleOptions({
          expanded: item.items && open.includes(item.value),
          selected: item.value === chosen,
          disabled: item.disabled,
        })}
      >
        {item.href && !item.disabled ? (
          <a data-part="item" href={item.href}>
            {row}
          </a>
        ) : (
          <div data-part="item">{row}</div>
        )}
        {item.items && (
          <ul>
            <TreeNodes items={item.items} open={open} chosen={chosen} />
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
  selected,
  defaultSelected,
  onSelectedChange,
  size,
  guides,
  ref,
  ...props
}: TreeProps) {
  // Kept here and not only in the page, because an item can leave the list and come back.
  const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
  const [ownSelected, setOwnSelected] = useState(defaultSelected);
  const open = expanded ?? ownExpanded;
  const chosen = selected === undefined ? ownSelected : selected;
  const root = useBehavior<HTMLUListElement>(treeBehaviors, {
    event: 'ui:tree-expand',
    onEvent(event) {
      // The page only knows the branches in it. The others keep their place in the list.
      const shown = new Set(branchesOf(items));
      const next = [...open.filter((value) => !shown.has(value)), ...event.detail.values];
      if (expanded !== undefined) event.preventDefault();
      else whenAllowed(event, () => setOwnExpanded(next));
      onExpandedChange?.(next);
    },
    refresh: true,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function changed(event: Event) {
      const { value } = (event as CustomEvent<{ value: string }>).detail;
      if (selected !== undefined) event.preventDefault();
      else whenAllowed(event, () => setOwnSelected(value));
      onSelectedChange?.(value);
    }
    element.addEventListener('ui:tree-select', changed);
    return () => element.removeEventListener('ui:tree-select', changed);
  }, [onSelectedChange, root, selected]);

  return (
    <ul {...props} {...styleOptions({ size, guides })} data-ui="tree" aria-label={label} ref={root}>
      <TreeNodes items={items} open={open} chosen={chosen} />
    </ul>
  );
}
