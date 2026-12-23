import { enhanceWith } from './enhance.js';
import { answersEscape, askOpen, createFocusReturn, trackOpen } from './overlay-state.js';

// The value of the button that asked to close, kept for a close that is confirmed later.
const answers = new WeakMap();
const lifecycle = [['dialog[data-ui="dialog"]', enhanceDialog]];

/** Follow a dialog. Each of its controls calls this, and enhanceWith() mounts it only once. */
export const followDialog = (dialog) => enhanceWith(lifecycle, dialog);

export function openDialog(dialog) {
  if (dialog.open || !askOpen(dialog, true)) return;
  dialog.returnValue = '';
  dialog.showModal();
}

function askToClose(dialog, value) {
  answers.set(dialog, value);
  return askOpen(dialog, false);
}

export function closeDialog(dialog, value) {
  if (dialog.open && askToClose(dialog, value)) dialog.close(value);
}

function enhanceDialog(dialog) {
  const win = dialog.ownerDocument.defaultView;
  const life = new AbortController();
  const { signal } = life;
  const focus = createFocusReturn(dialog, signal);
  if (dialog.open) focus.remember();
  let refused = false;
  const report = trackOpen(dialog, {
    isOpen: () => dialog.open,
    show() {
      if (!dialog.isConnected) return;
      focus.remember();
      dialog.returnValue = '';
      dialog.showModal();
    },
    hide: () => dialog.close(answers.get(dialog)),
    signal,
  });
  // Observed because older browsers have no event for an opening dialog.
  const observer = new win.MutationObserver(() => {
    if (dialog.open) focus.remember();
    else {
      refused = false;
      answers.delete(dialog);
      focus.restoreLost();
    }
    report();
  });
  observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });

  // Escape, the back gesture and a click outside arrive here.
  dialog.addEventListener(
    'cancel',
    (event) => {
      if (event.target !== dialog || event.defaultPrevented || askToClose(dialog)) return;
      event.preventDefault();
      refused = true;
    },
    { signal },
  );
  // Chrome honors one refusal per interaction, so a second Escape in a row stops here instead.
  win.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') refused = false;
      if (!refused || !dialog.open || !answersEscape(event, dialog)) return;
      event.preventDefault();
      closeDialog(dialog);
    },
    { signal },
  );
  win.addEventListener('pointerdown', () => (refused = false), { signal });
  if (!('closedBy' in win.HTMLDialogElement.prototype)) closeOutside(dialog, signal);
  // On the root of the tree, so the page's own submit handlers have their say first.
  dialog.getRootNode().addEventListener(
    'submit',
    (event) => {
      const { target: form, submitter } = event;
      const method = submitter?.getAttribute('formmethod') ?? form.getAttribute('method');
      if (event.defaultPrevented || method?.toLowerCase() !== 'dialog') return;
      if (form.closest('dialog') !== dialog || !dialog.open) return;
      if (!askToClose(dialog, submitter?.getAttribute('value') ?? undefined))
        event.preventDefault();
    },
    { signal },
  );
  return () => {
    observer.disconnect();
    life.abort();
    // The browser does not return focus when a dialog is removed, open or while it closes.
    if (!dialog.isConnected) focus.restoreLost();
  };
}

export function enhanceDialogTrigger(button) {
  function target() {
    const dialog = button.getRootNode().getElementById?.(button.getAttribute('data-dialog-open'));
    return dialog?.matches('dialog[data-ui="dialog"]') ? dialog : undefined;
  }
  function open() {
    const dialog = target();
    if (!dialog || dialog.open) return;
    // Safari does not focus a pointer-activated button by default. Focus
    // it before opening so the UA returns focus to this invoker on close.
    button.focus({ preventScroll: true });
    openDialog(dialog);
  }
  const dialog = target();
  const unfollow = dialog && followDialog(dialog);
  button.addEventListener('click', open);
  return () => {
    button.removeEventListener('click', open);
    unfollow?.();
  };
}

export function enhanceDialogClose(button) {
  const target = () => button.closest('dialog[data-ui="dialog"]');
  function close() {
    const dialog = target();
    if (dialog) closeDialog(dialog, button.value);
  }
  const dialog = target();
  const unfollow = dialog && followDialog(dialog);
  button.addEventListener('click', close);
  return () => {
    button.removeEventListener('click', close);
    unfollow?.();
  };
}

/**
 * `closedby="any"` lets a click on the backdrop close the dialog. This gives browsers without the
 * attribute the same behavior. It is read at the click, because unsaved input can change it.
 */
function closeOutside(dialog, signal) {
  let pressedOutside = false;
  function outside(event) {
    if (event.target !== dialog || dialog.getAttribute('closedby') !== 'any') return false;
    const { top, right, bottom, left } = dialog.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    return x < left || x > right || y < top || y > bottom;
  }
  // Both ends of the click must be outside, so a text selection that ends there does not close it.
  dialog.addEventListener('pointerdown', (event) => (pressedOutside = outside(event)), { signal });
  dialog.addEventListener(
    'click',
    (event) => {
      if (pressedOutside && outside(event)) closeDialog(dialog);
      pressedOutside = false;
    },
    { signal },
  );
}
