import { notify } from './toast.js';

export interface UndoOptions {
  /** Reverse the completed action. Throw or reject to report failure. */
  undo: () => void | PromiseLike<void>;
  region?: HTMLElement | undefined;
  duration?: number | undefined;
  label?: string | undefined;
  pending?: string | undefined;
  success?: string | undefined;
  error?: string | undefined;
  /** Report a failed reversal to the app, for example beside the affected rows. */
  onError?: ((error: unknown) => void) | undefined;
}

/** Offer one explicit reversal. Expiry and dismissal never run an application action. */
export function notifyUndo(message: string, options: UndoOptions): ReturnType<typeof notify> {
  let started = false;
  let dismissed = false;
  function onDismiss() {
    dismissed = true;
  }
  async function reverse(event: MouseEvent) {
    event.preventDefault();
    if (started || dismissed) return;
    started = true;
    toast.update(options.pending ?? 'Undoing…', {
      duration: 0,
      loading: true,
      dismissible: false,
      onDismiss,
    });
    try {
      await options.undo();
    } catch (error) {
      if (!dismissed)
        toast.update(options.error ?? 'Could not undo', { tone: 'danger', duration: 0 });
      options.onError?.(error);
      return;
    }
    if (!dismissed) toast.update(options.success ?? 'Undone', { tone: 'success' });
  }
  const offer = {
    duration: options.duration ?? 10_000,
    action: { label: options.label ?? 'Undo', onClick: reverse },
    onDismiss,
  };
  const toast = options.region ? notify(options.region, message, offer) : notify(message, offer);
  return toast;
}
