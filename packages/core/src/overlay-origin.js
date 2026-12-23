/** Make a floating surface grow from the point of its edge that faces the anchor. */
export function setOverlayOrigin(surface, anchor, left, top) {
  const within = (value, size) => Math.round(Math.max(0, Math.min(value, size))) + 'px';
  surface.style.setProperty(
    '--ui-overlay-origin',
    within(anchor.left + anchor.width / 2 - left, surface.offsetWidth) +
      ' ' +
      within(anchor.top + anchor.height / 2 - top, surface.offsetHeight),
  );
}
