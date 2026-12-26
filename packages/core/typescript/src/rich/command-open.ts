import { closeDialog, openDialog } from '../dialog.js';

/** Runs for the key of `data-shortcut`, held with Command or Control. */
export function followShortcut(root: HTMLElement, run: () => void, signal: AbortSignal) {
  root.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      const { shortcut } = root.dataset;
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      if (!shortcut || !(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== shortcut.toLowerCase()) return;
      event.preventDefault();
      run();
    },
    { signal },
  );
}

const partsOf = (root: HTMLElement) =>
  [root.querySelector('dialog'), root.querySelector<HTMLElement>('[data-command-open]')] as const;

/**
 * The button and the shortcut that open a palette in a dialog. They work from the start, while the
 * code of the palette itself is on its way.
 */
function enhanceCommandOpen(root: HTMLElement) {
  const [dialog, trigger] = partsOf(root);
  if (!dialog) return () => {};
  const life = new AbortController();
  const { signal } = life;
  function open() {
    openDialog(dialog!);
    dialog!.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  }
  trigger?.addEventListener(
    'click',
    () => {
      // Safari does not focus a clicked button, and focus has to come back to it.
      trigger.focus({ preventScroll: true });
      open();
    },
    { signal },
  );
  followShortcut(
    root,
    () => (dialog.open ? closeDialog(dialog, undefined, 'trigger') : open()),
    signal,
  );
  return () => life.abort();
}

export const commandOpenBehavior: import('../enhance.js').Behavior = [
  '[data-fui="command"]',
  enhanceCommandOpen,
  partsOf,
];
