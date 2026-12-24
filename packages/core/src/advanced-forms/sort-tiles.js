import { enhanceDropdown } from '../dropdown.js';
import { made, share } from '../enhance.js';
import { moveNode } from '../move.js';
import { placesOf, shiftOf, slide } from '../rich/flip.js';
import { word } from '../words.js';
import { partId } from './flyout.js';
import { part } from './shared.js';

/** How long a finger rests on a tile to pick it up, and how far a mouse moves to do so. */
const HOLD = 350;
const REACH = 4;

/** The menu of a handle, for whoever cannot drag. All handles share it, and it stands on one. */
function moveMenu(root, signal, onPick) {
  const doc = root.ownerDocument;
  const menu = made(part(doc, 'div', 'move'));
  const panel = part(doc, 'div', 'panel');
  menu.dataset.fui = 'dropdown';
  panel.id = partId('move');
  panel.popover = 'auto';
  panel.setAttribute('role', 'menu');
  const rows = ['toStart', 'earlier', 'later', 'toEnd'].map((value) => {
    const row = doc.createElement('button');
    row.type = 'button';
    row.dataset.value = value;
    row.setAttribute('role', 'menuitem');
    row.textContent = word(root, value + 'Label');
    return row;
  });
  panel.append(...rows);
  menu.append(panel);
  root.append(menu);
  let handle;
  const isOpen = () => panel.matches(':popover-open');
  const own = (type, run) =>
    menu.addEventListener(
      type,
      (event) => {
        // Only a means to an end, which the page hears of as `fui:sort`.
        event.stopPropagation();
        run(event.detail);
      },
      { signal },
    );
  own('fui:before-open-change', () => {});
  own('fui:open-change', ({ open }) => handle?.setAttribute('aria-expanded', String(open)));
  own('fui:dropdown-select', ({ value }) => handle && onPick(handle, value));
  const dispose = share(menu, ['[data-fui="dropdown"]', enhanceDropdown]);
  signal.addEventListener('abort', () => {
    dispose();
    menu.remove();
  });
  return {
    isOn: (node) => isOpen() && handle === node,
    show(node, { first, last, byKeys }) {
      handle = node;
      panel.setAttribute('aria-label', handle.getAttribute('aria-label'));
      for (const row of rows)
        row.disabled = /start|earlier/i.test(row.dataset.value) ? first : last;
      const { style } = menu;
      style.left = style.top = '0';
      const from = menu.getBoundingClientRect();
      const { left, top, width, height } = handle.getBoundingClientRect();
      style.left = left - from.left + 'px';
      style.top = top - from.top + 'px';
      style.width = width + 'px';
      style.height = height + 'px';
      // Safari does not focus what is pressed, and the focus comes back here.
      handle.focus();
      menu.dispatchEvent(new CustomEvent('fui:set-open', { detail: { open: true } }));
      if (byKeys) rows.find((row) => !row.disabled).focus();
    },
  };
}

/**
 * Change the order of the items of a list: with a mouse, with a finger that rests on one, with the
 * arrow keys on its handle, or with the menu that a click on the handle opens. The item itself
 * follows the pointer and the others make room. `onSort` gets the item that has moved, and whether
 * that has to be said, because it was not dragged.
 */
export function sortTiles(list, { root, signal, onSort }) {
  const doc = list.ownerDocument;
  const win = doc.defaultView;
  const tiles = () => Array.from(list.children);
  let press;
  // What the last press was on, until its click. A finger that has held a tile clicks on the tile.
  let tap;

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
    moveNode(list, tile, others[index]);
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
  /** Move the tile of a handle to another place, or to the end that is nearest to it. */
  function moveTo(handle, to) {
    const all = tiles();
    const tile = all.find((item) => item.contains(handle));
    const place = Math.min(all.length - 1, Math.max(0, to));
    if (place === all.indexOf(tile)) return;
    put(tile, place);
    handle.focus();
    onSort(tile, true);
  }
  const placeOf = (handle) => tiles().findIndex((item) => item.contains(handle));
  const menu = moveMenu(root, signal, (handle, value) => {
    const from = placeOf(handle);
    const places = { toStart: 0, earlier: from - 1, later: from + 1, toEnd: Infinity };
    moveTo(handle, places[value]);
  });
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
    tap = { handle, closes: menu.isOn(handle) };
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
      const far =
        Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > (byTouch ? 8 : REACH);
      if (far) tap.handle = null;
      if (!press.grip) {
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
  listen(list, 'click', (event) => {
    // The keys click without a press.
    const { handle, closes } = (event.detail && tap) || {
      handle: event.target.closest('[data-part="handle"]'),
    };
    tap = undefined;
    const count = list.children.length;
    if (!handle || closes || count < 2) return;
    const place = placeOf(handle);
    menu.show(handle, { first: !place, last: place === count - 1, byKeys: !event.detail });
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
    moveTo(handle, from + step);
  });
  signal.addEventListener('abort', () => release(true));
}
