import { placesOf, shiftOf, slide } from '../rich/flip.js';

/** How long a finger rests on a tile to pick it up, and how far a mouse moves to do so. */
const HOLD = 350;
const REACH = 4;

/**
 * Change the order of the items of a list: with a mouse, with a finger that rests on one, or with
 * the arrow keys on its handle. The item itself follows the pointer and the others make room.
 * `onSort` gets the item that has moved, and whether the keys moved it.
 */
export function sortTiles(list, { signal, onSort }) {
  const doc = list.ownerDocument;
  const win = doc.defaultView;
  const tiles = () => Array.from(list.children);
  let press;

  /** Put a tile in another place. What moves aside slides, and so does the tile if it is not held. */
  function put(tile, index, held) {
    const others = tiles().filter((other) => other !== tile);
    const style = win.getComputedStyle(tile);
    const timing = {
      duration: parseFloat(style.transitionDuration) * 1000 || 0,
      easing: style.getPropertyValue('--fui-ease').trim() || 'ease-out',
    };
    const moving = (held ? others : [...others, tile]).map((item) => [item, item]);
    const before = placesOf(moving);
    if (index < others.length) others[index].before(tile);
    else list.append(tile);
    slide(moving, before, timing);
  }
  /** Keep the tile under the pointer, wherever its place in the list is now. */
  function follow() {
    const { tile, x, y, grip } = press;
    tile.style.translate = '';
    const { left, top } = tile.getBoundingClientRect();
    tile.style.translate = `${x - grip.x - left}px ${y - grip.y - top}px`;
  }
  function track() {
    const { tile, x, y } = press;
    const all = tiles();
    const over = all.findIndex((item) => {
      if (item === tile) return false;
      const { left, top, right, bottom } = item.getBoundingClientRect();
      const shift = shiftOf(item);
      return x > left - shift.x && x < right - shift.x && y > top - shift.y && y < bottom - shift.y;
    });
    if (over >= 0) put(tile, over, true);
    follow();
  }
  function lift() {
    const { tile, x, y } = press;
    const { left, top } = tile.getBoundingClientRect();
    press.grip = { x: x - left, y: y - top };
    press.home = tiles().indexOf(tile);
    tile.setAttribute('data-dragging', '');
    if (press.id !== undefined) tile.setPointerCapture(press.id);
  }
  function release(cancelled) {
    if (!press) return;
    const { tile, timer, grip, home, life } = press;
    win.clearTimeout(timer);
    life.abort();
    press = undefined;
    if (!grip) return;
    const from = placesOf([[tile, tile]]);
    tile.style.translate = '';
    tile.removeAttribute('data-dragging');
    if (cancelled) put(tile, home);
    const style = win.getComputedStyle(tile);
    slide([[tile, tile]], from, {
      duration: parseFloat(style.transitionDuration) * 1000 || 0,
      easing: 'ease-out',
    });
    if (tiles().indexOf(tile) !== home) onSort(tile, false);
  }
  const listen = (node, type, handler, options) =>
    node.addEventListener(type, handler, { signal, ...options });

  listen(list, 'pointerdown', (event) => {
    if (press || event.button || !event.isPrimary) return;
    const tile = tiles().find((item) => item.contains(event.target));
    const handle = event.target.closest('[data-part="handle"]');
    if (!tile || (!handle && event.target.closest('a, button, input, [data-part="actions"]')))
      return;
    const byTouch = event.pointerType === 'touch';
    const life = new AbortController();
    press = { tile, life, id: event.pointerId, x: event.clientX, y: event.clientY };
    if (byTouch) press.timer = win.setTimeout(lift, handle ? 0 : HOLD);
    const mine = (type, run) =>
      doc.addEventListener(
        type,
        (e) => {
          if (e.pointerId === event.pointerId) run(e);
        },
        { signal: life.signal },
      );
    mine('pointermove', (e) => {
      if (!press.grip) {
        const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > (byTouch ? 8 : REACH);
        if (!far) return;
        // A finger that moves at once scrolls the page.
        if (byTouch) return release(true);
        lift();
      }
      Object.assign(press, { x: e.clientX, y: e.clientY });
      track();
    });
    mine('pointerup', () => release());
    mine('pointercancel', () => release(true));
  });
  // Once a finger holds a tile, the page stays where it is.
  listen(list, 'touchmove', (event) => press?.grip && event.preventDefault(), { passive: false });
  for (const type of ['dragstart', 'contextmenu', 'selectstart'])
    listen(list, type, (event) => press && event.preventDefault());
  // Escape belongs to the tile in the air, not to a dialog around the list.
  listen(
    win,
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !press?.grip) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      release(true);
    },
    { capture: true },
  );
  listen(list, 'keydown', (event) => {
    const handle = event.target.closest('[data-part="handle"]');
    if (!handle || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = tiles();
    const tile = all.find((item) => item.contains(handle));
    const from = all.indexOf(tile);
    // As many as there are in the first row of a grid.
    const row = all.filter(({ offsetTop }) => offsetTop === all[0].offsetTop).length;
    const on = win.getComputedStyle(list).direction === 'rtl' ? -1 : 1;
    const step = {
      ArrowLeft: -on,
      ArrowRight: on,
      ArrowUp: -row,
      ArrowDown: row,
      Home: -from,
      End: all.length - 1 - from,
    }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const to = Math.min(all.length - 1, Math.max(0, from + step));
    if (to === from) return;
    put(tile, to);
    handle.focus();
    onSort(tile, true);
  });
  signal.addEventListener('abort', () => release(true));
}
