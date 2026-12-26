export type Box = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right' | 'width' | 'height'>;
interface Beside {
  gap: number;
  cap: string;
  rtl: boolean;
  above?: boolean;
}
export interface Placement {
  side?: string;
  gap?: number;
  align?: string;
  edge?: number;
  cap?: string;
  rtl?: boolean;
  arrow?: boolean;
  lines?: Box;
}

/** Make a floating surface grow from the point of its edge that faces the anchor. */
export function setOverlayOrigin(
  surface: HTMLElement,
  anchor: Pick<Box, 'left' | 'top' | 'width' | 'height'>,
  left: number,
  top: number,
) {
  const within = (value: number, size: number) =>
    Math.round(Math.max(0, Math.min(value, size))) + 'px';
  surface.style.setProperty(
    '--_overlay-origin',
    within(anchor.left + anchor.width / 2 - left, surface.offsetWidth) +
      ' ' +
      within(anchor.top + anchor.height / 2 - top, surface.offsetHeight),
  );
}

/**
 * What can be seen of the window. A keyboard on the screen covers a part of it, of which neither
 * the window nor the styles know. Someone who zooms in moves the page by hand.
 */
export function seenIn(win: Window) {
  const { clientHeight } = win.document.documentElement;
  const { height, offsetTop, scale } = win.visualViewport!;
  const covered = clientHeight - height * scale > 100;
  return {
    covered,
    top: covered ? offsetTop : 0,
    bottom: covered ? offsetTop + height : clientHeight,
  };
}

/** Runs when a keyboard on the screen comes, goes or moves the page. */
export function onSeen(win: Window, run: (value: string) => void, signal: AbortSignal) {
  for (const type of ['resize', 'scroll'] as const)
    win.visualViewport!.addEventListener(type, () => run(type), { passive: true, signal });
}

/**
 * Place a panel below or above its anchor: on the wanted side if it fits there, else on the one
 * with more room, where `cap` limits its height. With hardly any room on either side it keeps
 * its height and covers the anchor. What a keyboard on the screen covers is no room.
 */
export function placeBeside(
  surface: HTMLElement,
  anchor: Box,
  { gap, cap, rtl, above = false }: Beside,
) {
  const edge = 4;
  const { defaultView, documentElement } = surface.ownerDocument;
  const { clientWidth } = documentElement;
  const { covered, top, bottom } = seenIn(defaultView!);
  const over = anchor.top - top - gap - edge;
  const under = bottom - anchor.bottom - gap - edge;
  // The height without a cap that is still there from the last time.
  const height = surface.scrollHeight + surface.offsetHeight - surface.clientHeight;
  if (height > (above ? over : under)) above = over > under;
  let room = above ? over : under;
  if (covered && room < 96) room = bottom - top - edge * 2;
  if (height > room && room >= 96) surface.style.setProperty(cap, room + 'px');
  else surface.style.removeProperty(cap);

  const { offsetWidth, offsetHeight } = surface;
  const start = anchor.left;
  const end = anchor.right - offsetWidth;
  const x = (rtl ? end >= edge : start + offsetWidth > clientWidth - edge) ? end : start;
  const y = above ? anchor.top - offsetHeight - gap : anchor.bottom + gap;
  return {
    x: Math.max(edge, Math.min(x, clientWidth - offsetWidth - edge)),
    y: Math.max(top + edge, Math.min(y, bottom - offsetHeight - edge)),
  };
}

const facing: Record<string, string> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};
/** How far an arrow keeps its tip from a corner, and how much room it takes. */
const ARROW = { corner: 14, size: 6 };

/** What the author wrote on a component that opens beside something. */
export function placementOf(root: HTMLElement, { side, gap, align }: Placement) {
  const { position, gap: distance, align: line } = root.dataset;
  const arrow = root.hasAttribute('data-arrow');
  return {
    side: position! in facing ? position : side,
    align: line || align,
    gap: Math.max(0, Number(distance ?? gap) || 0) + (arrow ? ARROW.size : 0),
    arrow,
    rtl: root.ownerDocument.defaultView!.getComputedStyle(root).direction === 'rtl',
  };
}

/** What placementOf() reads, and what else says where a surface goes. */
const attributeFilter = ['position', 'gap', 'align', 'arrow', 'width', 'tip-side'].map(
  (name) => 'data-' + name,
);

