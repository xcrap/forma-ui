'use client';
import { useImperativeHandle, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { swipeListBehaviors } from 'formafui/behaviors';
import { atOnce } from '../at-once.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useEvents } from '../use-events.js';
import { styleOptions } from './options.js';

export type SwipeListProps = ComponentPropsWithRef<'ul'> & {
  /** `round` makes the actions round buttons without words. */
  shape?: 'round' | undefined;
  /** The name of the buttons of a row. `{name}` is the title of its item. */
  actionsLabel?: string | undefined;
};

/** Rows that can be pulled aside to show what can be done with them. Put a `SwipeListItem` in it for each. */
export function SwipeList({ shape, actionsLabel, ref, ...props }: SwipeListProps) {
  const root = useBehavior<HTMLUListElement>(swipeListBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <ul
      role="list"
      {...props}
      ref={root}
      {...styleOptions({ shape, 'actions-label': actionsLabel })}
      data-fui="swipe-list"
    />
  );
}

export interface SwipeActionDetails {
  /** Pulled out to the end, or a press on its button or its tile. */
  reason: 'swipe' | 'press';
  /** Whether the row is meant to leave the list. */
  leaves: boolean;
}
export type SwipeListItemProps = Omit<ComponentPropsWithRef<'li'>, 'onSelect'> & {
  /**
   * Does what the action with this value says. For one that `leaves`, take the row out of your data.
   * Return a promise to let the row wait for it. The row comes back after `false`, which a promise
   * can answer too, after an error, and if it is still in your data.
   */
  onAction?:
    ((value: string, details: SwipeActionDetails) => void | boolean | Promise<unknown>) | undefined;
};

/** One row of a `SwipeList`, around an `Item` whose `actions` are `SwipeAction`s. */
export function SwipeListItem({ onAction, ref, ...props }: SwipeListItemProps) {
  const root = useRef<HTMLLIElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  useEvents(root, {
    'fui:swipe-action': (event: HTMLElementEventMap['fui:swipe-action']) => {
      const { value, reason, leaves, waitUntil } = event.detail;
      // What a handler throws is reported, and then the row stays as well.
      let answer: unknown = false;
      atOnce(() => void (answer = onAction?.(value, { reason, leaves })));
      if (answer === false) event.preventDefault();
      else if (typeof (answer as Promise<unknown> | undefined)?.then === 'function')
        waitUntil(Promise.resolve(answer));
    },
  });
  return <li {...props} ref={root} />;
}

export type SwipeActionProps = Omit<
  ComponentPropsWithRef<'button'>,
  'type' | 'value' | 'children' | 'onClick'
> & {
  /** What `onAction` of the row gets. */
  value: string;
  /** The name of the button, and the word on its tile. */
  label: string;
  icon: ReactNode;
  /** The side of the row that it is on. The outermost one of a side is the one that a far pull does. */
  side?: 'start' | 'end' | undefined;
  /** What the color of its tile means. */
  tone?: Tone | undefined;
  /** The row leaves the list with it. */
  leaves?: boolean | undefined;
  size?: ComponentSize | undefined;
};

/** One thing to do with a row, in the `actions` of its `Item`. */
export function SwipeAction({
  label,
  icon,
  side,
  tone,
  leaves,
  size = 'sm',
  ...props
}: SwipeActionProps) {
  return (
    <button
      aria-label={label}
      {...props}
      {...styleOptions({
        side,
        tone,
        leaves,
        size,
        label: props['aria-label'] && label,
        appearance: 'ghost',
        'icon-only': true,
      })}
      type="button"
      data-fui="button"
    >
      {icon}
    </button>
  );
}
