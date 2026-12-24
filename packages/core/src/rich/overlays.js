import { checkRow, createMenuKeys, followPointer, pressLink } from '../menu-keys.js';
import { placeAround, placementOf, setOverlayOrigin } from '../overlay-origin.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
  followInput,
  trackOpen,
} from '../overlay-state.js';
import { createSubmenus, menuOf } from '../submenu.js';
import { enableSwipe } from '../swipe.js';

// All overlays live in the top layer where supported. Their fallback uses the
// same viewport coordinates and dismissal behavior without a positioning dependency.
// Without a trigger the panel belongs to its root, wherever that sits in the page.
function floating(root, panel, trigger, { onOpen, onEscape } = {}) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const native = typeof panel.showPopover === 'function';
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(panel, signal);
  let origin;
  let returning = false;
  let refocus = false;
  const isOpen = () => (native ? panel.matches(':popover-open') : panel.hasAttribute('data-open'));
  const report = trackOpen(root, { isOpen, show, hide, signal });
  function place() {
    if (!isOpen()) return;
    const from = trigger ?? root;
    const cap = '--fui-popover-available-height';
    if (!origin) {
      const anchor = from.getBoundingClientRect();
      if (root.dataset.width === 'trigger')
        panel.style.setProperty('--fui-popover-trigger-width', anchor.width + 'px');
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
  /** Catch up with the panel, whoever opened or closed it. */
  function sync() {
    trigger?.setAttribute('aria-expanded', String(isOpen()));
    place();
    if (isOpen()) focus.remember();
    else focus.forget();
    if (!signal.aborted && report() && isOpen()) onOpen?.();
  }
  function hide() {
    if (!isOpen()) return;
    returning = true;
    if (refocus) focus.restore(trigger);
    else focus.restoreLost(trigger);
    refocus = false;
    if (native) panel.hidePopover();
    else panel.removeAttribute('data-open');
    returning = false;
    sync();
  }
  function show() {
    if (!root.isConnected) return;
    focus.remember();
    if (!isOpen()) {
      if (native) panel.showPopover();
      else panel.setAttribute('data-open', '');
    }
    sync();
  }
  function open(point) {
    origin = point;
    if (isOpen() || askOpen(root, true)) show();
  }
  /** Pass true to bring focus back even when the panel does not hold it. */
  function close(returnFocus = false) {
    if (!isOpen()) return;
    refocus = returnFocus;
    if (askOpen(root, false)) hide();
  }
  panel.addEventListener('beforetoggle', () => followInput(panel), { signal });
  panel.addEventListener('toggle', sync, { signal });
  win.addEventListener('resize', place, { signal });
  doc.addEventListener(
    'scroll',
    (event) => {
      if (!panel.contains(event.target)) place();
    },
    { signal, capture: true, passive: true },
  );
  doc.addEventListener(
    'pointerdown',
    (event) => {
      // The browser closes an auto popover whatever the answer is, so there is nothing to ask.
      if (native && panel.popover !== 'manual') return;
      if (
        isOpen() &&
        !event.composedPath().includes(panel) &&
        !(trigger && event.composedPath().includes(trigger))
      )
        close();
    },
    { signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (!isOpen() || !answersEscape(event, root, panel)) return;
      event.preventDefault();
      onEscape?.();
      close();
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
      if (root.isConnected) hide();
      else focus.restoreLost();
    },
  };
}

export function enhancePopover(root) {
  const panel = root.querySelector('[popover]');
  if (!panel) return () => {};
  const trigger = Array.from(root.querySelectorAll('[popovertarget]')).find(
    (button) => !panel.contains(button),
  );
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  let timer;
  // Escape and the close control hold a hover preview shut until the pointer or focus comes back.
  let dismissed = false;
  const popup = floating(root, panel, trigger, { onEscape: () => (dismissed = true) });
  const hover = () => root.hasAttribute('data-hover');
  // On a narrow window it can be a sheet, which a finger pushes back down.
  if (root.dataset.narrow === 'sheet')
    enableSwipe(panel, {
      signal,
      edge: () =>
        doc.defaultView.matchMedia('(width < 30rem)').matches && { vertical: true, sign: 1 },
      dismiss(time, release) {
        popup.close();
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
        popup.open();
      } else if (!panel.showPopover) {
        if (popup.isOpen()) popup.close();
        else popup.open();
      } else if (!askOpen(root, !popup.isOpen())) event.preventDefault();
    },
    { signal },
  );
  const enter = () => {
    clearTimeout(timer);
    if (hover() && !dismissed && !popup.isOpen()) popup.open();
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
        popup.close();
      }
    }, 180);
  };
  for (const part of [trigger, panel]) {
    part?.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return;
        if (part === trigger && event.relatedTarget && !root.contains(event.relatedTarget))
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
      if (event.relatedTarget && !root.contains(event.relatedTarget)) dismissed = false;
      enter();
    },
    { signal },
  );
  root.addEventListener('focusout', leave, { signal });
  panel.addEventListener(
    'click',
    (event) => {
      if (!event.target.closest('[data-popover-close]')) return;
      dismissed = true;
      popup.close(true);
    },
    { signal },
  );
  return () => {
    clearTimeout(timer);
    popup.dispose();
    life.abort();
  };
}

