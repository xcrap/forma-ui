import { createMenuKeys } from './menu-keys.js';
import { setOverlayOrigin } from './overlay-origin.js';

export function enhanceDropdown(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const supportsPopover = 'popover' in win.HTMLElement.prototype;
  const supportsAnchor =
    win.CSS.supports('position-area: block-end span-inline-end') &&
    win.CSS.supports('position-try-fallbacks: flip-block');
  const trigger = () => root.querySelector(':scope > button[popovertarget]');
  const panel = () => root.querySelector(':scope > [data-part="panel"][popover]');
  const isOpen = () => Boolean(panel()?.matches(supportsPopover ? ':popover-open' : '[data-open]'));
  const actions = () =>
    Array.from(panel()?.querySelectorAll('button:not(:disabled), a[href]') ?? []).filter(
      (action) => action.closest('[data-ui="dropdown"]') === root && action.getClientRects().length,
    );
  const moveFocus = createMenuKeys(actions);
  let openListeners;

  function place() {
    const surface = panel();
    const invoker = trigger();
    if (!surface || !invoker) return;
    const anchor = invoker.getBoundingClientRect();
    const { top, bottom, left, right } = anchor;
    // Layout sizes, because the entrance scales the painted box.
    const { offsetWidth: width, offsetHeight: height } = surface;
    const viewport = doc.documentElement;
    const gap = 6;
    const below = bottom + gap;
    const above = top - height - gap;
    const start = win.getComputedStyle(invoker).direction === 'rtl' ? right - width : left;
    const x = Math.max(gap, Math.min(start, viewport.clientWidth - width - gap));
    const preferredY = below + height > viewport.clientHeight && above >= gap ? above : below;
    const y = Math.max(gap, Math.min(preferredY, viewport.clientHeight - height - gap));
    surface.style.setProperty('--ui-dropdown-x', x + 'px');
    surface.style.setProperty('--ui-dropdown-y', y + 'px');
    setOverlayOrigin(surface, anchor, x, y);
  }

  function setOpenState(open) {
    openListeners?.abort();
    trigger()?.setAttribute('aria-expanded', String(open));
    if (!open) return;
    openListeners = new AbortController();
    const { signal } = openListeners;
    if (!supportsAnchor || !supportsPopover) {
      place();
      win.addEventListener('resize', place, { signal });
      doc.addEventListener('scroll', place, { capture: true, passive: true, signal });
    } else {
      const surface = panel();
      const box = surface.getBoundingClientRect();
      setOverlayOrigin(surface, trigger().getBoundingClientRect(), box.left, box.top);
    }
    if (!supportsPopover) {
      doc.addEventListener(
        'pointerdown',
        (event) => {
          if (!event.composedPath().includes(root)) close(false);
        },
        { signal },
      );
      doc.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault();
            close(true);
          }
        },
        { signal },
      );
    }
  }

  function close(restoreFocus) {
    const surface = panel();
    if (!surface) return;
    if (restoreFocus && surface.contains(doc.activeElement)) trigger()?.focus();
    if (supportsPopover) surface.hidePopover();
    else {
      surface.removeAttribute('data-open');
      setOpenState(false);
    }
  }

  function handleClick(event) {
    const invoker = trigger();
    const surface = panel();
    if (!surface || !invoker || event.defaultPrevented) return;
    if (!supportsPopover && invoker.contains(event.target)) {
      const open = surface.toggleAttribute('data-open');
      setOpenState(open);
      return;
    }
    const action = event.target.closest?.('button:not(:disabled), a[href]');
    if (action && surface.contains(action) && action.closest('[data-ui="dropdown"]') === root)
      close(true);
  }

  function handleKey(event) {
    const invoker = trigger();
    if (invoker?.contains(event.target)) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      // Activating the trigger keeps it as the native invoker and position anchor.
      if (!isOpen()) invoker.click();
      if (isOpen())
        actions()
          .at(event.key === 'ArrowDown' ? 0 : -1)
          ?.focus();
    } else if (panel()?.contains(event.target)) moveFocus(event);
  }

  function handleFocusOut(event) {
    if (event.relatedTarget && !root.contains(event.relatedTarget) && isOpen()) close(false);
  }

  function handleToggle(event) {
    if (event.target === panel()) setOpenState(event.newState === 'open');
  }

  const surface = panel();
  setOpenState(Boolean(supportsPopover && surface?.matches(':popover-open')));
  root.addEventListener('click', handleClick);
  root.addEventListener('keydown', handleKey);
  root.addEventListener('focusout', handleFocusOut);
  root.addEventListener('toggle', handleToggle, true);
  return () => {
    openListeners?.abort();
    root.removeEventListener('click', handleClick);
    root.removeEventListener('keydown', handleKey);
    root.removeEventListener('focusout', handleFocusOut);
    root.removeEventListener('toggle', handleToggle, true);
    if (!supportsPopover) surface?.removeAttribute('data-open');
  };
}
