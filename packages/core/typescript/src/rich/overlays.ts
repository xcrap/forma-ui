import type { OpenReason } from '../events.js';
import { focusInside } from '../focus.js';
import { checkRow, createMenuKeys, followPointer, pressLink } from '../menu-keys.js';
import { followPlace, placeAround, placementOf, setOverlayOrigin } from '../overlay-origin.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
  followInput,
  noteOutside,
  trackOpen,
} from '../overlay-state.js';
import { createSubmenus, menuOf } from '../submenu.js';
import { onSwipe } from '../on-swipe.js';

interface FloatingOptions {
  onOpen?: () => void;
  onClose?: () => void;
  onEscape?: () => void;
  about?: () => import('../events.js').ContextAbout | undefined;
}
interface Point {
  x: number;
  y: number;
}

// Without a trigger the panel belongs to its root, wherever that sits in the page. A menu can have
// one in every row, so the trigger is asked for each time.
function floating(
  root: HTMLElement,
  panel: HTMLElement,
  triggerOf: () => HTMLElement | null | undefined,
  { onOpen, onClose, onEscape, about }: FloatingOptions = {},
) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(panel, signal);
  let origin: Point | undefined;
  let returning = false;
  let refocus = false;
  const isOpen = () => panel.matches(':popover-open');
  const report = trackOpen(root, { isOpen, show, hide, signal, about });
  function place() {
    if (!isOpen()) return;
    const from = triggerOf() ?? root;
    const cap = '--_popover-available-height';
    if (!origin) {
      const anchor = from.getBoundingClientRect();
      if (root.dataset.width === 'trigger')
        panel.style.setProperty('--_popover-trigger-width', anchor.width + 'px');
      const wanted = placementOf(root, { side: 'bottom', gap: 6, align: root.dataset.align });
      // Beside its trigger a panel lines up with the middle of it.
      const beside = wanted.side === 'left' || wanted.side === 'right';
      wanted.align ||= beside ? 'center' : 'start';
      return placeAround(panel, anchor, { ...wanted, cap });
    }
    // A menu opened at the pointer keeps one corner under it.
    const { x: at, y: down } = origin;
    const { clientWidth: w, clientHeight: h } = doc.documentElement;
    const rtl = win.getComputedStyle(from).direction === 'rtl';
    panel.style.removeProperty(cap);
    const { offsetWidth: width, offsetHeight: height } = panel;
    let x = rtl || at + width > w - 4 ? at - width : at;
    if (x < 4) x = at;
    x = Math.max(4, Math.min(x, w - width - 4));
    const y = down + height > h - 4 && down - height >= 4 ? down - height : down;
    const top = Math.max(4, Math.min(y, h - height - 4));
    panel.style.left = x + 'px';
    panel.style.top = top + 'px';
    setOverlayOrigin(panel, { left: at, top: down, width: 0, height: 0 }, x, top);
  }
  const follow = followPlace(root, place);
  /** Catch up with the panel, whoever opened or closed it. */
  function sync() {
    triggerOf()?.setAttribute('aria-expanded', String(isOpen()));
    place();
    follow(...(isOpen() && !signal.aborted ? [panel, triggerOf()] : []));
    if (isOpen()) focus.remember();
    else focus.forget();
    if (signal.aborted || !report()) return;
    if (isOpen()) onOpen?.();
    else onClose?.();
  }
  function hide() {
    if (!isOpen()) return;
    returning = true;
    if (refocus) focus.restore(triggerOf());
    else focus.restoreLost(triggerOf());
    refocus = false;
    panel.hidePopover();
    returning = false;
    sync();
  }
  function show() {
    if (!root.isConnected) return;
    focus.remember();
    if (!isOpen()) panel.showPopover();
    sync();
  }
  function open(reason?: OpenReason, point?: Point) {
    origin = point;
    if (isOpen() || askOpen(root, true, reason, about?.())) show();
  }
  /** Pass true to bring focus back even when the panel does not hold it. */
  function close(reason?: OpenReason, returnFocus: boolean = false) {
    if (!isOpen()) return;
    refocus = returnFocus;
    if (askOpen(root, false, reason, about?.())) hide();
  }
  panel.addEventListener(
    'beforetoggle',
    (event) => {
      followInput(panel);
      noteOutside(root, event);
    },
    { signal },
  );
  panel.addEventListener('toggle', sync, { signal });
  win.addEventListener('resize', place, { signal });
  doc.addEventListener(
    'scroll',
    (event) => {
      if (!panel.contains(event.target as Node)) place();
    },
    { signal, capture: true, passive: true },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      // The browser closes an auto popover whatever the answer is, so there is nothing to ask.
      if (panel.popover !== 'manual') return;
      if (
        isOpen() &&
        !event.composedPath().includes(panel) &&
        !event.composedPath().includes(triggerOf()!)
      )
        close('outside');
    },
    { signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (!isOpen() || !answersEscape(event, root, panel)) return;
      event.preventDefault();
      onEscape?.();
      close('escape');
    },
    { signal },
  );
  return {
    open,
    close,
    isOpen,
    isReturning: () => returning,
    dispose() {
      life.abort();
      follow();
      if (!root.isConnected) return focus.restoreLost();
      hide();
      if (panel.isConnected) return;
      // Another panel has taken its place, and that one is closed.
      focus.restoreLost(triggerOf());
      report();
    },
  };
}

