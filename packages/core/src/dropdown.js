export function enhanceDropdown(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const supportsPopover = 'popover' in win.HTMLElement.prototype;
  const supportsAnchor =
    win.CSS.supports('position-area: block-end span-inline-end') &&
    win.CSS.supports('position-try-fallbacks: flip-block');
  const trigger = () => root.querySelector(':scope > button[popovertarget]');
  const panel = () => root.querySelector(':scope > [data-part="panel"][popover]');
  let openListeners;

  function place() {
    const surface = panel();
    const invoker = trigger();
    if (!surface || !invoker) return;
    const { top, bottom, left, right } = invoker.getBoundingClientRect();
    const { width, height } = surface.getBoundingClientRect();
    const viewport = doc.documentElement;
    const gap = 6;
    const below = bottom + gap;
    const above = top - height - gap;
    const start = win.getComputedStyle(invoker).direction === 'rtl' ? right - width : left;
    surface.style.setProperty(
      '--ui-dropdown-x',
      Math.max(gap, Math.min(start, viewport.clientWidth - width - gap)) + 'px',
    );
    const preferredY = below + height > viewport.clientHeight && above >= gap ? above : below;
    surface.style.setProperty(
      '--ui-dropdown-y',
      Math.max(gap, Math.min(preferredY, viewport.clientHeight - height - gap)) + 'px',
    );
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

  function handleToggle(event) {
    if (event.target === panel()) setOpenState(event.newState === 'open');
  }

  const surface = panel();
  setOpenState(Boolean(supportsPopover && surface?.matches(':popover-open')));
  root.addEventListener('click', handleClick);
  root.addEventListener('toggle', handleToggle, true);
  return () => {
    openListeners?.abort();
    root.removeEventListener('click', handleClick);
    root.removeEventListener('toggle', handleToggle, true);
    if (!supportsPopover) surface?.removeAttribute('data-open');
  };
}
