// As much as the edge of a row that scrolls fades.
const PEEK = 28;

/** Scroll a row sideways until this item is in view, with a piece of its neighbor. */
export function reveal(row, item) {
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
export function unfade(row) {
  row.style.animationName = row.scrollWidth > row.clientWidth ? '' : 'none';
}
