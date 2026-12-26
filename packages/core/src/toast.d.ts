export type NotifyTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface NotifyOptions {
  /**
   * Milliseconds on screen, paused while hovered, focused or behind another tab: 5000, or 20000
   * with an action. Zero or Infinity keeps the message until it is dismissed, also when newer ones
   * arrive.
   */
  duration?: number;
  tone?: NotifyTone;
  /** A second, quieter line. */
  description?: string;
  /**
   * One button, or a link with `href`. The message closes afterwards unless `onClick` prevents the
   * default of its event. The F6 key moves the focus to it, then to an open action
   * bar, and then back.
   */
  action?: NotifyAction;
  /** Set to false to leave out the close button. */
  dismissible?: boolean;
  closeLabel?: string;
  /** Show a spinner in place of the tone's icon. */
  loading?: boolean;
  /** How far something is, from 0 to 1. Call `update()` with the same words to move the bar. */
  progress?: number;
  /** A message with the same id takes the place of the one on screen. */
  id?: string;
  /** Called once, when the message starts to leave, with what made it go. */
  onDismiss?: (reason: NotifyDismissReason) => void;
}

export type NotifyAction =
  | { label: string; onClick?: (event: MouseEvent) => void; href?: never; target?: never }
  | { label: string; href: string; target?: string; onClick?: never };

/** `close` is the button or a swipe, `program` a call from a script or a newer message. */
export type NotifyDismissReason = 'timeout' | 'close' | 'action' | 'program';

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
 * Show a message in a toast region. Up to three stack, and they stay above open dialogs.
 * Returns a function that dismisses this message and can update it.
 */
export function notify(region: HTMLElement, message: string, options?: NotifyOptions): NotifyHandle;
/** In the first region of the page, which is made if there is none. */
export function notify(message: string, options?: NotifyOptions): NotifyHandle;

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
  function promise<Value>(
    promise: Promise<Value>,
    options: NotifyPromiseOptions<Value>,
  ): Promise<Value>;
}
