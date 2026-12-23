const LIMIT = 3;
const toneIcons = {
  success: 'circle-check',
  warning: 'triangle-alert',
  danger: 'circle-alert',
  info: 'info',
};
const stacks = new WeakMap();

/** The queue of messages that belongs to one region. */
function createStack(region) {
  const doc = region.ownerDocument;
  const win = doc.defaultView;
  const canPopover = 'popover' in win.HTMLElement.prototype;
  let entries = [];
  let host = region;
  let listeners;
  let hovered = false;
  let focused = false;
  let paused = false;
  let returnFocus;

  function modalAbove() {
    const modals = Array.from(doc.querySelectorAll('dialog[open]')).filter((dialog) => {
      try {
        return dialog.matches(':modal') && !dialog.contains(region);
      } catch {
        return false;
      }
    });
    return modals.find((dialog) => dialog.contains(doc.activeElement)) ?? modals.at(-1);
  }

  function watch(target, signal) {
    target.addEventListener('pointerenter', () => sync({ hover: true }), { signal });
    target.addEventListener('pointerleave', () => sync({ hover: false }), { signal });
    target.addEventListener(
      'focusin',
      (event) => {
        if (event.relatedTarget && !target.contains(event.relatedTarget))
          returnFocus = event.relatedTarget;
        sync({ focus: true });
      },
      { signal },
    );
    target.addEventListener('focusout', () => sync({ focus: false }), { signal });
  }

  /**
   * A modal dialog makes everything outside it inert, including the top layer. Messages move
   * into the dialog while it is open so they can still be read, hovered and dismissed.
   */
  function rehost() {
    const modal = modalAbove();
    if (modal ? host.parentElement === modal : host === region) return;
    const previous = host;
    if (modal) {
      host = doc.createElement('div');
      host.dataset.ui = 'toast-region';
      // A live region added together with its text is often missed, so prefer a direct notice.
      if (!('ariaNotify' in host)) host.setAttribute('role', 'status');
      modal.append(host);
      watch(host, listeners.signal);
    } else host = region;
    for (const { element } of entries) {
      if (host.moveBefore && element.isConnected) host.moveBefore(element, null);
      else host.append(element);
    }
    if (previous !== region) previous.remove();
  }

  /** Reopening the popover puts the region above anything opened since. */
  function raise() {
    if (!canPopover || !host.isConnected || host.contains(doc.activeElement)) return;
    host.popover = 'manual';
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  }

  function listen() {
    if (listeners) return;
    listeners = new AbortController();
    const { signal } = listeners;
    watch(region, signal);
    doc.addEventListener('visibilitychange', () => sync(), { signal });
    for (const type of ['toggle', 'close']) {
      doc.addEventListener(
        type,
        (event) => {
          if (!event.target.matches?.('dialog')) return;
          rehost();
          raise();
        },
        { signal, capture: true },
      );
    }
  }

  function rest() {
    listeners?.abort();
    listeners = undefined;
    hovered = focused = paused = false;
    returnFocus = undefined;
    if (host !== region) host.remove();
    host = region;
    if (canPopover && region.isConnected && region.matches(':popover-open')) region.hidePopover();
  }

  function sync({ hover = hovered, focus = focused } = {}) {
    hovered = hover;
    focused = focus;
    const next = hovered || focused || doc.hidden;
    if (next === paused) return;
    paused = next;
    for (const entry of entries) {
      if (paused) stop(entry);
      else start(entry);
    }
  }

  function start(entry) {
    if (paused || entry.closing || !(entry.remaining > 0)) return;
    entry.started = win.performance.now();
    entry.timer = win.setTimeout(() => close(entry), entry.remaining);
  }

  function stop(entry) {
    if (entry.timer === undefined) return;
    win.clearTimeout(entry.timer);
    entry.timer = undefined;
    // Leave a moment to react after the pointer moves away.
    entry.remaining = Math.max(1000, entry.remaining - (win.performance.now() - entry.started));
  }

  /** Let the messages that stay glide to their new places. */
  function reflow(change) {
    const before = new Map(
      entries.map(({ element }) => [element, element.getBoundingClientRect().top]),
    );
    change();
    if (!host.isConnected || !entries.length) return;
    // Follow the toast's own transition, which reduced motion sets to zero.
    const style = win.getComputedStyle(entries[0].element);
    const duration = parseFloat(style.transitionDuration.split(',').at(-1)) * 1000;
    if (!duration) return;
    const easing = style.getPropertyValue('--ui-ease').trim() || 'ease-out';
    for (const { element } of entries) {
      const offset = before.get(element) - element.getBoundingClientRect().top;
      if (offset)
        element.animate([{ transform: 'translateY(' + offset + 'px)' }, { transform: 'none' }], {
          duration,
          easing,
        });
    }
  }

  function remove(entry) {
    if (!entries.includes(entry)) return;
    win.clearTimeout(entry.timer);
    const hadFocus = entry.element.contains(doc.activeElement);
    reflow(() => {
      entries = entries.filter((other) => other !== entry);
      entry.element.remove();
    });
    if (hadFocus) {
      const next = entries.findLast(({ closing }) => !closing);
      const target = next?.element.querySelector('button') ?? returnFocus;
      if (target?.isConnected) target.focus({ preventScroll: true });
    }
    if (!entries.length) rest();
  }

  function close(entry) {
    if (entry.closing || !entries.includes(entry)) return;
    win.clearTimeout(entry.timer);
    entry.closing = true;
    entry.element.dataset.state = 'closing';
    // Reading the animations applies the closing style; none means motion is off.
    const exits = entry.element.isConnected
      ? entry.element.getAnimations().filter((animation) => 'transitionProperty' in animation)
      : [];
    if (!exits.length) remove(entry);
    else Promise.allSettled(exits.map(({ finished }) => finished)).then(() => remove(entry));
  }

  function build(message, options, entry) {
    const { tone, description, action, dismissible, closeLabel } = options;
    const element = doc.createElement('div');
    element.dataset.ui = 'toast';
    element.setAttribute('aria-atomic', 'true');
    if (tone) element.dataset.tone = tone;
    const icon = (name) => {
      const glyph = doc.createElement('span');
      glyph.dataset.ui = 'icon';
      glyph.dataset.icon = name;
      glyph.setAttribute('aria-hidden', 'true');
      return glyph;
    };
    if (toneIcons[tone]) element.append(icon(toneIcons[tone]));
    const content = doc.createElement('div');
    content.dataset.part = 'content';
    content.textContent = message;
    if (description) {
      const detail = doc.createElement('div');
      detail.dataset.part = 'description';
      detail.textContent = description;
      content.append(detail);
    }
    element.append(content);
    if (action) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.part = 'action';
      button.textContent = action.label;
      button.addEventListener('click', (event) => {
        action.onClick?.(event);
        if (!event.defaultPrevented) close(entry);
      });
      element.append(button);
    }
    if (dismissible) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.part = 'dismiss';
      button.setAttribute('aria-label', closeLabel);
      button.append(icon('x'));
      button.addEventListener('click', () => close(entry));
      element.append(button);
    }
    return element;
  }

  return function add(message, options) {
    const { duration, tone, description } = options;
    const entry = { key: JSON.stringify([message, tone, description]), remaining: duration };
    entry.element = build(message, options, entry);
    // Each message is announced on its own instead of rereading the whole stack.
    region.setAttribute('aria-atomic', 'false');
    if (host !== region && !host.isConnected) host = region;
    listen();
    rehost();
    const repeated = entries.find(({ key, closing }) => key === entry.key && !closing);
    if (repeated) {
      win.clearTimeout(repeated.timer);
      repeated.element.replaceWith(entry.element);
      entries[entries.indexOf(repeated)] = entry;
    } else {
      reflow(() => {
        entries.push(entry);
        host.append(entry.element);
      });
      const open = entries.filter(({ closing }) => !closing);
      for (const extra of open.slice(0, Math.max(0, open.length - LIMIT))) close(extra);
    }
    raise();
    if (host !== region) host.ariaNotify?.([message, description].filter(Boolean).join('. '));
    start(entry);
    return () => close(entry);
  };
}

/**
 * Show a message in the region. Up to three stack, newest last; a repeated message replaces
 * its earlier copy. Pass a zero duration to keep it visible until it is dismissed.
 */
export function notify(
  region,
  message,
  {
    duration = 5000,
    tone,
    description,
    action,
    dismissible = true,
    closeLabel = 'Dismiss notification',
  } = {},
) {
  let add = stacks.get(region);
  if (!add) stacks.set(region, (add = createStack(region)));
  return add(message, { duration, tone, description, action, dismissible, closeLabel });
}

export function enhanceToastTrigger(button) {
  let dismiss;
  function show() {
    const { toastTarget, message = '', tone, description, duration } = button.dataset;
    const region = button.getRootNode().getElementById?.(toastTarget);
    if (!region?.matches('[data-ui="toast-region"]')) return;
    dismiss = notify(region, message, {
      tone,
      description,
      duration: duration ? Number(duration) : undefined,
    });
  }
  button.addEventListener('click', show);
  return () => {
    button.removeEventListener('click', show);
    dismiss?.();
  };
}