export function popoverParts(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>('[popover]');
  const buttons = Array.from(root.querySelectorAll<HTMLElement>('[popovertarget]'));
  return [panel, buttons.find((button) => !panel?.contains(button))];
}

export function enhancePopover(root: HTMLElement) {
  const [panel, trigger] = popoverParts(root);
  if (!panel) return () => {};
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  let timer: number | undefined;
  // Escape and the close control hold a hover preview shut until the pointer or focus comes back.
  let dismissed = false;
  const popup = floating(root, panel, () => trigger, { onEscape: () => (dismissed = true) });
  const hover = () => root.hasAttribute('data-hover');
  // On a narrow window it can be a sheet, which a finger pushes back down.
  if (root.dataset.narrow === 'sheet')
    onSwipe(panel, {
      signal,
      edge: () =>
        doc.defaultView!.matchMedia('(width < 30rem)').matches && { vertical: true, sign: 1 },
      dismiss(_time, release) {
        popup.close('swipe');
        if (popup.isOpen()) return false;
        release();
        return true;
      },
    });
  trigger?.addEventListener(
    'click',
    (event) => {
      if (hover()) {
        // A pointer or focus can open the preview before the click default runs.
        event.preventDefault();
        dismissed = false;
        popup.open('trigger');
      } else if (!askOpen(root, !popup.isOpen(), 'trigger')) event.preventDefault();
    },
    { signal },
  );
  const enter = () => {
    clearTimeout(timer);
    if (hover() && !dismissed && !popup.isOpen()) popup.open('hover');
  };
  const leave = () => {
    clearTimeout(timer);
    if (!hover()) return;
    timer = setTimeout(() => {
      if (
        !trigger?.matches(':hover') &&
        !panel.matches(':hover') &&
        !root.contains(focusedIn(root))
      ) {
        dismissed = false;
        popup.close('hover');
      }
    }, 180);
  };
  for (const part of [trigger, panel]) {
    part?.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return;
        if (part === trigger && event.relatedTarget && !root.contains(event.relatedTarget as Node))
          dismissed = false;
        enter();
      },
      { signal },
    );
    part?.addEventListener('pointerleave', leave, { signal });
  }
  root.addEventListener(
    'focusin',
    (event) => {
      if (popup.isReturning()) return;
      if (event.relatedTarget && !root.contains(event.relatedTarget as Node)) dismissed = false;
      enter();
    },
    { signal },
  );
  root.addEventListener('focusout', leave, { signal });
  panel.addEventListener(
    'click',
    (event) => {
      if (!(event.target as HTMLElement).closest<HTMLElement>('[data-popover-close]')) return;
      dismissed = true;
      popup.close('close', true);
    },
    { signal },
  );
  return () => {
    clearTimeout(timer);
    popup.dispose();
    life.abort();
  };
}

