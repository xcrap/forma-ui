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
  /** Show a spinner in place of the tone's icon. */
  loading?: boolean;
}

/** Call it to dismiss the message. */
export interface NotifyHandle {
  (): void;
  /** Replace what the message says, in place. Options start again from their defaults. */
  update(message: string, options?: NotifyOptions): void;
}

/** What to say when a promise settles: plain text, options with a `message`, or a function of the result. */
export type NotifyOutcome<Value> =
  | string
  | (NotifyOptions & { message: string })
  | ((value: Value) => string | (NotifyOptions & { message: string }));

export interface NotifyPromiseOptions<Value> extends Omit<
  NotifyOptions,
  'loading' | 'tone' | 'duration'
> {
  loading: string;
  success: NotifyOutcome<Value>;
  error: NotifyOutcome<unknown>;
}

/**
 * Show a message in a toast region. Up to three stack and they stay above open dialogs.
 * Returns a function that dismisses this message and can update it.
 */
export function notify(region: HTMLElement, message: string, options?: NotifyOptions): NotifyHandle;

export namespace notify {
  /**
   * One message that follows a promise: loading, then success or error in the same place.
   * Returns the same promise.
   */
  function promise<Value>(
    region: HTMLElement,
    promise: Promise<Value>,
    options: NotifyPromiseOptions<Value>,
  ): Promise<Value>;
}
