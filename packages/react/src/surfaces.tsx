'use client';

import {
  cloneElement,
  useId,
  useImperativeHandle,
  useRef,
  type ChangeEvent,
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
} from 'formafui/behaviors';
import { english } from 'formafui/words';
import { awaitedChild } from './awaited-child.js';
import { styleOptions } from './essentials/options.js';
import { Icon } from './essentials.js';
import {
  Button,
  Field,
  Input,
  type ButtonProps,
  type ComponentSize,
  type Tone,
} from './primitives.js';
import { join, type Parts } from './parts.js';
import type { OverlayPlacement } from './rich/overlays.js';
import { useBehavior } from './use-behavior.js';
import { useOpenState, type OpenChangeDetails, type OpenStateProps } from './use-open-state.js';
import { useWords } from './words.js';

export {
  CardPile,
  CardPileItem,
  type CardPileItemProps,
  type CardPileProps,
} from './surfaces/card-pile.js';
export {
  CardStack,
  CardStackItem,
  type CardStackItemProps,
  type CardStackProps,
} from './surfaces/card-stack.js';

// Marked, or a bundler keeps both for a page that only takes something else from this file.
const alertBehaviors = /* @__PURE__ */ dialogBehaviors.concat(alertDialogBehaviors);

export type AlertDialogProps = Omit<ComponentPropsWithRef<'dialog'>, 'open' | 'title' | 'role'> &
  OpenStateProps & {
    /** Ask the question and name the thing: “Delete Harbor notes?” */
    title: ReactNode;
    /** The consequence, in plain words. It is read out with the title. */
    description: ReactNode;
    /** The label of a button that opens the dialog. Leave it out and use `open` instead. */
    trigger?: ReactNode;
    triggerProps?: Omit<ButtonProps, 'children' | 'type'> | undefined;
    size?: ComponentSize | undefined;
    /** The color of the icon. `danger` also colors the button that confirms. */
    tone?: 'neutral' | Tone | undefined;
    icon?: ReactNode;
    /** Repeat the verb of the question, for example “Delete story”. */
    confirmLabel: ReactNode;
    cancelLabel?: ReactNode;
    /** Text the reader has to type before confirming. Keep it for what cannot be undone. */
    phrase?: string | undefined;
    phraseLabel?: ReactNode;
    /** Shown when the promise from `onConfirm` rejects. Always pass it along with a promise. */
    errorText?: ReactNode;
    /** Return a promise to keep the dialog open and busy until it settles. */
    onConfirm?: (() => void | Promise<unknown>) | undefined;
    /** `group` is around the dialog and its trigger. */
    parts?:
      | Parts<{
          group: 'div';
          icon: 'span';
          title: 'h1';
          description: 'p';
          error: 'p';
          footer: 'div';
          cancel: 'button';
          confirm: 'button';
        }>
      | undefined;
  };

