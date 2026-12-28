'use client';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useReducer,
  useRef,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { enhanceWith, tableBehaviors, type BehaviorList } from 'formafui/behaviors';
import { enhanceHydrated, isLate } from 'formafui/hydrated';
import { styleOptions } from '../essentials/options.js';
import type { Parts } from '../parts.js';
import type { SortDirection } from '../primitives.js';
import { useSpoken } from '../use-behavior.js';
import { TitleOfTable } from './named-table.js';

export interface TableSort {
  /** Where the column stands, counted from zero. */
  column: number;
  /** The `data-key` of its header. */
  key?: string | undefined;
  direction: Exclude<SortDirection, 'none'>;
}

export interface TableResize {
  column: number;
  key?: string | undefined;
  /** In pixels. */
  width: number;
}

export type TableFrameProps = Omit<ComponentPropsWithRef<'section'>, 'onResize' | 'title'> & {
  /** Above the table and its tools. The table takes its name from it, unless it has its own. */
  title?: ReactNode;
  /** The level of the title among the headings of the page. */
  level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  /** One line under the title. */
  description?: ReactNode;
  /** Buttons or a link beside the title. */
  actions?: ReactNode;
  /** Search, filters and actions above the table. */
  toolbar?: ReactNode;
  /**
   * Shown in place of the toolbar while rows are selected. `TableCount` in it has the number. For a
   * list that is longer than the window, put an `ActionBar` with `part="selection"` after the table.
   */
  selection?: ReactNode;
  /** Below the table, such as the range and the pages. */
  footer?: ReactNode;
  /** The values of the checked rows, for a table that is `selectable`. */
  selected?: readonly string[] | undefined;
  /** Show the number selected across pages. The header checkbox selects this page only. */
  selectionCount?: number | undefined;
  onSelectedChange?: ((values: string[]) => void) | undefined;
  /** A press on a header of a `sortable` table. Without it the rows on the page are sorted. */
  onSort?: ((sort: TableSort) => void) | undefined;
  onColumnResize?: ((column: TableResize) => void) | undefined;
  /** By itself it is a sheet. `frameless` leaves the table on the page or the card around it. */
  appearance?: 'plain' | 'frameless' | undefined;
  parts?:
    | Parts<{
        header: 'div';
        title: 'h2';
        description: 'p';
        actions: 'div';
        toolbar: 'div';
        selection: 'div';
        footer: 'div';
      }>
    | undefined;
};

const tableIn = (frame: Element) => frame.querySelector<HTMLElement>('[data-fui="table"]');
/** The table may come later, after its rows have loaded, or be replaced by another. */
const frameBehaviors: BehaviorList = [
  [
    '[data-fui="table-frame"]',
    (frame: Element) => {
      const table = tableIn(frame);
      return table ? enhanceWith(tableBehaviors, table) : () => {};
    },
    (frame: Element) => [tableIn(frame)],
  ],
];

/** One frame around a table, its tools and its pages. It also makes the table respond. */
export function TableFrame({
  title,
  level = 2,
  description,
  actions,
  toolbar,
  selection,
  footer,
  selected,
  selectionCount,
  onSelectedChange,
  onSort,
  onColumnResize,
  appearance,
  children,
  parts,
  ref,
  ...props
}: TableFrameProps) {
  const root = useRef<HTMLElement>(null);
  const handlers = useRef({ onSelectedChange, onSort, onColumnResize });
  const [, recheck] = useReducer((count: number) => count + 1, 0);
  const spoken = useSpoken();
  const ownId = useId();
  const titleId = parts?.title?.id ?? ownId;
  const Title = `h${level}` as const;
  useImperativeHandle(ref, () => root.current!, []);
  useEffect(() => {
    handlers.current = { onSelectedChange, onSort, onColumnResize };
  });
  useEffect(() => {
    const frame = root.current;
    if (!frame) return;
    const life = new AbortController();
    const on = (name: string, run: (event: CustomEvent) => void) =>
      frame.addEventListener(
        'fui:table-' + name,
        // Not for a table of its own that stands in the details of a row.
        (event) => event.target === tableIn(frame) && run(event as CustomEvent),
        { signal: life.signal },
      );
    on('select', (event) => {
      handlers.current.onSelectedChange?.(event.detail.values);
      // The boxes have changed already. Put them back unless the parent agrees.
      recheck();
    });
    on('resize', (event) => handlers.current.onColumnResize?.(event.detail));
    on('sort', (event) => {
      if (!handlers.current.onSort) return;
      event.preventDefault();
      handlers.current.onSort(event.detail);
    });
    // Rows that React has only now taken over.
    frame.addEventListener('fui:refresh', recheck, { signal: life.signal });
    const stop = enhanceHydrated(frameBehaviors, frame);
    return () => {
      life.abort();
      stop();
    };
  }, [spoken]);
  useEffect(() => {
    const table = root.current && tableIn(root.current);
    if (!table || !selected) return;
    const wanted = new Set(selected);
    const boxes = ':scope > tbody > tr > :first-child > [data-fui="checkbox"]';
    for (const box of table.querySelectorAll<HTMLInputElement>(boxes)) {
      if (isLate(box)) continue;
      const checked = wanted.has(box.value);
      if (box.checked !== checked) box.checked = checked;
      // The default as well, so that a form reset leaves the rows to the page.
      if (box.defaultChecked !== checked) box.defaultChecked = checked;
    }
    table.dispatchEvent(new Event('fui:refresh'));
  });
  return (
    <section
      {...props}
      ref={root}
      {...styleOptions({ appearance, 'selection-count': selectionCount })}
      data-fui="table-frame"
    >
      {(title != null || description != null || actions != null) && (
        <div {...parts?.header} data-part="header">
          <div data-part="heading">
            {title != null && (
              <Title {...parts?.title} id={titleId} data-part="title">
                {title}
              </Title>
            )}
            {description != null && (
              <p {...parts?.description} data-part="description">
                {description}
              </p>
            )}
          </div>
          {actions != null && (
            <div {...parts?.actions} data-part="actions">
              {actions}
            </div>
          )}
        </div>
      )}
      {toolbar != null && (
        <div {...parts?.toolbar} data-part="toolbar">
          {toolbar}
        </div>
      )}
      {selection != null && (
        <div {...parts?.selection} data-part="selection">
          {selection}
        </div>
      )}
      <TitleOfTable value={title == null ? undefined : titleId}>{children}</TitleOfTable>
      {footer != null && (
        <div {...parts?.footer} data-part="footer">
          {footer}
        </div>
      )}
    </section>
  );
}

/** The number of selected rows, kept up to date by the frame. */
export function TableCount(props: Omit<ComponentPropsWithRef<'span'>, 'children'>) {
  // The behavior writes the number, so React must not have an opinion about it.
  return (
    <span
      {...props}
      data-part="count"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: '0' }}
    />
  );
}