export function enhanceContext(root) {
  const trigger = root.querySelector('[data-context-trigger]');
  // The area may hold menus of its own, such as one in every row of a table.
  const panel = root.querySelector(':scope > [role="menu"]') ?? root.querySelector('[role="menu"]');
  if (!panel) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const submenus = createSubmenus(panel, signal);
  const items = submenus.rows;
  const moveFocus = createMenuKeys(items);
  // The row that takes focus on opening: 0 for the first, -1 for the last.
  let entry;
  const popup = floating(root, panel, trigger, { onOpen: enter });
  function enter() {
    if (entry === undefined) panel.focus({ preventScroll: true });
    else items().at(entry)?.focus();
    entry = undefined;
  }
  function open(point, row) {
    const wasOpen = popup.isOpen();
    entry = row;
    popup.open(point);
    if (wasOpen) enter();
  }
  panel.tabIndex = -1;
  followPointer(panel, items, signal, submenus.heading);
  root.addEventListener(
    'ui:open-change',
    (event) => {
      if (event.target === root && !event.detail.open) submenus.close();
    },
    { signal },
  );
  root.addEventListener(
    'contextmenu',
    (event) => {
      if (panel.contains(event.target)) return;
      event.preventDefault();
      open(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined);
    },
    { signal },
  );
  // Safari on a phone sends no contextmenu event. A finger that rests asks for the menu here.
  let rest;
  let from;
  let held = false;
  const release = () => clearTimeout(rest);
  root.addEventListener(
    'pointerdown',
    (event) => {
      release();
      held = false;
      if (event.pointerType !== 'touch' || !event.isPrimary || panel.contains(event.target)) return;
      // A card of a board is picked up that way.
      if (event.target.closest('[draggable="true"]')) return;
      from = { x: event.clientX, y: event.clientY };
      rest = setTimeout(() => {
        held = true;
        open(from);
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
  for (const type of ['pointerup', 'pointercancel', 'contextmenu'])
    root.addEventListener(type, release, { signal });
  // The finger that opened the menu goes up again, which is no click on what lies below.
  root.addEventListener(
    'click',
    (event) => {
      if (!held || panel.contains(event.target)) return;
      held = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );
  trigger?.addEventListener(
    'click',
    (event) => {
      if (popup.isOpen()) popup.close();
      // A click from the keyboard has no count, and starts on the first row.
      else open(undefined, event.detail ? undefined : 0);
    },
    { signal },
  );
  trigger?.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'ContextMenu' ||
        (event.shiftKey && event.key === 'F10') ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault();
        open(undefined, event.key === 'ArrowUp' ? -1 : 0);
      }
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      if (submenus.key(event)) return;
      // Focus goes back to the trigger, and the browser tabs on from there.
      if (event.key === 'Tab') popup.close(true);
      else if (!moveFocus(event)) pressLink(event);
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      const item = event.target.closest('[role^="menuitem"]');
      if (!item || item.matches(':disabled') || submenus.click(event)) return;
      checkRow(item, menuOf(item));
      if (!item.hasAttribute('data-keep-open')) popup.close(true);
      root.dispatchEvent(
        new CustomEvent('ui:context-select', {
          bubbles: true,
          detail: { value: item.dataset.value },
        }),
      );
    },
    { signal },
  );
  return () => {
    release();
    life.abort();
    popup.dispose();
  };
}
