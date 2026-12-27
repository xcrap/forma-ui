import { byKey } from './by-key.js';
import { curveOf, timeOf } from './motion.js';

/**
 * A notice that goes gives its room back to the page, and one that returns has the page make room
 * again. On the way it stands apart, and what comes after it keeps that room open. A second change
 * turns around from what is seen. The styles say how long: first to open, then to close.
 */
export function followNotice(root: HTMLElement) {
  const win = root.ownerDocument.defaultView!;
  // One that the browser can still find in the page keeps its room.
  const isHidden = () => root.hidden === true;
  let hidden = isHidden();
  let moves: Animation[] = [];
  // How much of the room is open: when it set off, and when it arrives.
  let from = 1;
  let to = Number(!hidden);

  function land() {
    for (const move of moves) move.cancel();
    moves = [];
    root.removeAttribute('data-moving');
    root.inert = false;
    for (const name of ['--_top', '--_left', '--_wide']) root.style.removeProperty(name);
  }

  /** Call it when `hidden` may have changed, before the browser paints. */
  function follow() {
    if (isHidden() === hidden) return;
    hidden = !hidden;
    const progress = moves[0]?.effect?.getComputedTiming().progress;
    from = moves.length ? from + (to - from) * (progress ?? 1) : to;
    to = Number(!hidden);
    land();
    const atOnce = byKey();
    root.toggleAttribute('data-instant', atOnce);
    const parent = root.parentElement;
    const style = win.getComputedStyle(root);
    const duration = timeOf(style.animationDuration, hidden ? 1 : 0);
    if (atOnce || !duration || !parent || !root.animate) return;

    // What comes after it, or else the foot of the box that they are in.
    let next = root.nextElementSibling as HTMLElement | null;
    while (next && (!next.offsetParent || next.matches('[hidden], [data-moving]')))
      next = next.nextElementSibling as HTMLElement | null;
    const part = next ?? parent;
    const side = next ? 'marginBlockStart' : 'paddingBlockEnd';
    const edge = () => part.getBoundingClientRect()[next ? 'top' : 'bottom'];
    const place = root.getBoundingClientRect();
    if (place.bottom < 0 || place.top > win.innerHeight) return;
    const open = edge();

    let [top, left] = [root.offsetTop, root.offsetLeft];
    const put = () => {
      root.style.setProperty('--_top', top + 'px');
      root.style.setProperty('--_left', left + 'px');
    };
    root.style.setProperty('--_wide', place.width + 'px');
    put();
    root.setAttribute('data-moving', '');
    const room = open - edge();
    if (room <= 0) return land();

    const timing = { duration, easing: curveOf(style, 'ease-settle'), fill: 'both' } as const;
    // At the very top of a box, the margin would go through and push the box down with the notice.
    if (!root.offsetTop)
      moves = [
        parent.animate({ paddingBlockStart: ['.02px', '.02px'] }, { ...timing, composite: 'add' }),
      ];
    const own = parseFloat(win.getComputedStyle(part)[side]) || 0;
    // Margins that lie on top of each other swallow a part of it, so the start is measured too.
    const kept = part.style[side];
    part.style[side] = own + room + 'px';
    const far = own + room + open - edge();
    const near = next ? far - room : own;
    // It is placed in a box that is not always the one it was measured in.
    const now = root.getBoundingClientRect();
    top += place.top - now.top;
    left += place.left - now.left;
    put();
    part.style[side] = kept;

    root.inert = hidden;
    const between = (at: (share: number) => string) => [at(from), at(to)];
    moves.push(
      part.animate({ [side]: between((share) => near + (far - near) * share + 'px') }, timing),
      root.animate({ clipPath: between((share) => `inset(0 0 ${100 - share * 100}%)`) }, timing),
    );
    moves[0].onfinish = land;
  }
  return { follow, stop: land };
}
