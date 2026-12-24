import { checkRow, createMenuKeys, followPointer, pressLink } from '../menu-keys.js';
import { placeBeside, setOverlayOrigin } from '../overlay-origin.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
  followInput,
  trackOpen,
} from '../overlay-state.js';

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
    const anchor = (trigger ?? root).getBoundingClientRect();
    const rtl = win.getComputedStyle(trigger ?? root).direction === 'rtl';
    const gap = Math.max(0, Number(root.dataset.gap ?? 6));
    const pos = root.dataset.position || 'bottom';
    const cap = '--ui-popover-available-height';
    const { clientWidth: w, clientHeight: h } = doc.documentElement;
    const before = anchor.left - panel.offsetWidth - gap;
    const after = anchor.right + gap;
    const fits = { left: before >= 4, right: after + panel.offsetWidth <= w - 4 };
    // The wanted side, else the other one. With room on neither the panel goes below or above,
    // because at the side it would lie over its own trigger.
    const sides = { left: ['left', 'right'], right: ['right', 'left'] }[pos];
    const side = !origin && sides?.find((name) => fits[name]);
    let x, y;
    if (origin || side) panel.style.removeProperty(cap);
    else ({ x, y } = placeBeside(panel, anchor, { gap, cap, rtl, above: pos === 'top' }));
    // Layout sizes, because the entrance scales the painted box.
    const { offsetWidth: width, offsetHeight: height } = panel;
    if (origin) {
      // A menu opened at the pointer keeps one corner under it.
      x = rtl || origin.x + width > w - 4 ? origin.x - width : origin.x;
      if (x < 4) x = origin.x;
      y = origin.y + height > h - 4 && origin.y - height >= 4 ? origin.y - height : origin.y;
    } else if (side) {
      x = side === 'left' ? before : after;
      y = anchor.top + (anchor.height - height) / 2;
    }
    x = Math.max(4, Math.min(x, w - width - 4));
    y = Math.max(4, Math.min(y, h - height - 4));
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    const facing = origin ? { left: origin.x, top: origin.y, width: 0, height: 0 } : anchor;
    setOverlayOrigin(panel, facing, x, y);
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
  const panel = root.querySelector('[role="menu"]');
  if (!panel) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const items = () => Array.from(panel.querySelectorAll('[role^="menuitem"]:not(:disabled)'));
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
  followPointer(panel, items, signal);
  root.addEventListener(
    'contextmenu',
    (event) => {
      if (panel.contains(event.target)) return;
      event.preventDefault();
      open(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined);
    },
    { signal },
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
      if (!item || item.matches(':disabled')) return;
      checkRow(item, panel);
      popup.close(true);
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
    life.abort();
    popup.dispose();
  };
}
