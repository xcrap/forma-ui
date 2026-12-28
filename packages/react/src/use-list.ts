'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { listState, type List, type ListOptions } from 'formafui/list';

/** Options initialize the list once. Bind browser history with useEffect(() => list.connect(), [list]). */
export function useList(options: ListOptions): List {
  const [{ list, restore }] = useState(() => listState(options));
  useSyncExternalStore(list.subscribe, list.revision, list.revision);
  useEffect(restore, [restore]);
  return list;
}
