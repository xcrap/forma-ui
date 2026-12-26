/** The focused element as the tree around `node` sees it. A document only knows a shadow host. */
export const focusedIn = (node: Node) =>
  (node.getRootNode() as Document | ShadowRoot).activeElement;

/** A node and all that contains it, also outside its shadow root. */
export function around(node: Element | null | undefined) {
  const path = [];
  for (; node; node = node.parentElement ?? (node.getRootNode() as Node & { host?: Element }).host)
    path.push(node);
  return path;
}

/**
 * Bring a row into view and leave the page behind its open panel where it is. The browser would
 * scroll that too, to get the row out from under a fixed header, and then the panel goes along with
 * the button that it hangs on.
 */
export function showInside(row: HTMLElement, panel = row.closest('[popover]')) {
  if (!panel) return row.scrollIntoView({ block: 'nearest' });
  for (let view = row.parentElement; view; view = view.parentElement) {
    if (view.scrollHeight > view.clientHeight) {
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(view);
      const start = view.getBoundingClientRect().top + view.clientTop;
      const { top, bottom } = row.getBoundingClientRect();
      const above = top - start - (parseFloat(scrollPaddingTop) || 0);
      const below = bottom - start - view.clientHeight + (parseFloat(scrollPaddingBottom) || 0);
      if (above < 0) view.scrollTop += above;
      else if (below > 0) view.scrollTop += Math.min(above, below);
    }
    if (view === panel) return;
  }
}
/** The same for a row or a field that takes the focus. */
export function focusInside(item: HTMLElement) {
  const panel = item.closest('[popover]');
  item.focus({ preventScroll: Boolean(panel) });
  if (panel) showInside(item, panel);
}
