type Axis = 'Width' | 'Height';

// As much as the edge of a row that scrolls fades.
const PEEK = 28;

/** Scroll a row sideways until this item is in view, with a piece of its neighbor. */
export function reveal(row: HTMLElement, item?: Element | null) {
  if (!item || row.scrollWidth <= row.clientWidth) return;
  const view = row.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  // The neighbor shows that there is more, unless the item needs the room itself.
  const peek = Math.max(0, Math.min(PEEK, (view.width - box.width) / 2));
  const before = box.left - peek - view.left;
  const after = box.right + peek - view.right;
  if (before < 0) row.scrollBy({ left: before });
  else if (after > 0) row.scrollBy({ left: after });
}

/** Safari and Firefox keep the fade of a row that was scrolled and then gets room for all of it. */
export function unfade(row: HTMLElement, side: Axis = 'Width') {
  row.style.animationName = row[`scroll${side}`] > row[`client${side}`] ? '' : 'none';
}

/** The same for a row, or with 'Height' for a list, that nothing else watches the size of. */
export function watchFade(row: HTMLElement, side?: Axis) {
  const observer = new row.ownerDocument.defaultView!.ResizeObserver(() => unfade(row, side));
  for (const box of [row, ...row.children]) observer.observe(box);
  return () => {
    observer.disconnect();
    row.style.animationName = '';
  };
}
