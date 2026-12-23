import { checkRow, createMenuKeys, followPointer, pressLink } from '../menu-keys.js';
import { placeBeside, setOverlayOrigin } from '../overlay-origin.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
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
    const beside = origin || pos === 'left' || pos === 'right';
    let x, y;
    if (beside) panel.style.removeProperty(cap);
    else ({ x, y } = placeBeside(panel, anchor, { gap, cap, rtl, above: pos === 'top' }));
    // Layout sizes, because the entrance scales the painted box.
    const { offsetWidth: width, offsetHeight: height } = panel;
    if (origin) {
      // A menu opened at the pointer keeps one corner under it.
      x = rtl || origin.x + width > w - 4 ? origin.x - width : origin.x;
      if (x < 4) x = origin.x;
      y = origin.y + height > h - 4 && origin.y - height >= 4 ? origin.y - height : origin.y;
    } else if (beside) {
      x = pos === 'left' ? anchor.left - width - gap : anchor.right + gap;
      if (x < gap) x = anchor.right + gap;
      else if (x + width > w - gap) x = anchor.left - width - gap;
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

export function enhanceTooltip(root) {
  const tip = root.querySelector('[role="tooltip"]');
  const anchor = root.querySelector('[aria-describedby]');
  if (!tip || !anchor) return () => {};
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const nativePopover = typeof tip.showPopover === 'function';
  function place() {
    if (!(nativePopover ? tip.matches(':popover-open') : tip.hasAttribute('data-open'))) return;
    const rect = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tip;
    const margin = 4;
    const gap = 6;
    const pos = root.dataset.position || 'top';
    const w = doc.documentElement.clientWidth,
      h = doc.documentElement.clientHeight;
    const above = rect.top - height - gap;
    const below = rect.bottom + gap;
    let left = rect.left + (rect.width - width) / 2;
    let top = pos === 'bottom' ? below : above;
    if (pos === 'left' || pos === 'right') {
      const before = rect.left - width - gap;
      const after = rect.right + gap;
      left = pos === 'left' ? before : after;
      top = rect.top + (rect.height - height) / 2;
      if (left < margin) left = after;
      else if (left + width > w - margin) left = before;
    } else if (top < margin) top = below;
    else if (top + height > h - margin) top = above;
    left = Math.max(margin, Math.min(left, w - width - margin));
    top = Math.max(margin, Math.min(top, h - height - margin));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    setOverlayOrigin(tip, rect, left, top);
  }
  function localFallback() {
    let hovered = false,
      focused = false;
    function display(open) {
      if (nativePopover) {
        if (open && !tip.matches(':popover-open')) tip.showPopover();
        else if (!open && tip.matches(':popover-open')) tip.hidePopover();
      } else tip.toggleAttribute('data-open', open);
      place();
    }
    root.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'touch') {
          hovered = true;
          display(true);
        }
      },
      { signal },
    );
    root.addEventListener(
      'pointerleave',
      () => {
        hovered = false;
        display(focused);
      },
      { signal },
    );
    anchor.addEventListener(
      'focus',
      () => {
        focused = true;
        display(true);
      },
      { signal },
    );
    anchor.addEventListener(
      'blur',
      () => {
        focused = false;
        display(hovered);
      },
      { signal },
    );
    doc.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') display(false);
      },
      { signal },
    );
  }
  if (!nativePopover || !anchor.matches('button[interestfor],a[href][interestfor]'))
    localFallback();
  else if (!('interestForElement' in win.HTMLButtonElement.prototype)) {
    import('./interest-polyfill.js')
      .then(() => {
        if (!signal.aborted && focusedIn(anchor) === anchor && !tip.matches(':popover-open'))
          tip.showPopover();
      })
      .catch(() => {
        if (!signal.aborted) localFallback();
      });
  }
  tip.addEventListener(
    'toggle',
    () => {
      if (anchor.hasAttribute('popovertarget'))
        anchor.setAttribute('aria-expanded', String(tip.matches(':popover-open')));
      place();
    },
    { signal },
  );
  if (anchor.hasAttribute('popovertarget')) {
    doc.addEventListener(
      'pointerdown',
      (e) => {
        if (nativePopover && tip.matches(':popover-open') && !e.composedPath().includes(root))
          tip.hidePopover();
      },
      { signal },
    );
    doc.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && nativePopover && tip.matches(':popover-open')) tip.hidePopover();
      },
      { signal },
    );
  }
  doc.addEventListener('scroll', place, { signal, capture: true, passive: true });
  win.addEventListener('resize', place, { signal });
  return () => {
    life.abort();
    if (nativePopover && tip.matches(':popover-open')) tip.hidePopover();
    tip.removeAttribute('data-open');
  };
}
