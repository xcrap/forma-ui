export function enhance(root?: Document | Element | ShadowRoot): () => void;

/** Set the live region's message. Use a zero duration for a persistent message. */
export function notify(
  region: HTMLElement,
  message: string,
  options?: { duration?: number; tone?: 'neutral' | 'success' | 'warning' },
): () => void;
