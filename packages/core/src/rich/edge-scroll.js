/** How close to an edge something that is held starts to scroll what is behind it. */
const edge = 56;

/** What scrolls under a point, from the inside out, and how far this frame should take it. */
export function scrollStep(from, x, y) {
  const { defaultView: win, scrollingElement } = from.ownerDocument;
  // Slow at first and faster towards the edge, so a card can be placed near it.
  const pull = (at, start, end) => {
    const depth = Math.max(0, start + edge - at) - Math.max(0, at - end + edge);
    return -Math.sign(depth) * Math.ceil(Math.min(1, Math.abs(depth) / edge) ** 2 * 18);
  };
  for (let box = from; box; box = box === scrollingElement ? null : (box.parentElement ?? null)) {
    const page = box === scrollingElement;
    const { overflowX, overflowY } = win.getComputedStyle(box);
    const { left, top, right, bottom } = page
      ? { left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight }
      : box.getBoundingClientRect();
    const scrolls = (overflow, room) => room > 1 && (page || /auto|scroll/.test(overflow));
    const down = scrolls(overflowY, box.scrollHeight - box.clientHeight) ? pull(y, top, bottom) : 0;
    const over = scrolls(overflowX, box.scrollWidth - box.clientWidth) ? pull(x, left, right) : 0;
    if (down || over) return { box, down, over };
  }
}
