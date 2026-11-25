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
    const rect = panel.getBoundingClientRect();
    const root = trigger.closest('[data-ui="popover"],[data-ui="context"]');
    const gap = Math.max(0, Number(root?.dataset.gap ?? 6));
    const pos = root?.dataset.position || 'bottom';
    const h = doc.documentElement.clientHeight,
      w = doc.documentElement.clientWidth;
    let x = origin?.x ?? anchor.left,
      y = origin?.y ?? anchor.bottom + gap;
    let height = rect.height;
    if (!origin) {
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
        height = panel.getBoundingClientRect().height;
        y = placeAbove ? anchor.top - height - gap : anchor.bottom + gap;
      } else {
        x = pos === 'left' ? anchor.left - rect.width - gap : anchor.right + gap;
        if (x < gap) x = anchor.right + gap;
        else if (x + rect.width > w - gap) x = anchor.left - rect.width - gap;
        y = anchor.top + (anchor.height - rect.height) / 2;
      }
    }
    panel.style.left = Math.max(4, Math.min(x, w - rect.width - 4)) + 'px';
    panel.style.top = Math.max(4, Math.min(y, h - height - 4)) + 'px';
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
  function open(point) {
    popup.show(point);
    items()[0]?.focus();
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
        event.key === 'ArrowDown'
      ) {
        event.preventDefault();
        open();
      }
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      const options = items();
      const index = options.indexOf(root.ownerDocument.activeElement);
      if (event.key === 'Tab') {
        popup.hide();
        trigger.focus();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !options.length) return;
      event.preventDefault();
      let target = event.key === 'ArrowDown' ? index + 1 : index - 1;
      if (event.key === 'Home') target = 0;
      if (event.key === 'End') target = options.length - 1;
      options[(target + options.length) % options.length].focus();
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
    const hint = tip.getBoundingClientRect();
    const margin = 4;
    const pos = root.dataset.position || 'top';
    const w = doc.documentElement.clientWidth,
      h = doc.documentElement.clientHeight;
    let left = rect.left + (rect.width - hint.width) / 2;
    let top = pos === 'bottom' ? rect.bottom : rect.top - hint.height;
    if (pos === 'left' || pos === 'right') {
      left = pos === 'left' ? rect.left - hint.width : rect.right;
      top = rect.top + (rect.height - hint.height) / 2;
      if (left < margin) left = rect.right;
      else if (left + hint.width > w - margin) left = rect.left - hint.width;
    } else if (top < margin) top = rect.bottom;
    else if (top + hint.height > h - margin) top = rect.top - hint.height;
    tip.style.left = Math.max(margin, Math.min(left, w - hint.width - margin)) + 'px';
    tip.style.top = Math.max(margin, Math.min(top, h - hint.height - margin)) + 'px';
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
