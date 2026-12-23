'use client';

import {
  cloneElement,
  useId,
  useImperativeHandle,
  useRef,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  alertDialogBehaviors,
  bannerBehaviors,
  compareBehaviors,
  dialogBehaviors,
  hoverCardBehaviors,
} from '@forma-ui/core/behaviors';
import { styleOptions } from './essentials/options.js';
import { Icon } from './essentials.js';
import { Button, Field, Input, type ButtonProps, type ComponentSize } from './primitives.js';
import type { OverlayPosition } from './rich/overlays.js';
import { useBehavior } from './use-behavior.js';
import { useOpenState, type OpenStateProps } from './use-open-state.js';

const alertBehaviors = [...dialogBehaviors, ...alertDialogBehaviors];

export type AlertDialogProps = Omit<ComponentPropsWithRef<'dialog'>, 'open' | 'title' | 'role'> &
  OpenStateProps & {
    /** Ask the question and name the thing: “Delete Harbor notes?” */
    title: ReactNode;
    /** The consequence, in plain words. It is read out with the title. */
    description: ReactNode;
    /** The label of a button that opens the dialog. Leave it out and use `open` instead. */
    trigger?: ReactNode;
    triggerProps?: Omit<ButtonProps, 'children' | 'type'>;
    tone?: 'neutral' | 'danger';
    icon?: ReactNode;
    /** Repeat the verb of the question, for example “Delete story”. */
    confirmLabel: ReactNode;
    cancelLabel?: ReactNode;
    /** Text the reader has to type before confirming. Keep it for what cannot be undone. */
    phrase?: string;
    phraseLabel?: ReactNode;
    /** Shown when the promise from `onConfirm` rejects. Always pass it along with a promise. */
    errorText?: ReactNode;
    /** Return a promise to keep the dialog open and busy until it settles. */
    onConfirm?: () => void | Promise<unknown>;
  };

export function AlertDialog({
  title,
  description,
  trigger,
  triggerProps,
  tone,
  icon,
  confirmLabel,
  cancelLabel = 'Cancel',
  phrase,
  phraseLabel,
  errorText,
  open,
  defaultOpen,
  onOpenChange,
  onConfirm,
  children,
  id,
  ref,
  ...props
}: AlertDialogProps) {
  const generatedId = useId();
  const dialogId = id ?? generatedId;
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => dialog.current!, []);
  const root = useBehavior<HTMLDivElement>(alertBehaviors, {
    event: 'ui:confirm',
    onEvent(event) {
      try {
        const work = onConfirm?.();
        if (work) event.detail.waitUntil(work);
      } catch (error) {
        event.preventDefault();
        throw error;
      }
    },
  });
  useOpenState(dialog, { open, defaultOpen, onOpenChange });
  return (
    <div data-ui="alert-dialog" ref={root}>
      {trigger != null && (
        <Button {...triggerProps} type="button" data-dialog-open={dialogId}>
          {trigger}
        </Button>
      )}
      <dialog
        aria-describedby={dialogId + '-description'}
        {...{ closedby: 'closerequest' }}
        {...props}
        ref={dialog}
        id={dialogId}
        role="alertdialog"
        data-ui="dialog"
        data-tone={tone}
        aria-labelledby={dialogId + '-title'}
      >
        {icon != null && (
          <span data-part="icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <h1 id={dialogId + '-title'}>{title}</h1>
        <p id={dialogId + '-description'} data-part="description">
          {description}
        </p>
        {children}
        {phrase != null && (
          <Field>
            <label htmlFor={dialogId + '-phrase'}>
              {phraseLabel ?? (
                <>
                  Type <strong>{phrase}</strong> to confirm
                </>
              )}
            </label>
            <Input
              id={dialogId + '-phrase'}
              data-phrase={phrase}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </Field>
        )}
        {errorText != null && (
          <p data-part="error" role="alert" hidden>
            {errorText}
          </p>
        )}
        <div data-part="footer">
          <Button variant="secondary" data-part="cancel" data-dialog-close="" value="cancel">
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : undefined}
            data-part="confirm"
            disabled={phrase != null || undefined}
          >
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </div>
  );
}

