import { byKey } from '../by-key.js';
import type { Detail } from '../events.js';
import type { Listen } from '../events.js';
import { enhanceDropdown } from '../dropdown.js';
import { made, share } from '../enhance.js';
import { moveNode } from '../move.js';
import { scrollStep } from '../rich/edge-scroll.js';
import { placesOf, rest, shiftOf, slide } from '../rich/flip.js';
import { word } from '../words.js';
import { partId } from './flyout.js';
import { part } from './shared.js';

interface SortOptions {
  root: HTMLElement;
  signal: AbortSignal;
  onSort: (tile: HTMLElement, byKeys: boolean, from: number) => boolean | void;
  keeps?: string;
  drag?: boolean;
}

/** How long a finger rests on a tile to pick it up, and how far a mouse moves to do so. */
const HOLD = 350;
const REACH = 4;
const controls = 'a, button, input, [data-part="actions"]';

/** The menu of a handle, for whoever cannot drag. All handles share it, and it stands on one. */
function moveMenu(
  root: HTMLElement,
  signal: AbortSignal,
  onPick: (handle: HTMLElement, value: string) => void,
) {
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
  let handle: HTMLElement;
  const isOpen = () => panel.matches(':popover-open');
  const own = <K extends 'fui:open-change' | 'fui:before-open-change' | 'fui:dropdown-select'>(
    type: K,
    run: (detail: Detail<K>) => void,
  ) =>
    menu.addEventListener(
      type,
      (event) => {
        // Only a means to an end, which the page hears of as `fui:sort`.
        event.stopPropagation();
        run((event as CustomEvent<Detail<K>>).detail);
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
    isOn: (node: Element | null) => isOpen() && handle === node,
    show(
      node: HTMLElement,
      { first, last, byKeys }: { first: boolean; last: boolean; byKeys: boolean },
    ) {
      handle = node;
      panel.setAttribute('aria-label', handle.getAttribute('aria-label')!);
      for (const row of rows)
        row.disabled = /start|earlier/i.test(row.dataset.value!) ? first : last;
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
      if (byKeys) rows.find((row) => !row.disabled)!.focus();
    },
  };
}

/**
 * Change the order of the items of a list: with a mouse, with a finger that rests on one, with the
 * arrow keys on its handle, or with the menu that a click on the handle opens. The item itself
 * follows the pointer and the others make room. `onSort` gets the item that has moved, whether that
 * has to be said, because it was not dragged, and the place it had. When it returns `false`, the item
 * goes back there. A press on what `keeps` names is never a drag.
 */
export function sortTiles(
  list: HTMLElement,
  { root, signal, onSort, keeps = controls, drag = true }: SortOptions,
) {
  const doc = list.ownerDocument;
  const win = doc.defaultView!;
  // A place that is kept for what is still loading is none of them.
  const tiles = () =>
    Array.from(list.children as HTMLCollectionOf<HTMLElement>).filter(
      (tile) => !('placeholder' in tile.dataset),
    );
  let press:
    | {
        tile: HTMLElement;
        life: AbortController;
        id: number;
        x: number;
        y: number;
        timer?: number;
        grip?: { x: number; y: number };
        home?: number;
      }
    | undefined;
  // What the last press was on, until its click. A finger that has held a tile clicks on the tile.
  let tap: { handle: HTMLElement | null; closes: boolean } | undefined;
  // A tile was in the air until just now.
  let landed = false;

  /** How a tile goes to its place. What a key does is there at once. */
  function timingOf(tile: HTMLElement) {
    const style = win.getComputedStyle(tile);
    return {
      duration: byKey() ? 0 : parseFloat(style.transitionDuration) * 1000 || 0,
      easing: style.getPropertyValue('--fui-ease-settle').trim() || 'ease-out',
    };
  }
  /** Put a tile in another place. What moves aside slides, and so does the tile if it is not held. */
  function put(tile: HTMLElement, index: number, held?: boolean) {
    const all = tiles();
    const others = all.filter((other) => other !== tile);
    const timing = timingOf(tile);
    // Only those between the two places move, and only what is seen has to slide.
    const from = all.indexOf(tile!);
    const between = others.slice(Math.min(from, index), Math.max(from, index));
    const moving = (held ? between : [...between, tile]).map((item) => [item, item] as const);
    const before = placesOf(moving);
    moveNode(list, tile, others[index] ?? others.at(-1)?.nextElementSibling);
    const after = placesOf(moving);
    const seen = ({ top, height }: Pick<DOMRect, 'top' | 'height'>) =>
      top < win.innerHeight && top + height > 0;
    slide(
      moving.filter(([item]) => seen(before.get(item)!) || seen(after.get(item)!)),
      before,
      timing,
    );
  }
  /** Keep the tile under the pointer, wherever its place in the list is now. */
  function follow() {
    const { tile, x, y, grip } = press!;
    tile.style.translate = '';
    const { left, top } = tile.getBoundingClientRect();
    tile.style.translate = `${x - grip!.x - left}px ${y - grip!.y - top}px`;
  }
  function track() {
    const { tile, x, y } = press!;
    // The page has drawn the list anew, and the tile must not come back into it.
    if (tile.parentElement !== list) return release(true);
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
    const { tile, x, y } = press!;
    const { left, top } = tile.getBoundingClientRect();
    press!.grip = { x: x - left, y: y - top };
    press!.home = tiles().indexOf(tile);
    // One that is still on its way home is in the hand again from here, and stays under it. Another
    // one that is just landing makes way for it.
    rest(tile);
    for (const other of tiles())
      if (other !== tile)
        for (const move of other.getAnimations())
          if ((move as CSSTransition).transitionProperty === 'z-index') move.finish();
    tile.setAttribute('data-dragging', '');
    follow();
    if (press!.id !== undefined) tile.setPointerCapture(press!.id);
    win.requestAnimationFrame(scroll);
  }
  /** Near an edge of the window, or of a box that scrolls, the list goes on under the tile. */
  function scroll() {
    if (!press?.grip) return;
    const step = scrollStep(list, press.x, press.y);
    if (step) {
      step.box.scrollBy({ top: step.down, left: step.over, behavior: 'instant' });
      track();
    }
    win.requestAnimationFrame(scroll);
  }
  /** Move the tile of a handle to another place, or to the end that is nearest to it. */
  function moveTo(handle: HTMLElement, to: number) {
    const all = tiles();
    const tile = all.find((item) => item.contains(handle))!;
    const place = Math.min(all.length - 1, Math.max(0, to));
    const from = all.indexOf(tile!);
    // The page can take the tile away while the menu of its handle is open.
    if (!tile || place === from) return;
    put(tile, place);
    if (onSort(tile, true, from) === false) put(tile, from);
    // Not every browser moves a tile without taking the focus, and React moves it once more.
    handle.focus();
    queueMicrotask(() => handle.focus());
  }
  if (!drag) return moveTo;
  const placeOf = (handle: HTMLElement) => tiles().findIndex((item) => item.contains(handle))!;
  const menu = moveMenu(root, signal, (handle, value) => {
    const from = placeOf(handle);
    const places: Record<string, number> = {
      toStart: 0,
      earlier: from - 1,
      later: from + 1,
      toEnd: Infinity,
    };
    moveTo(handle, places[value]);
  });
  function release(cancelled?: boolean, stillDown?: boolean) {
    if (!press) return;
    const { tile, timer, grip, home, life } = press!;
    win.clearTimeout(timer);
    life.abort();
    press = undefined;
    if (!grip) return;
    const from = placesOf([[tile, tile]]);
    tile.style.translate = '';
    tile.removeAttribute('data-dragging');
    landed = true;
    const forget = () => win.setTimeout(() => (landed = false));
    if (stillDown) listen(doc, 'pointerup', forget, { capture: true, once: true });
    else forget();
    const at = tiles().indexOf(tile);
    if (at < 0) return;
    if (at !== home && (cancelled || onSort(tile, false, home!) === false)) put(tile, home!);
    // Escape has put it down already.
    if (byKey()) for (const move of tile.getAnimations({ subtree: true })) move.finish();
    // React puts it in its new place after this.
    queueMicrotask(() => slide([[tile, tile]], from, timingOf(tile)));
  }
  const listen: Listen = (node, type, handler, options) =>
    node.addEventListener(type, handler as EventListener, { signal, ...options });

  listen(list, 'pointerdown', (event) => {
    if (press || event.button || !event.isPrimary) return;
    const tile = tiles().find((item) => item.contains(event.target as Node));
    const handle = (event.target as HTMLElement).closest<HTMLElement>('[data-part="handle"]');
    tap = { handle, closes: menu.isOn(handle) };
    if (!tile || (!handle && (event.target as HTMLElement).closest<HTMLElement>(keeps))) return;
    const byTouch = event.pointerType === 'touch';
    const life = new AbortController();
    press = { tile, life, id: event.pointerId, x: event.clientX, y: event.clientY };
    if (byTouch) press.timer = win.setTimeout(lift, handle ? 0 : HOLD);
    const mine = (
      type: 'pointermove' | 'pointerup' | 'pointercancel',
      run: (event: PointerEvent) => void,
    ) =>
      doc.addEventListener(
        type,
        (e) => {
          if (e.pointerId === event.pointerId) run(e);
        },
        { signal: life.signal },
      );
    mine('pointermove', (e) => {
      // The button went up somewhere else.
      if (!e.buttons) return release(true);
      const far =
        Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > (byTouch ? 8 : REACH);
      if (far) tap!.handle = null;
      if (!press!.grip) {
        if (!far) return;
        // A finger that moves at once scrolls the page.
        if (byTouch) return release(true);
        lift();
      }
      Object.assign(press!, { x: e.clientX, y: e.clientY });
      track();
    });
    mine('pointerup', () => release());
    mine('pointercancel', () => release(true));
  });
  // The end of a drag is not a click on the link that the tile was held by.
  listen(
    list,
    'click',
    (event) => {
      if (!landed || !event.detail) return;
      landed = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  listen(list, 'click', (event) => {
    // The keys click without a press.
    const { handle, closes } = (event.detail && tap) || {
      handle: (event.target as HTMLElement).closest<HTMLElement>('[data-part="handle"]'),
    };
    tap = undefined;
    const count = tiles().length;
    if (!handle || closes || count < 2) return;
    const place = placeOf(handle);
    menu.show(handle, { first: !place, last: place === count - 1, byKeys: !event.detail });
  });
  // Once a finger holds a tile, the page stays where it is.
  listen(list, 'touchmove', (event) => press?.grip && event.preventDefault(), { passive: false });
  for (const type of ['dragstart', 'contextmenu', 'selectstart'] as const)
    listen(list, type, (event) => press && event.preventDefault());
  // Escape belongs to the tile in the air, not to a dialog around the list.
  listen(
    win,
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !press?.grip) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      release(true, true);
    },
    { capture: true },
  );
  listen(list, 'keydown', (event) => {
    const handle = (event.target as HTMLElement).closest<HTMLElement>('[data-part="handle"]');
    if (!handle || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = tiles();
    const tile = all.find((item) => item.contains(handle))!;
    const from = all.indexOf(tile!);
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
  return moveTo;
}
