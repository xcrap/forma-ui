import { focusLeft } from './shared.js';

let sequence = 0;
export const partId = (part) => 'forma-' + part + '-' + ++sequence;

// Short viewports (including embedded previews) can expand the surface in flow.
// Elsewhere, a native top-layer popover avoids clipping by scrolling ancestors.
// `reference` is the element the panel lines up with, when that is not the trigger itself.
export function bindFlyout(root, anchor, panel, onClose, { reference = anchor } = {}) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let listeners;
  let inline = false;
  panel.hidden = true;
  function position() {
    if (inline || panel.hidden) return;
    const rect = reference.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const gap = 6;
    const start =
      win.getComputedStyle(root).direction === 'rtl' ? rect.right - box.width : rect.left;
    const left = Math.max(gap, Math.min(start, doc.documentElement.clientWidth - box.width - gap));
    const top =
      rect.bottom + box.height + gap <= win.innerHeight
        ? rect.bottom + gap
        : rect.top - box.height - gap;
    panel.style.left = left + 'px';
    panel.style.top = Math.max(gap, top) + 'px';
  }
  function close(reason = 'dismiss') {
    if (!listeners) return;
    listeners.abort();
    listeners = undefined;
    // The popover attribute and the placement stay until the next opening, so the panel keeps its
    // place and its look while the stylesheet fades it out.
    if (panel.hasAttribute('popover')) panel.hidePopover();
    else delete panel.dataset.placement;
    panel.hidden = true;
    anchor.setAttribute('aria-expanded', 'false');
    onClose?.(reason);
  }
  function open() {
    if (listeners) {
      position();
      return;
    }
    listeners = new AbortController();
    const { signal } = listeners;
    inline = false;
    panel.hidden = false;
    panel.dataset.placement = 'floating';
    if ('showPopover' in panel) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
    }
    inline = panel.offsetHeight + reference.offsetHeight + 32 > win.innerHeight;
    if (inline) {
      if (panel.hasAttribute('popover')) {
        panel.hidePopover();
        panel.removeAttribute('popover');
      }
      panel.dataset.placement = 'inline';
    }
    position();
    anchor.setAttribute('aria-expanded', 'true');
    doc.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.composedPath().includes(root)) close('outside');
      },
      { capture: true, signal },
    );
    root.addEventListener(
      'focusout',
      (e) => {
        if (focusLeft(root, e)) close('blur');
      },
      { signal },
    );
    root.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        close('escape');
      },
      { signal },
    );
    doc.addEventListener('scroll', position, { capture: true, passive: true, signal });
    win.addEventListener('resize', position, { signal });
  }
  return {
    open,
    close,
    get isOpen() {
      return Boolean(listeners);
    },
  };
}