export type HoverCardProps = Omit<ComponentPropsWithRef<'span'>, 'content'> & {
  /** What the card shows. A shortened version of the page behind the link, never the only copy. */
  content: ReactNode;
  position?: OverlayPosition;
  /** Milliseconds before the card opens. The default is 400. */
  openDelay?: number;
  /** Milliseconds before it closes, so the pointer can reach it. The default is 200. */
  closeDelay?: number;
  onOpenChange?: (open: boolean) => void;
  /** One link. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
};

export function HoverCard({
  content,
  position,
  openDelay,
  closeDelay,
  onOpenChange,
  children,
  ref,
  ...props
}: HoverCardProps) {
  const generatedId = useId();
  const cardId = props.id ? props.id + '-card' : generatedId;
  const root = useBehavior<HTMLSpanElement>(hoverCardBehaviors, {
    event: 'ui:open-change',
    onEvent: (event) => onOpenChange?.(event.detail.open),
  });
  useImperativeHandle(ref, () => root.current!, []);
  return (
    <span
      {...props}
      ref={root}
      data-ui="hover-card"
      data-position={position}
      data-open-delay={openDelay}
      data-close-delay={closeDelay}
    >
      {cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], cardId].filter(Boolean).join(' '),
      })}
      <span id={cardId} popover="hint" data-part="surface">
        {content}
      </span>
    </span>
  );
}

export type BannerProps = ComponentPropsWithRef<'div'> & {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  appearance?: 'soft' | 'solid';
  icon?: ReactNode;
  /** A few words in front of the message. */
  heading?: ReactNode;
  /** One link or one small button. */
  action?: ReactNode;
  /** Names the strip for people who move between regions. */
  label?: string;
  dismissible?: boolean;
  dismissLabel?: string;
  /**
   * Decide yourself whether it shows. Without it the strip hides itself and stays hidden, so give
   * the banner a `key` that changes with its message.
   */
  hidden?: boolean;
  /** Called on dismiss. Remember the choice here, or call `preventDefault()` to keep the strip. */
  onDismiss?: (event: CustomEvent) => void;
};

