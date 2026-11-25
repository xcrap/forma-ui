const activeMessages = new WeakMap();

/** Replace the region's current message. Pass a zero duration to keep it visible. */
export function notify(region, message, { duration = 5000, tone } = {}) {
  activeMessages.get(region)?.();
  const toast = region.ownerDocument.createElement('div');
  toast.dataset.ui = 'toast';
  if (tone) toast.dataset.tone = tone;
  toast.textContent = message;
  region.replaceChildren(toast);

  let timer;
  function dismiss() {
    clearTimeout(timer);
    toast.remove();
    if (activeMessages.get(region) === dismiss) activeMessages.delete(region);
  }
  activeMessages.set(region, dismiss);
  function expire() {
    toast.dataset.state = 'closing';
    const exit = toast
      .getAnimations()
      .find((animation) => animation.animationName === 'ui-toast-out');
    if (exit) exit.finished.then(dismiss, dismiss);
    else dismiss();
  }
  if (duration > 0) timer = setTimeout(expire, duration);
  return dismiss;
}

export function enhanceToastTrigger(button) {
  let dismiss;
  function show() {
    const region = button.getRootNode().getElementById?.(button.dataset.toastTarget);
    if (!region?.matches('[data-ui="toast-region"]')) return;
    dismiss = notify(region, button.dataset.message ?? '', { tone: button.dataset.tone });
  }
  button.addEventListener('click', show);
  return () => {
    button.removeEventListener('click', show);
    dismiss?.();
  };
}
