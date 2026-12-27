import { glideRows } from '../glide.js';

/** A row that comes makes room for itself, and the others close the gap of one that goes. */
export function enhanceItemList(root: HTMLElement) {
  const life = new AbortController();
  glideRows(root, {
    rowsOf: () => Array.from(root.children) as HTMLElement[],
    box: root,
    ground: (row) => ({ element: row.firstElementChild! }),
    signal: life.signal,
  });
  return () => life.abort();
}
