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
