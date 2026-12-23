import { createMenuKeys } from '../menu-keys.js';
import { setOverlayOrigin } from '../overlay-origin.js';

// All overlays live in the top layer where supported. Their fallback uses the
// same viewport coordinates and dismissal behavior without a positioning dependency.
function floating(panel, trigger) {
  const doc = trigger.ownerDocument;
  const win = doc.defaultView;
  const native = typeof panel.showPopover === 'function';
  const life = new AbortController();
  const { signal } = life;
  let origin;
  const isOpen = () => (native ? panel.matches(':popover-open') : panel.hasAttribute('data-open'));
  function place() {
    if (!isOpen()) return;
    const anchor = trigger.getBoundingClientRect();
    // Layout sizes, because the entrance scales the painted box.
    const width = panel.offsetWidth;
    const rtl = win.getComputedStyle(trigger).direction === 'rtl';
    const root = trigger.closest('[data-ui="popover"],[data-ui="context"]');
    const gap = Math.max(0, Number(root?.dataset.gap ?? 6));
    const pos = root?.dataset.position || 'bottom';
    const h = doc.documentElement.clientHeight,
      w = doc.documentElement.clientWidth;
    let height = panel.offsetHeight;
    let x, y;
    if (origin) {
      // A menu opened at the pointer keeps one corner under it.
      x = rtl || origin.x + width > w - 4 ? origin.x - width : origin.x;
      if (x < 4) x = origin.x;
      y = origin.y + height > h - 4 && origin.y - height >= 4 ? origin.y - height : origin.y;
    } else {
      const start = anchor.left;
      const end = anchor.right - width;
      if (rtl) x = end < 4 ? start : end;
      else x = start + width > w - 4 ? end : start;
      if (pos === 'top' || pos === 'bottom') {
        const above = Math.max(0, anchor.top - gap - 4);
        const below = Math.max(0, h - anchor.bottom - gap - 4);
        const naturalHeight = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
        const placeAbove =
          pos === 'top'
            ? above >= naturalHeight || above >= below
            : below < naturalHeight && above > below;
        const available = placeAbove ? above : below;
        if (available > 0 && naturalHeight > available)
          panel.style.setProperty('--ui-popover-available-height', available + 'px');
        else panel.style.removeProperty('--ui-popover-available-height');
        height = panel.offsetHeight;
        y = placeAbove ? anchor.top - height - gap : anchor.bottom + gap;
      } else {
        x = pos === 'left' ? anchor.left - width - gap : anchor.right + gap;
        if (x < gap) x = anchor.right + gap;
        else if (x + width > w - gap) x = anchor.left - width - gap;
        y = anchor.top + (anchor.height - height) / 2;
      }
    }
    x = Math.max(4, Math.min(x, w - width - 4));
    y = Math.max(4, Math.min(y, h - height - 4));
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    const facing = origin ? { left: origin.x, top: origin.y, width: 0, height: 0 } : anchor;
    setOverlayOrigin(panel, facing, x, y);
  }
  function hide() {
    if (!isOpen()) return;
    if (native) panel.hidePopover();
    else panel.removeAttribute('data-open');
    trigger.setAttribute('aria-expanded', 'false');
  }
  function show(point) {
    origin = point;
    if (!isOpen()) {
      if (native) panel.showPopover();
      else panel.setAttribute('data-open', '');
    }
    trigger.setAttribute('aria-expanded', 'true');
    place();
  }
  panel.addEventListener(
    'toggle',
    () => {
      trigger.setAttribute('aria-expanded', String(isOpen()));
      place();
    },
    { signal },
  );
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
      if (
        isOpen() &&
        !event.composedPath().includes(panel) &&
        !event.composedPath().includes(trigger)
      )
        hide();
    },
    { signal },
  );
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && isOpen()) {
        const restore = panel.contains(doc.activeElement);
        hide();
        if (restore) trigger.focus();
        event.preventDefault();
      }
    },
    { signal },
  );
  return {
    show,
    hide,
    place,
    isOpen,
    dispose() {
      hide();
      life.abort();
    },
  };
}

