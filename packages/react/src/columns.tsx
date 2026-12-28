'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import {
  columnPanel,
  columnState,
  type ColumnOptions,
  type Columns,
  type ColumnWords,
} from 'formafui/columns';

/** Render keyed headers and cells with columns.visible.map(). */
export function useColumns<const Key extends string>(
  keys: readonly Key[],
  {
    storageKey,
    allowEmpty,
    narrowHidden,
    narrow,
    narrowAt,
  }: ColumnOptions & { narrow?: boolean | undefined } = {},
): Columns<Key> {
  const columns = useMemo(
    () => columnState(keys, { storageKey, allowEmpty, narrowHidden }),
    [JSON.stringify(keys), storageKey, allowEmpty, JSON.stringify(narrowHidden)],
  );
  useSyncExternalStore(columns.subscribe, columns.snapshot, columns.initial);
  useEffect(() => columns.restore(), [columns]);
  useEffect(() => {
    if (narrow !== undefined) return columns.setNarrow(narrow);
    const phone = window.matchMedia(narrowAt ? `(width < ${narrowAt}rem)` : '(max-width: 34rem)');
    const sync = () => columns.setNarrow(phone.matches);
    sync();
    phone.addEventListener('change', sync);
    return () => phone.removeEventListener('change', sync);
  }, [columns, narrow, narrowAt]);
  return columns;
}

/** Place in the modal Popover of a table's toolbar. */
export function ColumnManager<Key extends string>({
  columns,
  labels,
  words,
}: {
  columns: Columns<Key>;
  labels: Record<Key, string>;
  words?: ColumnWords | undefined;
}) {
  const root = useRef<HTMLDivElement>(null);
  const manager = useRef<ReturnType<typeof columnPanel<Key>> | null>(null);
  useEffect(() => {
    const panel = columnPanel(root.current!, columns, labels, words);
    manager.current = panel;
    return () => panel.destroy();
  }, [columns]);
  // A freshly constructed labels or words object must not replace the focused button.
  useEffect(() => manager.current?.translate(labels, words), [labels, words]);
  return <div ref={root} data-part="columns-mount" />;
}
