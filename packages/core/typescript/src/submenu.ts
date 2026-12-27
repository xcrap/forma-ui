import { composing } from './composing.js';
import { focusedIn } from './focus.js';
import { createMenuKeys, followPointer, pressLink } from './menu-keys.js';
import { setOverlayOrigin } from './overlay-origin.js';

interface Point {
  x: number;
  y: number;
}

const DELAY = 100;
const ROW = '[role^="menuitem"]';
/** The menu that a node is a row of, which can lie inside another. */
export const menuOf = (node: HTMLElement) => node.closest?.<HTMLElement>('[role="menu"]');

const inTriangle = (p: Point, a: Point, b: Point, c: Point) => {
  const side = (u: Point, v: Point) => (p.x - v.x) * (u.y - v.y) - (u.x - v.x) * (p.y - v.y);
  const sides = [side(a, b), side(b, c), side(c, a)];
  return sides.every((value) => value >= 0) || sides.every((value) => value <= 0);
};

/**
 * Menus inside a menu. A row with aria-haspopup="menu" opens the menu that follows it, beside its
 * own. Returns handlers that say whether an event was theirs, and `heading`, which holds the
 * highlight still while the pointer crosses other rows on its way to the open menu.
 */
export function createSubmenus(panel: HTMLElement, signal: AbortSignal) {
  const doc = panel.ownerDocument;
  const win = doc.defaultView!;
  // From the outside in: the row, its menu, and the menu that the row is in.
  const chain: { row: HTMLElement; menu: HTMLElement; parent: HTMLElement; at: number }[] = [];
  const known = new WeakMap<HTMLElement, ReturnType<typeof createMenuKeys>>();
  let timer: number | undefined;
  let last: Point | undefined;
  let over: HTMLElement | null | undefined;

  const rowOf = (node: HTMLElement) => node.closest?.<HTMLElement>(ROW);
  const childOf = (row: HTMLElement | null) =>
    row?.getAttribute('aria-haspopup') === 'menu' &&
    !(row as HTMLButtonElement).disabled &&
    (row.nextElementSibling as HTMLElement | null);
  const isRtl = () => win.getComputedStyle(panel).direction === 'rtl';
  const rowsIn = (menu: HTMLElement) => () =>
    Array.from(menu.querySelectorAll<HTMLElement>(ROW + ':not(:disabled)')).filter(
      (row) => menuOf(row) === menu && row.getClientRects().length,
    );
  const levelOf = (menu: HTMLElement) => chain.findIndex((entry) => entry.parent === menu);
  // Chrome moves the outer menu at the end of the frame in which the page has scrolled.
  const follow = () =>
    chain.length &&
    setTimeout(() => chain.forEach(({ row, menu, parent }) => place(row, menu, parent)));
  // Rows can come once their menu is open.
  const sized = new win.ResizeObserver(follow);

  function toggle(menu: HTMLElement, open: boolean) {
    if (open !== menu.matches(':popover-open')) menu.togglePopover(open);
  }

  /** Close what this menu has opened, the innermost first. */
  function closeIn(menu = panel) {
    clearTimeout(timer);
    const from = levelOf(menu);
    if (from < 0) return;
    for (const { row, menu } of chain.splice(from).reverse()) {
      row.setAttribute('aria-expanded', 'false');
      toggle(menu, false);
    }
  }

  /** What a key closes is gone at once. */
  function drop({ menu, parent }: (typeof chain)[number]) {
    menu.toggleAttribute('data-instant', true);
    closeIn(parent);
  }

  function place(row: HTMLElement, menu: HTMLElement, parent: HTMLElement) {
    const edge = 4;
    const around = parent.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    const { clientWidth, clientHeight } = doc.documentElement;
    const { offsetWidth: width, offsetHeight: height } = menu;
    const sides = [around.right - 1, around.left - width + 1];
    if (isRtl()) sides.reverse();
    const fits = (x: number) => x >= edge && x + width <= clientWidth - edge;
    let x = sides.find(fits);
    // The first rows line up. On a screen with room on neither side the menu opens under its row.
    let y = box.top - (rowsIn(menu)()[0]?.offsetTop ?? 0) - menu.clientTop;
    if (x === undefined) {
      x = Math.max(edge, Math.min(box.left + 12, clientWidth - width - edge));
      const above = box.bottom + height > clientHeight - edge && box.top - height >= edge;
      y = above ? box.top - height : box.bottom;
    }
    y = Math.max(edge, Math.min(y, clientHeight - height - edge));
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    setOverlayOrigin(menu, box, x, y);
  }

  function open(row: HTMLElement, { enter, instant }: { enter?: boolean; instant?: boolean } = {}) {
    const menu = childOf(row);
    if (!menu) return;
    const parent = menuOf(row)!;
    const entry = chain[levelOf(parent)];
    // The page can have drawn the menu anew since.
    if (entry?.row !== row || entry.menu !== menu) {
      // From one open menu to the next there is nothing to wait for, and nothing to animate.
      instant ||= levelOf(parent) >= 0;
      closeIn(parent);
      menu.toggleAttribute('data-instant', Boolean(instant));
      toggle(menu, true);
      place(row, menu, parent);
      sized.observe(menu);
      row.setAttribute('aria-expanded', 'true');
      chain.push({ row, menu, parent, at: parent.scrollTop });
      if (!known.has(menu)) {
        known.set(menu, createMenuKeys(rowsIn(menu)));
        followPointer(menu, rowsIn(menu), signal, heading);
      }
    }
    if (enter) (rowsIn(menu)()[0] ?? menu).focus({ preventScroll: true });
  }

  function settle(menu: HTMLElement, row: HTMLElement) {
    clearTimeout(timer);
    const entry = chain[levelOf(menu)];
    if (entry?.row === row && entry.menu === childOf(row)) return closeIn(entry.menu);
    // Straight on to the next one: neither fades, or half of each could not be read.
    if (entry && row) {
      entry.menu.toggleAttribute('data-instant', Boolean(childOf(row)));
      closeIn(menu);
    }
    if (childOf(row)) timer = setTimeout(open, entry ? 0 : DELAY, row, { instant: Boolean(entry) });
  }

  /** Called for every move over a menu, with the menu under the pointer. */
  function heading(event: PointerEvent, menu: HTMLElement) {
    const point = { x: event.clientX, y: event.clientY };
    const before = last ?? point;
    last = point;
    const row = rowOf(event.target as HTMLElement);
    const entry = chain[levelOf(menu)];
    if (entry && row !== entry.row) {
      const box = entry.menu.getBoundingClientRect();
      const x = box.left > before.x ? box.left : box.right;
      const corners: [Point, Point] = [
        { x, y: box.top - 8 },
        { x, y: box.bottom + 8 },
      ];
      if (point.x !== before.x && inTriangle(point, before, ...corners)) {
        clearTimeout(timer);
        // A pointer that stops on the way there meant the row it stands on.
        timer = setTimeout(() => {
          if (!row?.matches(':hover')) return;
          over = row;
          row.focus({ preventScroll: true });
          settle(menu!, row!);
        }, 250);
        return true;
      }
    }
    if (over !== row) settle(menu!, row!);
    over = row;
    return false;
  }

  function key(event: KeyboardEvent) {
    const row = rowOf(event.target as HTMLElement);
    const menu = menuOf(event.target as HTMLElement);
    if (!menu || event.defaultPrevented || composing(event)) return false;
    // A field in a menu moves its caret with the arrow keys.
    const inField = (event.target as HTMLElement).matches(
      'input, select, textarea, [contenteditable]',
    );
    const [forward, back] = isRtl() ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const plain = !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);
    const goesBack = event.key === 'Escape' || (event.key === back && !inField);
    const parent = chain.find((entry) => entry.menu === menu);
    if (plain && event.key === forward && childOf(row)) open(row!, { enter: true, instant: true });
    else if (plain && parent && goesBack) {
      drop(parent);
      parent.row.focus({ preventScroll: true });
    } else {
      const entry = chain[levelOf(menu)];
      // A key that takes the highlight to another row also closes the menu of the row it leaves, and
      // the pointer that opened it, or was about to, starts anew.
      if (plain && !goesBack)
        queueMicrotask(() => {
          if (focusedIn(panel) === (entry?.row ?? row)) return;
          clearTimeout(timer);
          over = undefined;
          if (entry) drop(entry);
        });
      // The rows of the outer menu, and Tab, belong to whoever owns that menu.
      if (!parent || event.key === 'Tab') return false;
      if (!known.get(menu)!(event)) pressLink(event);
      return true;
    }
    event.preventDefault();
    return true;
  }

  function click(event: MouseEvent) {
    const row = rowOf(event.target as HTMLElement);
    if (!childOf(row)) return false;
    event.preventDefault();
    clearTimeout(timer);
    const isOpen = chain.some((entry) => entry.row === row);
    // The pointer has opened it by standing here. Only a second tap means to close it.
    if (isOpen && (event as PointerEvent).pointerType === 'touch') closeIn(menuOf(row!)!);
    else open(row!, { enter: !event.detail, instant: !event.detail });
    return true;
  }

  // A menu that scrolls leaves the ones it has opened behind.
  panel.addEventListener(
    'scroll',
    ({ target }) => {
      const entry = chain[levelOf(target as HTMLElement)];
      // The event can be late, and tell of the key before the one that opened it.
      if (!entry || entry.parent.scrollTop === entry.at) return;
      const held = entry.menu.contains(focusedIn(panel));
      closeIn(entry.parent);
      if (held) entry.row.focus({ preventScroll: true });
    },
    { signal, capture: true },
  );
  // A row that goes while it has the focus leaves the keys to the page. They still mean the menu.
  const moveFocus = createMenuKeys(() =>
    rowsIn(chain.findLast(({ menu }) => menu.matches(':popover-open'))?.menu ?? panel)(),
  );
  doc.addEventListener(
    'keydown',
    (event) => event.target === doc.body && panel.matches(':popover-open') && moveFocus(event),
    { signal },
  );
  // A press on the outer menu closes the inner one by itself.
  panel.addEventListener(
    'toggle',
    ({ target }) => {
      const entry = chain.find(({ menu }) => menu === target);
      if (entry && !(target as HTMLElement).matches(':popover-open')) closeIn(entry.parent);
    },
    { signal, capture: true },
  );
  // Closing them would drop the focus, and a page gets a new size for many reasons: a keyboard on the
  // screen, a frame that grows with its menu. A page that scrolls takes them all along.
  for (const name of ['resize', 'scroll'])
    win.addEventListener(name, follow, { signal, capture: true });
  signal.addEventListener('abort', () => clearTimeout(timer));
  function close() {
    over = undefined;
    closeIn();
  }
  return { key, click, heading, close, rows: rowsIn(panel) };
}
