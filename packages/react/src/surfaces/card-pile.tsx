'use client';
import {
  Children,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { cardPileBehaviors } from 'formafui/behaviors';
import { atOnce } from '../at-once.js';
import { styleOptions } from '../essentials/options.js';
import { Icon } from '../essentials.js';
import type { Parts } from '../parts.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import type { OpenStateProps } from '../use-open-state.js';
import { useWords } from '../words.js';

export type CardPileProps = Omit<ComponentPropsWithRef<'details'>, 'open' | 'onToggle'> &
  OpenStateProps & {
    /** The title of the pile, for example “Notices”. Their number stands beside it. */
    label: ReactNode;
    /** The word at the end of the title while the pile is open. */
    lessLabel?: string | undefined;
    parts?: Parts<{ label: 'summary'; count: 'span'; list: 'ul' }> | undefined;
  };

/** Notices that lie on each other, and fan out under a mouse or after a press. */
export function CardPile({
  label,
  lessLabel,
  open,
  defaultOpen = false,
  onOpenChange,
  parts,
  children,
  ref,
  ...props
}: CardPileProps) {
  const root = useBehavior<HTMLDetailsElement>(cardPileBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  const [initial] = useState(defaultOpen);
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const controlled = open !== undefined;
  const shown = open ?? initial;
  const known = useRef(shown);
  // The browser may have opened or closed it since React wrote it.
  useLayoutEffect(() => {
    if (controlled) known.current = root.current!.open = shown;
  }, [root, controlled, shown, round]);
  useEvents(root, {
    'fui:before-open-change'(event) {
      if (!controlled) return;
      event.preventDefault();
      const { open: next, reason } = event.detail;
      atOnce(() => onOpenChange?.(next, { reason }));
    },
    'fui:open-change'({ detail: { open: next, reason } }) {
      if (next === known.current) return;
      if (!controlled) known.current = next;
      onOpenChange?.(next, { reason });
      // The browser opened it, to show a word that someone searched for.
      if (controlled) recheck();
    },
  });
  return (
    <details
      {...props}
      {...styleOptions({ 'less-label': lessLabel })}
      open={shown}
      data-fui="card-pile"
      ref={root}
    >
      <summary {...parts?.label}>
        {label}{' '}
        <span {...parts?.count} data-part="count">
          {Children.toArray(children).length}
        </span>
      </summary>
      <ul role="list" {...parts?.list}>
        {children}
      </ul>
    </details>
  );
}

export type CardPileItemProps = ComponentPropsWithRef<'li'> & {
  /**
   * Called when it is dismissed, and gives it a button for that. Take it out of your list here, or
   * call `preventDefault()` to keep it.
   */
  onDismiss?: ((event: CustomEvent) => void) | undefined;
  /** Names the button. Say which notice it is: “Dismiss the message from Ana”. */
  dismissLabel?: string | undefined;
  /** The `children` of `dismiss` replace the cross. */
  parts?: Parts<{ dismiss: 'button' }, 'dismiss'> | undefined;
};

/** One notice. Put an `Item` in it. */
export function CardPileItem({
  onDismiss,
  dismissLabel,
  parts,
  children,
  ref,
  ...props
}: CardPileItemProps) {
  const say = useWords('card-pile');
  const row = useRef<HTMLLIElement>(null);
  useImperativeHandle(ref, () => row.current!, []);
  useEvents(row, { 'fui:dismiss': (event) => onDismiss?.(event) });
  return (
    <li {...props} ref={row}>
      {children}
      {onDismiss && (
        <button
          {...parts?.dismiss}
          type="button"
          data-part="dismiss"
          aria-label={dismissLabel ?? say('dismissLabel')}
        >
          {parts?.dismiss?.children ?? <Icon name="x" />}
        </button>
      )}
    </li>
  );
}