export const contextParts = (root: HTMLElement) => [
  // The area may hold menus of its own, such as one in every row of a table.
  root.querySelector<HTMLElement>(':scope > [role="menu"]') ??
    root.querySelector<HTMLElement>('[role="menu"]'),
];

const VALUE = '[data-context-value]';
const TRIGGER = '[data-context-trigger]';
const opened = new WeakMap<Element, { target: HTMLElement; context?: string }>();
/** What an open context menu is about: the element that was pressed, and the value around it. */
export const contextOf = (root: Element) => opened.get(root);

export function enhanceContext(root: HTMLElement) {
  const [panel] = contextParts(root);
  if (!panel) return () => {};
  const win = root.ownerDocument.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  // An area can stand in another one, as a file does in its folder. The inner one answers.
  const inArea = (node: HTMLElement) => node.closest<HTMLElement>('[data-fui="context"]') === root;
  // What floats over the area, like the menu itself or the panel of a button, is not part of it.
  const inLayer = (node: HTMLElement) => {
    const layer = node.closest<HTMLElement>('[popover], dialog');
    return Boolean(layer) && layer !== root && root.contains(layer);
  };
  const ownerOf = (node?: HTMLElement) => node?.closest<HTMLElement>(VALUE);
  const isMine = ({ target }: Event) =>
    !root.hasAttribute('data-disabled') &&
    inArea(target as HTMLElement) &&
    !inLayer(target as HTMLElement) &&
    (!root.hasAttribute('data-values-only') ||
      Boolean(
        (target as HTMLElement).closest<HTMLElement>(TRIGGER) ?? ownerOf(target as HTMLElement),
      ));
  /** The visible button for what the menu is about. There can be one for all or one in every row. */
  function trigger() {
    const buttons = Array.from(root.querySelectorAll<HTMLElement>(TRIGGER)).filter(inArea);
    const about = opened.get(root);
    if (!about) return buttons[0];
    const pressed = about.target.closest<HTMLElement>(TRIGGER);
    if (buttons.includes(pressed!)) return pressed;
    return buttons.find((button) => ownerOf(button) === ownerOf(about.target));
  }
  const submenus = createSubmenus(panel, signal);
  const items = submenus.rows;
  const moveFocus = createMenuKeys(items);
  // The row that takes focus on opening: 0 for the first, -1 for the last.
  let entry: number | undefined;
  // The row of the page that the menu is about, marked for the styles.
  let marked: HTMLElement | null | undefined;
  const popup = floating(root, panel, trigger, {
    about: () => opened.get(root),
    onOpen: enter,
    onClose: forget,
  });
  function mark(row?: HTMLElement | null) {
    marked?.removeAttribute('data-context-open');
    marked = row;
    marked?.setAttribute('data-context-open', '');
  }
  function forget() {
    submenus.close();
    mark();
    opened.delete(root);
  }
  function enter() {
    mark(ownerOf(opened.get(root)?.target));
    const row = entry !== undefined && items().at(entry);
    if (row) focusInside(row);
    else panel!.focus({ preventScroll: true });
    entry = undefined;
  }
  function open(target: HTMLElement, point?: Point, row?: number) {
    // For another row it is another menu, so a page that listens hears that the first one closed.
    if (popup.isOpen() && ownerOf(target) !== ownerOf(opened.get(root)?.target))
      popup.close('trigger');
    const wasOpen = popup.isOpen();
    entry = row;
    opened.set(root, { target, context: ownerOf(target)?.dataset.contextValue });
    popup.open('trigger', point);
    if (wasOpen) enter();
  }
  /** Where a key opens it: under the element with focus, at the edge where its text starts. */
  function under(element: HTMLElement) {
    const { left, right, bottom } = element.getBoundingClientRect();
    return { x: win.getComputedStyle(element).direction === 'rtl' ? right : left, y: bottom };
  }
  panel.tabIndex = -1;
  followPointer(panel, items, signal, submenus.heading);
  // Windows sends a contextmenu event for the same key after it, to the row that has focus by then.
  let keyed = false;
  root.addEventListener(
    'contextmenu',
    (event) => {
      if (keyed && panel.contains(event.target as Node)) event.preventDefault();
      if (event.defaultPrevented || !isMine(event)) return;
      event.preventDefault();
      const { target, clientX: x, clientY: y } = event as typeof event & { target: HTMLElement };
      open(target as HTMLElement, x || y ? { x, y } : under(target as HTMLElement));
    },
    { signal },
  );
  // Safari on a phone sends no contextmenu event. A finger that rests asks for the menu here.
  let rest: number | undefined;
  let from: Point | undefined;
  let held = false;
  const release = () => clearTimeout(rest);
  root.addEventListener(
    'pointerdown',
    (event) => {
      release();
      held = false;
      if (event.pointerType !== 'touch' || !event.isPrimary || !isMine(event)) return;
      // A card of a board is picked up that way.
      if ((event.target as HTMLElement).closest<HTMLElement>('[draggable="true"]')) return;
      const { target } = event as typeof event & { target: HTMLElement };
      from = { x: event.clientX, y: event.clientY };
      rest = setTimeout(() => {
        held = true;
        open(target as HTMLElement, from);
      }, 500);
    },
    { signal },
  );
  root.addEventListener(
    'pointermove',
    (event) => {
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 8) release();
    },
    { signal, passive: true },
  );
  for (const type of ['pointerup', 'pointercancel', 'contextmenu'] as const)
    root.addEventListener(type, release, { signal });
  // The finger that opened the menu goes up again, which is no click on what lies below.
  root.addEventListener(
    'click',
    (event) => {
      if (!held || panel.contains(event.target as Node)) return;
      held = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>(TRIGGER);
      if (!button || !isMine(event)) return;
      if (popup.isOpen() && button === trigger()) popup.close('trigger');
      // A click from the keyboard has no count, and starts on the first row.
      else open(button, undefined, event.detail ? undefined : 0);
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (event) => {
      const { key, target } = event as typeof event & { target: HTMLElement };
      if (event.defaultPrevented || !isMine(event)) return;
      const button = (target as HTMLElement).closest<HTMLElement>(TRIGGER);
      const asks = event.shiftKey && key === 'F10';
      // Elsewhere the menu key arrives as a contextmenu event.
      if (!asks && !(button && ['ContextMenu', 'ArrowDown', 'ArrowUp'].includes(key))) return;
      event.preventDefault();
      keyed = true;
      open(
        target as HTMLElement,
        button ? undefined : under(target as HTMLElement),
        key === 'ArrowUp' ? -1 : 0,
      );
    },
    { signal },
  );
  root.addEventListener('keyup', () => setTimeout(() => (keyed = false)), { signal });
  panel.addEventListener(
    'keydown',
    (event) => {
      if (submenus.key(event)) return;
      // Focus goes back to the trigger, and the browser tabs on from there.
      if (event.key === 'Tab') popup.close('blur', true);
      else if (!moveFocus(event)) pressLink(event);
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      const item = (event.target as HTMLElement).closest<HTMLElement>('[role^="menuitem"]');
      if (!item || item.matches(':disabled') || submenus.click(event)) return;
      checkRow(item, menuOf(item)!);
      const about = opened.get(root);
      if (!item.hasAttribute('data-keep-open')) popup.close('pick', true);
      root.dispatchEvent(
        new CustomEvent('fui:context-select', {
          bubbles: true,
          detail: { value: item.dataset.value, ...about },
        }),
      );
    },
    { signal },
  );
  return () => {
    release();
    life.abort();
    popup.dispose();
    forget();
  };
}
