import { checkRow, createMenuKeys, followPointer, pressLink } from './menu-keys.js';
import { placeBeside, setOverlayOrigin } from './overlay-origin.js';
import { createSubmenus, menuOf } from './submenu.js';
import {
  answersEscape,
  askOpen,
  createFocusReturn,
  focusedIn,
  followInput,
  trackOpen,
} from './overlay-state.js';

let count = 0;

/**
 * A button and its panel. A panel of links and buttons keeps them as ordinary tab stops; with
 * role="menu" it becomes one, and choosing a row dispatches `ui:dropdown-select`.
 */
export function enhanceDropdown(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const supportsPopover = 'popover' in win.HTMLElement.prototype;
  const supportsAnchor =
    supportsPopover &&
    win.CSS.supports('position-area: block-end span-inline-end') &&
    win.CSS.supports('position-try-fallbacks: flip-block') &&
    win.CSS.supports('min-block-size: calc-size(fit-content, size)');
  const trigger = () => root.querySelector(':scope > button[popovertarget]');
  const panel = () => root.querySelector(':scope > [data-part="panel"][popover]');
  const anchor = () => trigger() ?? root;
  const isMenu = () => panel()?.getAttribute('role') === 'menu';
  const isOpen = () => Boolean(panel()?.matches(supportsPopover ? ':popover-open' : '[data-open]'));
  // A dialog written inside the panel keeps its own clicks, keys and focus.
  const inDialog = (node) => Boolean(panel()?.contains(node.closest?.('dialog') ?? null));
  const actions = () =>
    Array.from(panel()?.querySelectorAll('button:not(:disabled), a[href]') ?? []).filter(
      (action) =>
        action.closest('[data-ui="dropdown"]') === root &&
        (!isMenu() || menuOf(action) === panel()) &&
        action.getClientRects().length &&
        !inDialog(action),
    );
  const moveFocus = createMenuKeys(actions);
  const surface = panel();
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(surface ?? root, signal);
  const submenus = surface && createSubmenus(surface, signal);
  const report = trackOpen(root, { isOpen, show, hide, signal });
  let openListeners;
  // The row that takes focus on opening: 0 for the first, -1 for the last.
  let entry;

  function place() {
    const surface = panel();
    if (!surface) return;
    const box = anchor().getBoundingClientRect();
    const isRtl = win.getComputedStyle(anchor()).direction === 'rtl';
    const rtl = isRtl !== (root.dataset.align === 'end');
    const { x, y } = placeBeside(surface, box, { gap: 6, cap: '--fui-dropdown-room', rtl });
    surface.style.setProperty('--fui-dropdown-x', x + 'px');
    surface.style.setProperty('--fui-dropdown-y', y + 'px');
    setOverlayOrigin(surface, box, x, y);
  }

  function enter() {
    if (entry !== undefined) actions().at(entry)?.focus();
    else if (isMenu() && !panel().contains(focusedIn(root))) panel().focus({ preventScroll: true });
    entry = undefined;
  }

  /** Catch up with the panel, whoever opened or closed it. */
  function sync() {
    const open = isOpen();
    trigger()?.setAttribute('aria-expanded', String(open));
    if (open === Boolean(openListeners)) return;
    openListeners?.abort();
    openListeners = undefined;
    if (open) {
      openListeners = new AbortController();
      watch(openListeners.signal);
      focus.remember();
      enter();
    } else {
      submenus?.close();
      focus.forget();
    }
    report();
  }

  function watch(signal) {
    if (supportsAnchor) {
      const box = panel().getBoundingClientRect();
      setOverlayOrigin(panel(), anchor().getBoundingClientRect(), box.left, box.top);
    } else {
      place();
      win.addEventListener('resize', place, { signal });
      doc.addEventListener('scroll', place, { capture: true, passive: true, signal });
    }
    // The browser watches for clicks outside an auto popover. The rest is up to this script.
    if (!supportsPopover || panel().getAttribute('popover') === 'manual')
      doc.addEventListener(
        'pointerdown',
        (event) => {
          if (!event.composedPath().includes(root)) close();
        },
        { signal },
      );
    doc.addEventListener(
      'keydown',
      (event) => {
        if (!isOpen() || !answersEscape(event, root, panel())) return;
        event.preventDefault();
        close();
      },
      { signal },
    );
  }

  function show() {
    const surface = panel();
    if (!surface || !root.isConnected) return;
    focus.remember();
    if (supportsPopover) surface.showPopover();
    else surface.setAttribute('data-open', '');
    sync();
  }

  function hide() {
    const surface = panel();
    if (!surface) return;
    const focused = surface.contains(focusedIn(root));
    if (supportsPopover) surface.hidePopover();
    else surface.removeAttribute('data-open');
    // After hiding, because focus that leaves an open panel is a request to close it.
    if (focused) focus.restore(trigger());
    else focus.restoreLost(trigger());
    sync();
  }

  function close() {
    // An item that opens a dialog has closed the panel already.
    if (!isOpen()) sync();
    else if (askOpen(root, false)) hide();
  }

  function handleClick(event) {
    const invoker = trigger();
    const surface = panel();
    if (!surface || event.defaultPrevented || inDialog(event.target)) return;
    if (invoker?.contains(event.target)) {
      // A click from the keyboard has no count, and enters a menu at its first row. The next key
      // can come before the browser reports the open panel, so focus moves in without waiting.
      const pressed = !event.detail;
      if (!pressed) entry = undefined;
      else if (isMenu()) entry ??= 0;
      const open = !isOpen();
      // Also without rows, because a menu can load them when it opens.
      const allowed = askOpen(root, open);
      if (!allowed || pressed) event.preventDefault();
      if (allowed && (pressed || !supportsPopover)) (open ? show : hide)();
      return;
    }
    const action = event.target.closest?.('button:not(:disabled), a[href]');
    if (!action || !surface.contains(action) || action.closest('[data-ui="dropdown"]') !== root)
      return;
    if (!isMenu()) return close();
    if (submenus.click(event)) return;
    checkRow(action, menuOf(action));
    // A setting can stay in view, to change the next one too.
    if (!action.hasAttribute('data-keep-open')) close();
    root.dispatchEvent(
      new CustomEvent('ui:dropdown-select', {
        bubbles: true,
        detail: { value: action.dataset.value },
      }),
    );
  }

  function handleKey(event) {
    const invoker = trigger();
    if (invoker?.contains(event.target)) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      entry = event.key === 'ArrowDown' ? 0 : -1;
      if (isOpen()) return enter();
      invoker.click();
    } else if (panel()?.contains(event.target) && !inDialog(event.target)) {
      if (isMenu() && submenus.key(event)) return;
      // Focus goes back to the trigger, and the browser tabs on from there.
      if (isMenu() && event.key === 'Tab') close();
      else if (!moveFocus(event) && isMenu()) pressLink(event);
    }
  }

  function handleFocusOut({ relatedTarget }) {
    if (!relatedTarget || root.contains(relatedTarget)) return;
    // Focus follows a press outside, which has been dealt with, or will be by the browser.
    if (!relatedTarget.matches(':active')) close();
  }

  // showPopover() has no invoker to anchor to, so the panel is told what it belongs to.
  // A split button asks for an area of its own, which would move what place() has worked out.
  if (!supportsAnchor) surface?.style.setProperty('position-area', 'none');
  if (supportsAnchor && surface) {
    const name = '--fui-dropdown-' + ++count;
    anchor().style.setProperty('anchor-name', name);
    surface.style.setProperty('position-anchor', name);
    surface.addEventListener(
      'beforetoggle',
      () => surface.style.setProperty('--fui-dropdown-trigger', anchor().offsetHeight + 'px'),
      { signal },
    );
  }
  if (surface) {
    surface.addEventListener('beforetoggle', () => followInput(surface), { signal });
    // Safari does not focus a pressed button but what is around it. That has to be the panel,
    // because focus that goes further out closes it before the click arrives.
    if (!surface.hasAttribute('tabindex')) surface.tabIndex = -1;
    followPointer(surface, actions, signal, submenus.heading);
  }
  sync();
  root.addEventListener('click', handleClick, { signal });
  root.addEventListener('keydown', handleKey, { signal });
  root.addEventListener('focusout', handleFocusOut, { signal });
  root.addEventListener(
    'toggle',
    (event) => {
      if (event.target === panel()) sync();
    },
    { capture: true, signal },
  );
  return () => {
    openListeners?.abort();
    life.abort();
    if (!root.isConnected) focus.restoreLost();
    if (!supportsPopover) surface?.removeAttribute('data-open');
  };
}
