import type { ReactNode } from 'react';

/**
 * Rows with what each is known by, so that an open section stays open when another comes in before
 * it: its words or its address, or else its place.
 */
export function keyed<Item>(items: readonly Item[], nameOf: (item: Item) => ReactNode) {
  const times = new Map<string, number>();
  return items.map((item, index) => {
    const name = nameOf(item);
    const own = typeof name === 'string' ? name : ':' + index;
    const before = times.get(own) ?? 0;
    times.set(own, before + 1);
    return { item, key: before ? own + ':' + before : own };
  });
}