export function Banner({
  tone,
  appearance,
  icon,
  heading,
  action,
  label = 'Announcement',
  dismissible,
  dismissLabel = 'Dismiss',
  hidden,
  onDismiss,
  children,
  ref,
  ...props
}: BannerProps) {
  const root = useBehavior<HTMLDivElement>(bannerBehaviors, {
    event: 'ui:dismiss',
    onEvent(event) {
      onDismiss?.(event);
      if (hidden !== undefined) event.preventDefault();
    },
  });
  useImperativeHandle(ref, () => root.current!, []);
  return (
    <div
      role="region"
      aria-label={label}
      {...props}
      {...styleOptions({ appearance })}
      ref={root}
      hidden={hidden}
      data-ui="banner"
      data-tone={tone}
    >
      <div data-part="strip">
        {icon != null && (
          <span data-part="icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <p data-part="message">
          {heading != null && <strong>{heading}</strong>} {children}
        </p>
        {action != null && <div data-part="action">{action}</div>}
        {dismissible && (
          <button type="button" data-part="dismiss" aria-label={dismissLabel}>
            <Icon name="x" />
          </button>
        )}
      </div>
    </div>
  );
}

const emptyIcons = {
  'first-use': 'plus',
  'no-results': 'search',
  error: 'triangle-alert',
} as const;

export type EmptyStateProps = Omit<ComponentPropsWithRef<'div'>, 'title'> & {
  kind?: 'first-use' | 'no-results' | 'error';
  title: ReactNode;
  /** The heading level that fits the page around it. */
  level?: 2 | 3 | 4 | 5 | 6;
  /** One line that says what to do next. */
  description?: ReactNode;
  /** One or two buttons or links, the main one first. */
  actions?: ReactNode;
  /** The small sign on the stack of pages. Pass `null` for pages alone. */
  icon?: ReactNode;
  /** Replaces the stack of pages. Pass `null` for text alone. */
  illustration?: ReactNode;
  size?: ComponentSize;
  surface?: 'plain' | 'dashed';
};

export function EmptyState({
  kind = 'first-use',
  title,
  level = 3,
  description,
  actions,
  icon = <Icon name={emptyIcons[kind]} />,
  illustration = (
    <span data-part="pages">
      <span data-part="page" />
      {icon != null && <span data-part="sign">{icon}</span>}
    </span>
  ),
  size,
  surface,
  children,
  ...props
}: EmptyStateProps) {
  const Title = `h${level}` as const;
  return (
    <div {...props} {...styleOptions({ size, surface })} data-ui="empty-state" data-kind={kind}>
      {illustration != null && (
        <div data-part="illustration" aria-hidden="true">
          {illustration}
        </div>
      )}
      <Title data-part="title">{title}</Title>
      {description != null && <p data-part="description">{description}</p>}
      {actions != null && <div data-part="actions">{actions}</div>}
      {children}
    </div>
  );
}

export type CompareProps = Omit<ComponentPropsWithRef<'figure'>, 'children'> & {
  /** An image with its own alt text. It sits on the starting side of the divider. */
  before: ReactNode;
  after: ReactNode;
  beforeLabel?: ReactNode;
  afterLabel?: ReactNode;
  /** Names the divider. */
  label?: string;
  orientation?: 'horizontal' | 'vertical';
  /** How much of the first image shows, from 0 to 100. */
  position?: number;
  defaultPosition?: number;
  onPositionChange?: (position: number) => void;
  caption?: ReactNode;
};

export function Compare({
  before,
  after,
  beforeLabel = 'Before',
  afterLabel = 'After',
  label = 'Move the divider',
  orientation,
  position,
  defaultPosition = 50,
  onPositionChange,
  caption,
  ref,
  ...props
}: CompareProps) {
  const root = useBehavior<HTMLElement>(compareBehaviors, { refresh: position !== undefined });
  useImperativeHandle(ref, () => root.current!, []);
  const start = position ?? defaultPosition;
  function move(next: number) {
    onPositionChange?.(next);
    // A parent that keeps its value does not render, so ask the line to go back to the input.
    if (position !== undefined)
      queueMicrotask(() => root.current?.dispatchEvent(new Event('ui:refresh')));
  }
  return (
    <figure {...props} {...styleOptions({ orientation })} ref={root} data-ui="compare">
      <div
        data-part="frame"
        style={
          start === 50 ? undefined : ({ '--ui-compare-position': start + '%' } as CSSProperties)
        }
      >
        <div data-part="before">
          {before}
          <span data-part="label">{beforeLabel}</span>
        </div>
        <div data-part="after">
          {after}
          <span data-part="label">{afterLabel}</span>
        </div>
        <input
          type="range"
          aria-label={label}
          min={0}
          max={100}
          step="any"
          value={position}
          defaultValue={position === undefined ? defaultPosition : undefined}
          onChange={(event) => move(event.currentTarget.valueAsNumber)}
        />
        <span data-part="divider" aria-hidden="true">
          <Icon name="chevron-left" />
          <Icon name="chevron-right" />
        </span>
      </div>
      {caption != null && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const keyNames = {
  command: 'Command',
  control: 'Control',
  option: 'Option',
  shift: 'Shift',
  enter: 'Enter',
  backspace: 'Backspace',
  escape: 'Escape',
  up: 'Up arrow',
  down: 'Down arrow',
  left: 'Left arrow',
  right: 'Right arrow',
} as const;
/** A key by name, which brings its symbol and a spoken name, or the text on the cap. */
export type KeyName = keyof typeof keyNames | (string & {});

export type KbdProps = ComponentPropsWithRef<'kbd'> & {
  /** One key, or the keys held down together. */
  keys?: KeyName | readonly KeyName[];
  size?: ComponentSize;
};

function cap(key: KeyName) {
  const name = keyNames[key as keyof typeof keyNames];
  return { 'data-key': name && key, children: name ?? key };
}

export function Kbd({ keys, size, children, ...props }: KbdProps) {
  const single = typeof keys === 'string' ? cap(keys) : undefined;
  return (
    <kbd {...props} {...styleOptions({ size })} data-ui="kbd" data-key={single?.['data-key']}>
      {single
        ? single.children
        : (keys as readonly KeyName[] | undefined)?.map((key, index) => (
            <kbd key={index} {...cap(key)} />
          ))}
      {children}
    </kbd>
  );
}