/**
 * Keeps an open surface in its place when a script or React writes another one on `root`, and when
 * the surface or its anchor gets another size. Returns a function that takes these two parts while
 * it is open, and nothing once it has closed.
 */
export function followPlace(root: HTMLElement, place: () => void) {
  const win = root.ownerDocument.defaultView!;
  let parts: HTMLElement[] = [];
  let known: string | undefined;
  const sizes = () => parts.map((part) => [part.offsetWidth, part.offsetHeight]).join();
  const watch = () => parts.forEach((part) => sized.observe(part));
  const written = new win.MutationObserver(place);
  const sized = new win.ResizeObserver(() => {
    if (sizes() === known) return;
    // The new place can bring another size, which the browser would report as an endless loop.
    sized.disconnect();
    place();
    known = sizes();
    win.requestAnimationFrame(watch);
  });
  return (...open: (HTMLElement | null | undefined)[]) => {
    written.disconnect();
    sized.disconnect();
    parts = open.filter((part) => part != null);
    known = sizes();
    if (open.length) written.observe(root, { attributeFilter });
    watch();
  };
}

/**
 * Put a surface on one side of its anchor and along it. The wanted side counts if there is room,
 * else the other one. With room on neither side it goes below or above, because beside its anchor it
 * would cover it. `lines` is the whole of an anchor that wraps, of which `anchor` is one line.
 * A `cap` limits the height to the room. The surface learns its side for its arrow.
 */
export function placeAround(
  surface: HTMLElement,
  anchor: Box,
  {
    side = 'bottom',
    align = 'start',
    gap = 6,
    edge = 4,
    cap,
    rtl,
    arrow,
    lines = anchor,
  }: Placement,
) {
  const { clientWidth, clientHeight } = surface.ownerDocument.documentElement;
  if (cap) surface.style.removeProperty(cap);
  // Layout sizes, because the entrance scales the painted box.
  const width = surface.offsetWidth;
  const room: Record<string, number> = {
    top: lines.top - gap - edge,
    bottom: clientHeight - lines.bottom - gap - edge,
    left: anchor.left - gap - edge,
    right: clientWidth - anchor.right - gap - edge,
  };
  let beside = side === 'left' || side === 'right';
  if (beside && room[side] < width) {
    if (room[facing[side]] >= width) side = facing[side];
    else [beside, side] = [false, 'bottom'];
  }
  if (!beside && surface.offsetHeight > room[side] && room[facing[side]] > room[side])
    side = facing[side];
  const tallest = beside ? clientHeight - edge * 2 : room[side];
  // With hardly any room it keeps its height and covers the anchor.
  if (cap && tallest >= 96) surface.style.setProperty(cap, tallest + 'px');
  const height = surface.offsetHeight;

  const along = (start: number, end: number, size: number, limit: number, flipped?: boolean) => {
    const far = end - size;
    let at = align === 'center' ? (start + far) / 2 : (align === 'end') !== flipped ? far : start;
    // The other end of the anchor is better than a surface that lines up with nothing.
    if (align !== 'center' && (at < edge || at + size > limit - edge)) {
      const other = at === start ? far : start;
      if (other >= edge && other + size <= limit - edge) at = other;
    }
    return Math.max(edge, Math.min(at, limit - size - edge));
  };
  const left = beside
    ? side === 'left'
      ? anchor.left - width - gap
      : anchor.right + gap
    : along(anchor.left, anchor.right, width, clientWidth, rtl);
  const above = side === 'top' ? lines.top - height - gap : lines.bottom + gap;
  const top = beside
    ? along(anchor.top, anchor.bottom, height, clientHeight, false)
    : Math.max(edge, Math.min(above, clientHeight - height - edge));
  // Whole pixels keep small text sharp.
  surface.style.left = Math.round(left) + 'px';
  surface.style.top = Math.round(top) + 'px';
  surface.dataset.side = side;
  if (arrow) {
    const [middle, size] = beside
      ? [anchor.top + anchor.height / 2 - top, height]
      : [anchor.left + anchor.width / 2 - left, width];
    const tip = Math.max(ARROW.corner, Math.min(middle, size - ARROW.corner));
    surface.style.setProperty('--_tip', Math.round(tip) + 'px');
    // What scrolls would cut its arrow off, so then it has none.
    surface.toggleAttribute('data-capped', surface.scrollHeight > surface.clientHeight + 1);
  }
  setOverlayOrigin(surface, anchor, left, top);
}
