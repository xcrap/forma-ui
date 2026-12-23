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

/**
 * Place a panel below or above its anchor: on the wanted side if it fits there, else on the one
 * with more room, where `cap` limits its height. With hardly any room on either side it keeps
 * its height and covers the anchor.
 */
export function placeBeside(surface, anchor, { gap, cap, rtl, above = false }) {
  const edge = 4;
  const { clientWidth, clientHeight } = surface.ownerDocument.documentElement;
  const over = anchor.top - gap - edge;
  const under = clientHeight - anchor.bottom - gap - edge;
  // The height without a cap that is still there from the last time.
  const height = surface.scrollHeight + surface.offsetHeight - surface.clientHeight;
  if (height > (above ? over : under)) above = over > under;
  const room = above ? over : under;
  if (height > room && room >= 96) surface.style.setProperty(cap, room + 'px');
  else surface.style.removeProperty(cap);

  const { offsetWidth, offsetHeight } = surface;
  const start = anchor.left;
  const end = anchor.right - offsetWidth;
  const x = (rtl ? end >= edge : start + offsetWidth > clientWidth - edge) ? end : start;
  const y = above ? anchor.top - offsetHeight - gap : anchor.bottom + gap;
  return {
    x: Math.max(edge, Math.min(x, clientWidth - offsetWidth - edge)),
    y: Math.max(edge, Math.min(y, clientHeight - offsetHeight - edge)),
  };
}