export function enhancePopover(root) {
  const trigger = root.querySelector('[popovertarget]');
  const panel = root.querySelector('[popover]');
  if (!trigger || !panel) return () => {};
  const popup = floating(panel, trigger);
  const life = new AbortController();
  const { signal } = life;
  let timer;
  let dismissed = false;
  let restoringFocus = false;
  const hover = () => root.hasAttribute('data-hover');
  function dismiss() {
    dismissed = true;
    restoringFocus = true;
    queueMicrotask(() => {
      restoringFocus = false;
    });
  }
  trigger.addEventListener(
    'click',
    (event) => {
      if (hover()) {
        // A pointer or focus can open the preview before the click default runs.
        event.preventDefault();
        dismissed = false;
        popup.show();
      } else if (!panel.showPopover) {
        if (popup.isOpen()) popup.hide();
        else popup.show();
      }
    },
    { signal },
  );
  const enter = () => {
    clearTimeout(timer);
    if (hover() && !dismissed) popup.show();
  };
  const leave = () => {
    clearTimeout(timer);
    if (!hover()) return;
    timer = setTimeout(() => {
      if (
        !trigger.matches(':hover') &&
        !panel.matches(':hover') &&
        !root.contains(root.ownerDocument.activeElement)
      ) {
        dismissed = false;
        popup.hide();
      }
    }, 180);
  };
  for (const part of [trigger, panel]) {
    part.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch') return;
        if (part === trigger && event.relatedTarget && !root.contains(event.relatedTarget))
          dismissed = false;
        enter();
      },
      { signal },
    );
    part.addEventListener('pointerleave', leave, { signal });
  }
  root.addEventListener(
    'focusin',
    (event) => {
      if (restoringFocus) return;
      if (event.relatedTarget && !root.contains(event.relatedTarget)) dismissed = false;
      enter();
    },
    { signal },
  );
  root.addEventListener('focusout', leave, { signal });
  root.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && popup.isOpen()) dismiss();
    },
    { signal, capture: true },
  );
  panel.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('[data-popover-close]')) {
        dismiss();
        popup.hide();
        trigger.focus({ preventScroll: true });
      }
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
  if (!trigger || !panel) return () => {};
  const life = new AbortController();
  const { signal } = life;
  const popup = floating(panel, trigger);
  const items = () => Array.from(panel.querySelectorAll('[role^="menuitem"]:not(:disabled)'));
  const moveFocus = createMenuKeys(items);
  function open(point, last) {
    popup.show(point);
    items()
      .at(last ? -1 : 0)
      ?.focus();
  }
  root.addEventListener(
    'contextmenu',
    (event) => {
      if (panel.contains(event.target)) return;
      event.preventDefault();
      open(event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined);
    },
    { signal },
  );
  trigger.addEventListener(
    'click',
    () => {
      if (popup.isOpen()) popup.hide();
      else open();
    },
    { signal },
  );
  trigger.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'ContextMenu' ||
        (event.shiftKey && event.key === 'F10') ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault();
        open(undefined, event.key === 'ArrowUp');
      }
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') {
        popup.hide();
        trigger.focus();
        return;
      }
      moveFocus(event);
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      const item = event.target.closest('[role^="menuitem"]');
      if (!item || item.matches(':disabled')) return;
      const kind = item.getAttribute('role');
      if (kind === 'menuitemcheckbox')
        item.setAttribute('aria-checked', String(item.getAttribute('aria-checked') !== 'true'));
      if (kind === 'menuitemradio') {
        for (const other of panel.querySelectorAll('[role="menuitemradio"]'))
          other.setAttribute('aria-checked', String(other === item));
      }
      popup.hide();
      trigger.focus({ preventScroll: true });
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
        if (!signal.aborted && doc.activeElement === anchor && !tip.matches(':popover-open'))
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
