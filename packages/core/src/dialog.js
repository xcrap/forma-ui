export function enhanceDialogTrigger(button) {
  function open() {
    const id = button.getAttribute('data-dialog-open');
    const dialog = button.getRootNode().getElementById?.(id);
    if (dialog?.matches('dialog[data-ui="dialog"]') && !dialog.open) {
      // Safari does not focus a pointer-activated button by default. Focus
      // it before opening so the UA returns focus to this invoker on close.
      button.focus({ preventScroll: true });
      dialog.returnValue = '';
      dialog.showModal();
    }
  }
  button.addEventListener('click', open);
  return () => button.removeEventListener('click', open);
}

export function enhanceDialogClose(button) {
  function close() {
    button.closest('dialog[data-ui="dialog"]')?.close(button.value);
  }
  button.addEventListener('click', close);
  return () => button.removeEventListener('click', close);
}

/**
 * `closedby="any"` lets a click on the backdrop close the dialog. Browsers without the
 * attribute get the same behavior here; leave the attribute out for forms worth protecting.
 */
export function enhanceDialogDismiss(dialog) {
  if ('closedBy' in dialog.ownerDocument.defaultView.HTMLDialogElement.prototype) return () => {};
  let pressedOutside = false;
  function outside(event) {
    if (event.target !== dialog) return false;
    const { top, right, bottom, left } = dialog.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    return x < left || x > right || y < top || y > bottom;
  }
  // Both ends of the click must be outside, so a text selection that ends there does not close it.
  function press(event) {
    pressedOutside = outside(event);
  }
  function click(event) {
    if (pressedOutside && outside(event)) dialog.close();
    pressedOutside = false;
  }
  dialog.addEventListener('pointerdown', press);
  dialog.addEventListener('click', click);
  return () => {
    dialog.removeEventListener('pointerdown', press);
    dialog.removeEventListener('click', click);
  };
}
