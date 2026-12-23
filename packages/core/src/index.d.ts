export function enhance(root?: Document | Element | ShadowRoot): () => void;

export type NotifyTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface NotifyOptions {
  /** Milliseconds on screen, paused while hovered or focused. Zero keeps the message open. */
  duration?: number;
  tone?: NotifyTone;
  /** A second, quieter line. */
  description?: string;
  /** One button. The message closes afterwards unless the click event is default-prevented. */
  action?: { label: string; onClick?: (event: MouseEvent) => void };
  /** Set to false to leave out the close button. */
  dismissible?: boolean;
  closeLabel?: string;
}

/**
 * Show a message in a toast region. Up to three stack and they stay above open dialogs.
 * Returns a function that dismisses this message.
 */
export function notify(region: HTMLElement, message: string, options?: NotifyOptions): () => void;
