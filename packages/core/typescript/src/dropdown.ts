import { followInput } from './by-key.js';
import type { OpenReason } from './events.js';
import { composing } from './composing.js';
import { focusInside } from './focus.js';
import { checkRow, createMenuKeys, followPointer, pressLink } from './menu-keys.js';
import { followNeighbors } from './menu-trip.js';
import { followPlace, onSeen, placeBeside, seenIn, setOverlayOrigin } from './overlay-origin.js';
import { createSubmenus, menuOf } from './submenu.js';
import {
  answersEscape,
  askOpen,
  because,
  createFocusReturn,
  focusedIn,
  followKeys,
  noteOutside,
  trackOpen,
} from './overlay-state.js';

export const dropdownPanel = ':scope > [data-part="panel"]:is([popover], [data-unfolded])';

/**
 * A button and its panel. A panel of links and buttons keeps them as ordinary tab stops; with
 * role="menu" it becomes one, and choosing a row dispatches `fui:dropdown-select`.
 *
 * Among the links of a folded navbar the panel unfolds under its button, as a part of the page. A
 * popover cannot do that, so until it folds again it is none, and has `data-unfolded` instead.
 */
export function enhanceDropdown(root: HTMLElement) {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  // An anchor of the browser's own, which showPopover() has to be told about.
  const anchored =
    win.CSS.supports('position-area: block-end span-inline-end') &&
    win.CSS.supports('position-try-fallbacks: flip-block') &&
    'source' in win.ToggleEvent.prototype;
  const measured = anchored && !win.CSS.supports('min-block-size: calc-size(fit-content, size)');
  const trigger = () => root.querySelector<HTMLButtonElement>(':scope > button[popovertarget]');
  // The focus and submenu listeners belong to this panel until the next one mounts.
  const surface = root.querySelector<HTMLElement>(dropdownPanel)!;
  const panel = () => (surface?.parentElement === root ? surface : null);
  const anchor = () => trigger() ?? root;
  const isMenu = () => panel()?.getAttribute('role') === 'menu';
  const isUnfolded = () => Boolean(panel()?.hasAttribute('data-unfolded'));
  const isOpen = () => Boolean(panel()?.matches(':popover-open, [data-unfolded]'));
  // The styles of the navbar know when it is folded.
  const unfolds = () => win.getComputedStyle(root).getPropertyValue('--_unfolds').trim() === '1';
  // A dialog written inside the panel keeps its own clicks, keys and focus.
  const inDialog = (node: Element | null) =>
    Boolean(panel()?.contains(node!.closest?.('dialog') ?? null));
  const actions = () =>
    Array.from(
      panel()?.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>(
        'button:not(:disabled), a[href]',
      ) ?? [],
    ).filter(
      (action) =>
        action.closest<HTMLElement>('[data-fui="dropdown"]') === root &&
        (!isMenu() || menuOf(action) === panel()) &&
        action.getClientRects().length &&
        !inDialog(action),
    );
  const moveFocus = createMenuKeys(actions);
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(surface ?? root, signal);
  const submenus = surface && createSubmenus(surface, signal);
  const floats = () => isOpen() && !isUnfolded();
  const report = trackOpen(root, { isOpen, floats, show, hide, signal });
  let openListeners: AbortController | undefined;
  // The row that takes focus on opening: 0 for the first, -1 for the last.
  let entry: number | undefined;
  // The kind of popover that an unfolded panel is again when it folds.
  let kind = 'auto';

  function place() {
    const surface = panel();
    if (!surface) return;
    const box = anchor().getBoundingClientRect();
    const isRtl = win.getComputedStyle(anchor()).direction === 'rtl';
    const rtl = isRtl !== (root.dataset.align === 'end');
    // The styles place it, unless they cannot.
    const isPlaced = !anchored || seenIn(win).covered;
    surface.toggleAttribute('data-placed', isPlaced);
    if (!isPlaced) return;
    const { x, y } = placeBeside(surface, box, { gap: 6, cap: '--_dropdown-room', rtl });
    surface.style.setProperty('--_dropdown-x', x + 'px');
    surface.style.setProperty('--_dropdown-y', y + 'px');
    setOverlayOrigin(surface, box, x, y);
  }

  /** The height of the content, for browsers whose styles cannot ask for it. */
  function measure() {
    const { style } = surface;
    style.setProperty('--_content', '0px');
    const height = surface.scrollHeight + surface.offsetHeight - surface.clientHeight;
    style.setProperty('--_content', `min(${height}px, var(--_half))`);
  }

  function enter() {
    const row = entry !== undefined && actions().at(entry);
    entry = undefined;
    // The text that it changes keeps the focus, and with it the keyboard of a phone.
    if (root.hasAttribute('data-aside')) return;
    if (row) focusInside(row);
    else if (isMenu() && !isUnfolded() && !panel()!.contains(focusedIn(root)))
      panel()!.focus({ preventScroll: true });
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

  function watch(signal: AbortSignal) {
    // A bar that folds, unfolds or hides its links has no place for the panel as it is now.
    const unfolded = isUnfolded();
    const fits = new win.ResizeObserver(() => {
      if (unfolds() === unfolded && (!unfolded || root.getClientRects().length)) return;
      because(root, false, 'away');
      hide();
    });
    fits.observe(root);
    signal.addEventListener('abort', () => fits.disconnect());
    if (unfolded) {
      // It is a part of the page, so it stays until someone in it asks for less.
    } else {
      if (measured) {
        measure();
        // Rows can arrive late, and a search hides some.
        const rows = new win.MutationObserver(measure);
        const attributeFilter = ['hidden'];
        rows.observe(surface, { childList: true, subtree: true, attributeFilter });
        signal.addEventListener('abort', () => rows.disconnect());
      }
      const box = surface.getBoundingClientRect();
      setOverlayOrigin(surface, anchor().getBoundingClientRect(), box.left, box.top);
      place();
      const follow = followPlace(root, place);
      follow(surface, anchor());
      signal.addEventListener('abort', () => follow());
      onSeen(win, place, signal);
      win.addEventListener('resize', place, { signal });
      doc.addEventListener('scroll', place, { capture: true, passive: true, signal });
    }
    // The browser watches for clicks outside an auto popover. The rest is up to this script.
    if (panel()!.getAttribute('popover') === 'manual')
      doc.addEventListener(
        'pointerdown',
        (event) => {
          if (!event.composedPath().includes(root)) close('outside');
        },
        { signal },
      );
    const isMine = unfolded && followKeys(root, signal);
    doc.addEventListener(
      'keydown',
      (event) => {
        if (!isOpen()) return;
        const mine = unfolded
          ? event.key === 'Escape' &&
            !event.defaultPrevented &&
            !composing(event) &&
            // One that is open in this panel has the first one.
            !surface.querySelector('[data-unfolded], :popover-open') &&
            (isMine as ReturnType<typeof followKeys>)(event)
          : answersEscape(event, root, panel()!);
        if (!mine) return;
        event.preventDefault();
        close('escape');
      },
      { signal },
    );
  }

  function show() {
    const surface = panel();
    if (!surface || !root.isConnected) return;
    focus.remember();
    if (isUnfolded()) return;
    if (unfolds()) {
      followInput(surface);
      kind = surface.getAttribute('popover')!;
      surface.removeAttribute('popover');
      surface.setAttribute('data-unfolded', '');
    } else surface.showPopover({ source: anchor() });
    sync();
  }

  function fold() {
    // At once, or it would float while it fades.
    surface.setAttribute('data-instant', '');
    surface.removeAttribute('data-unfolded');
    surface.setAttribute('popover', kind);
  }

  function hide() {
    const surface = panel();
    if (!surface) return;
    const focused = surface.contains(focusedIn(root));
    if (isUnfolded()) fold();
    else surface.hidePopover();
    // After hiding, because focus that leaves an open panel is a request to close it.
    if (focused) focus.restore(trigger());
    else if (!root.hasAttribute('data-aside')) focus.restoreLost(trigger());
    sync();
  }

  function close(reason?: OpenReason) {
    // An item that opens a dialog has closed the panel already.
    if (!isOpen()) sync();
    else if (askOpen(root, false, reason)) hide();
  }

  function handleClick(event: MouseEvent) {
    const invoker = trigger();
    const surface = panel();
    if (!surface || event.defaultPrevented || inDialog(event.target as Element)) return;
    if (invoker?.contains(event.target as Node)) {
      // A click from the keyboard has no count, and enters a menu at its first row. The next key
      // can come before the browser reports the open panel, so focus moves in without waiting.
      const pressed = !event.detail;
      if (!pressed) entry = undefined;
      else if (isMenu()) entry ??= 0;
      const open = !isOpen();
      // Also without rows, because a menu can load them when it opens.
      const allowed = askOpen(root, open, 'trigger');
      const byHand = pressed || unfolds();
      if (!allowed || byHand) event.preventDefault();
      if (allowed && byHand) (open ? show : hide)();
      return;
    }
    const action = (event.target as HTMLElement).closest?.<HTMLAnchorElement | HTMLButtonElement>(
      'button:not(:disabled), a[href]',
    );
    if (
      !action ||
      !surface.contains(action) ||
      action.closest<HTMLElement>('[data-fui="dropdown"]') !== root
    )
      return;
    if (!isMenu()) return close('pick');
    if (submenus.click(event)) return;
    checkRow(action, menuOf(action)!);
    // A setting can stay in view, to change the next one too.
    if (!action.hasAttribute('data-keep-open')) close('pick');
    root.dispatchEvent(
      new CustomEvent('fui:dropdown-select', {
        bubbles: true,
        detail: { value: action.dataset.value },
      }),
    );
  }

  function handleKey(event: KeyboardEvent) {
    const invoker = trigger();
    if (invoker?.contains(event.target as Node)) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      entry = event.key === 'ArrowDown' ? 0 : -1;
      if (isOpen()) return enter();
      invoker.click();
    } else if (panel()?.contains(event.target as Node) && !inDialog(event.target as Element)) {
      if (isMenu() && submenus.key(event)) return;
      // Focus goes back to the trigger, and the browser tabs on from there.
      if (isMenu() && event.key === 'Tab' && !isUnfolded()) close('blur');
      else if (!moveFocus(event) && isMenu()) pressLink(event);
    }
  }

  function handleFocusOut({ relatedTarget }: FocusEvent) {
    if (!relatedTarget || root.contains(relatedTarget as Node) || isUnfolded()) return;
    // Focus follows a press outside, which has been dealt with, or will be by the browser.
    if (!(relatedTarget as Element).matches(':active')) close('blur');
  }

  if (surface) {
    surface.toggleAttribute('data-placed', !anchored);
    const passOn = followNeighbors(root, surface, sync, signal);
    surface.addEventListener(
      'beforetoggle',
      (event) => {
        followInput(surface);
        noteOutside(root, event);
        surface.style.setProperty('--_dropdown-trigger', anchor().offsetHeight + 'px');
        // Before the first frame, but not before there is something to measure.
        if (measured && event.newState === 'open') win.requestAnimationFrame(measure);
        passOn(event);
      },
      { signal },
    );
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
    if (isUnfolded()) fold();
    if (!root.isConnected) focus.restoreLost();
    else if (surface && !panel()) {
      // Another panel has taken its place, and that one is closed.
      focus.restoreLost(trigger());
      report();
    } else if (isOpen() && !root.checkVisibility()) {
      // Its page was hidden, as React does with <Activity>, and will not come back with it open.
      surface.hidePopover();
      trigger()?.setAttribute('aria-expanded', 'false');
      focus.forget();
    }
  };
}