export function AlertDialog({
  title,
  description,
  trigger,
  triggerProps,
  size,
  tone,
  icon,
  confirmLabel,
  cancelLabel,
  phrase,
  phraseLabel,
  errorText,
  open,
  defaultOpen,
  onOpenChange,
  onConfirm,
  parts,
  children,
  id,
  ref,
  ...props
}: AlertDialogProps) {
  const say = useWords('alert-dialog');
  const [ask, confirm] = say('phraseLabel').split('{phrase}');
  const generatedId = useId();
  const dialogId = id ?? generatedId;
  const dialog = useRef<HTMLDialogElement>(null);
  useImperativeHandle(ref, () => dialog.current!, []);
  const root = useBehavior<HTMLDivElement>(alertBehaviors, {
    event: 'fui:confirm',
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
  useImperativeHandle(parts?.group?.ref, () => root.current!, [root]);
  useOpenState(dialog, { open, defaultOpen, onOpenChange });
  return (
    <div
      {...parts?.group}
      data-fui="alert-dialog"
      data-trigger={trigger == null ? 'none' : undefined}
      ref={root}
    >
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
        data-fui="dialog"
        data-size={size}
        data-tone={tone}
        aria-labelledby={dialogId + '-title'}
      >
        {icon != null && (
          <span {...parts?.icon} data-part="icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <h1 {...parts?.title} id={dialogId + '-title'}>
          {title}
        </h1>
        <p {...parts?.description} id={dialogId + '-description'} data-part="description">
          {description}
        </p>
        {children}
        {phrase != null && (
          <Field>
            <label htmlFor={dialogId + '-phrase'}>
              {phraseLabel ?? (
                <>
                  {ask}
                  <strong>{phrase}</strong>
                  {confirm}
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
          <p {...parts?.error} data-part="error" role="alert" hidden>
            {errorText}
          </p>
        )}
        <div {...parts?.footer} data-part="footer">
          <Button
            variant="secondary"
            {...parts?.cancel}
            data-part="cancel"
            data-dialog-close=""
            value="cancel"
          >
            {cancelLabel ?? say('cancelLabel')}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : undefined}
            {...parts?.confirm}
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

export type HoverCardProps = Omit<ComponentPropsWithRef<'span'>, 'content'> &
  OverlayPlacement & {
    /** What the card shows. A shortened version of the page behind the link, never the only copy. */
    content: ReactNode;
    size?: ComponentSize | undefined;
    /** Milliseconds before the card opens. The default is 400. */
    openDelay?: number | undefined;
    /** Milliseconds before it closes, so the pointer can reach it. The default is 200. */
    closeDelay?: number | undefined;
    /**
     * What a tap with a finger does, which cannot hover. `open` shows the card first, and the next
     * tap follows the link. The default, `follow`, goes there at once.
     */
    tap?: 'follow' | 'open' | undefined;
    onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
    /** One link. With `tap="open"` it can also be a button. */
    children: ReactElement<{ 'aria-describedby'?: string | undefined }>;
    parts?: Parts<{ surface: 'span' }> | undefined;
  };

export function HoverCard({
  content,
  size,
  position,
  align,
  gap,
  arrow,
  openDelay,
  closeDelay,
  tap,
  onOpenChange,
  parts,
  children,
  ref,
  ...props
}: HoverCardProps) {
  const generatedId = useId();
  const cardId = props.id ? props.id + '-card' : generatedId;
  const root = useBehavior<HTMLSpanElement>(hoverCardBehaviors, {
    event: 'fui:open-change',
    onEvent: ({ detail: { open, reason } }) => onOpenChange?.(open, { reason }),
  });
  useImperativeHandle(ref, () => root.current!, []);
  const child = awaitedChild(children);
  return (
    <span
      {...props}
      {...styleOptions({
        size,
        position,
        align,
        gap,
        arrow,
        'open-delay': openDelay,
        'close-delay': closeDelay,
        tap: tap === 'follow' ? undefined : tap,
      })}
      ref={root}
      data-fui="hover-card"
    >
      {cloneElement(child, {
        'aria-describedby': [child.props['aria-describedby'], cardId].filter(Boolean).join(' '),
      })}
      <span {...parts?.surface} id={cardId} popover="hint" data-part="surface">
        {content}
      </span>
    </span>
  );
}

export type BannerProps = ComponentPropsWithRef<'div'> & {
  tone?: 'neutral' | Tone | undefined;
  appearance?: 'soft' | 'outline' | 'solid' | undefined;
  size?: ComponentSize | undefined;
  /** `start` begins at the edge instead of in the middle of a wide page. */
  align?: 'start' | 'center' | undefined;
  icon?: ReactNode;
  /** A few words in front of the message. */
  heading?: ReactNode;
  /** One link or one small button. */
  action?: ReactNode;
  /** Names the strip for people who move between regions. */
  label?: string | undefined;
  dismissible?: boolean | undefined;
  dismissLabel?: string | undefined;
  /**
   * Decide yourself whether it shows. Without it the strip hides itself and stays hidden, so give
   * the banner a `key` that changes with its message.
   */
  hidden?: boolean | undefined;
  /** Called on dismiss. Remember the choice here, or call `preventDefault()` to keep the strip. */
  onDismiss?: ((event: CustomEvent) => void) | undefined;
  /** The `children` of `dismiss` replace the cross. */
  parts?:
    | Parts<
        { strip: 'div'; icon: 'span'; message: 'p'; action: 'div'; dismiss: 'button' },
        'dismiss'
      >
    | undefined;
};

export function Banner({
  tone,
  appearance,
  size,
  align,
  icon,
  heading,
  action,
  label,
  dismissible,
  dismissLabel,
  hidden,
  onDismiss,
  parts,
  children,
  ref,
  ...props
}: BannerProps) {
  const say = useWords('banner');
  const root = useBehavior<HTMLDivElement>(bannerBehaviors, {
    event: 'fui:dismiss',
    onEvent(event) {
      onDismiss?.(event);
      if (hidden !== undefined) event.preventDefault();
    },
  });
  useImperativeHandle(ref, () => root.current!, []);
  return (
    <div
      role="region"
      aria-label={label ?? say('label')}
      {...props}
      {...styleOptions({ appearance, size, align })}
      ref={root}
      hidden={hidden}
      data-fui="banner"
      data-tone={tone}
    >
      <div {...parts?.strip} data-part="strip">
        {icon != null && (
          <span {...parts?.icon} data-part="icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <p {...parts?.message} data-part="message">
          {heading != null && <strong>{heading}</strong>} {children}
        </p>
        {action != null && (
          <div {...parts?.action} data-part="action">
            {action}
          </div>
        )}
        {dismissible && (
          <button
            {...parts?.dismiss}
            type="button"
            data-part="dismiss"
            aria-label={dismissLabel ?? say('dismissLabel')}
          >
            {parts?.dismiss?.children ?? <Icon name="x" />}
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
  kind?: 'first-use' | 'no-results' | 'error' | undefined;
  title: ReactNode;
  /** The heading level that fits the page around it. */
  level?: 2 | 3 | 4 | 5 | 6 | undefined;
  /** One line that says what to do next. */
  description?: ReactNode;
  /** One or two buttons or links, the main one first. */
  actions?: ReactNode;
  /** The icon over the title. It follows `kind`. Pass `null` for text alone. */
  icon?: ReactNode;
  /** Your own picture in place of the icon. Pass `null` for text alone. */
  illustration?: ReactNode;
  size?: ComponentSize | undefined;
  /** The color of the icon. An error is red without it. */
  tone?: Tone | undefined;
  align?: 'start' | 'center' | undefined;
  surface?: 'plain' | 'dashed' | 'soft' | undefined;
  parts?: Parts<{ illustration: 'div'; title: 'h2'; description: 'p'; actions: 'div' }> | undefined;
};

export function EmptyState({
  kind = 'first-use',
  title,
  level = 3,
  description,
  actions,
  icon = <Icon name={emptyIcons[kind]} />,
  illustration = icon == null ? null : <span data-part="sign">{icon}</span>,
  size,
  tone,
  align,
  surface,
  parts,
  children,
  ...props
}: EmptyStateProps) {
  const Title = `h${level}` as const;
  return (
    <div
      {...props}
      {...styleOptions({ size, tone, align, surface })}
      data-fui="empty-state"
      data-kind={kind}
    >
      {illustration != null && (
        <div {...parts?.illustration} data-part="illustration" aria-hidden="true">
          {illustration}
        </div>
      )}
      <Title {...parts?.title} data-part="title">
        {title}
      </Title>
      {description != null && (
        <p {...parts?.description} data-part="description">
          {description}
        </p>
      )}
      {actions != null && (
        <div {...parts?.actions} data-part="actions">
          {actions}
        </div>
      )}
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
  label?: string | undefined;
  orientation?: 'horizontal' | 'vertical' | undefined;
  /** How much of the first image shows, from 0 to 100. */
  position?: number | undefined;
  defaultPosition?: number | undefined;
  onPositionChange?: ((position: number) => void) | undefined;
  caption?: ReactNode;
  /** `input` is the slider under the line. The `children` of `divider` replace its arrows. */
  parts?:
    | Parts<
        {
          frame: 'div';
          before: 'div';
          after: 'div';
          label: 'span';
          input: 'input';
          divider: 'span';
        },
        'divider'
      >
    | undefined;
};

export function Compare({
  before,
  after,
  beforeLabel,
  afterLabel,
  label,
  orientation,
  position,
  defaultPosition = 50,
  onPositionChange,
  caption,
  parts,
  ref,
  ...props
}: CompareProps) {
  const say = useWords('compare');
  const root = useBehavior<HTMLElement>(compareBehaviors, { refresh: true });
  useImperativeHandle(ref, () => root.current!, []);
  const start = position ?? defaultPosition;
  function move(next: number) {
    onPositionChange?.(next);
    // A parent that keeps its value does not render, so ask the line to go back to the input.
    if (position !== undefined)
      queueMicrotask(() => root.current?.dispatchEvent(new Event('fui:refresh')));
  }
  return (
    <figure {...props} {...styleOptions({ orientation })} ref={root} data-fui="compare">
      <div
        {...parts?.frame}
        data-part="frame"
        style={
          start === 50
            ? parts?.frame?.style
            : ({ '--fui-compare-position': start + '%', ...parts?.frame?.style } as CSSProperties)
        }
      >
        <div {...parts?.before} data-part="before">
          {before}
          <span {...parts?.label} data-part="label">
            {beforeLabel ?? say('beforeLabel')}
          </span>
        </div>
        <div {...parts?.after} data-part="after">
          {after}
          <span {...parts?.label} data-part="label">
            {afterLabel ?? say('afterLabel')}
          </span>
        </div>
        <input
          {...join(parts?.input, {
            onChange: (event: ChangeEvent<HTMLInputElement>) =>
              move(event.currentTarget.valueAsNumber),
          })}
          type="range"
          aria-label={label ?? say('label')}
          min={0}
          max={100}
          step="any"
          value={position}
          defaultValue={position === undefined ? defaultPosition : undefined}
        />
        <span {...parts?.divider} data-part="divider" aria-hidden="true">
          {parts?.divider?.children ?? (
            <>
              <Icon name="chevron-left" />
              <Icon name="chevron-right" />
            </>
          )}
        </span>
      </div>
      {caption != null && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** A key by name, which brings its symbol and a spoken name, or the text on the cap. */
export type KeyName =
  | 'command'
  | 'control'
  | 'option'
  | 'shift'
  | 'enter'
  | 'backspace'
  | 'escape'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | (string & {});

export type KbdProps = ComponentPropsWithRef<'kbd'> & {
  /** One key, or the keys held down together. */
  keys?: KeyName | readonly KeyName[] | undefined;
  size?: ComponentSize | undefined;
  /** A raised cap by default. `soft` is flat, and `ghost` has no cap at all. */
  appearance?: 'soft' | 'ghost' | undefined;
};

export function Kbd({ keys, size, appearance, children, ...props }: KbdProps) {
  const word = useWords('kbd');
  /** A key with a name brings its symbol. Any other text is the cap itself. */
  const cap = (key: KeyName) => {
    const named = Object.hasOwn(english.kbd as object, key);
    return { 'data-key': named ? key : undefined, children: named ? word(key) : key };
  };
  const single = typeof keys === 'string' ? cap(keys) : undefined;
  return (
    <kbd
      {...props}
      {...styleOptions({ size, appearance })}
      data-fui="kbd"
      data-key={single?.['data-key']}
    >
      {single
        ? single.children
        : (keys as readonly KeyName[] | undefined)?.map((key, index) => (
            <kbd key={index} {...cap(key)} />
          ))}
      {children}
    </kbd>
  );
}

/** What each shortcut of a page does. Its rows are `KbdItem`s. */
export function KbdList(props: ComponentPropsWithRef<'dl'>) {
  return <dl {...props} data-fui="kbd-list" />;
}

export type KbdItemProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** What the keys do. */
  label: ReactNode;
  keys?: KbdProps['keys'] | undefined;
  /** In place of `keys`, for a choice of keys or for keys that are pressed in turn. */
  children?: ReactNode;
};
export function KbdItem({ label, keys, children, ...props }: KbdItemProps) {
  return (
    <div {...props}>
      <dt>{label}</dt>
      <dd>{children ?? <Kbd keys={keys} />}</dd>
    </div>
  );
}
