'use client';
import {
  useImperativeHandle,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { holdButtonBehaviors } from 'formafui/behaviors';
import { ButtonRoot } from '../button-root.js';
import type { Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';
import { styleOptions } from './options.js';

export type HoldButtonProps = ComponentPropsWithRef<'button'> & {
  size?: ComponentSize | undefined;
  /** What the color means. Use `danger` for what cannot be undone. */
  tone?: 'neutral' | Tone | undefined;
  /** `solid` is for the main action of a page. */
  appearance?: 'soft' | 'solid' | undefined;
  /** `round` puts the icon in a ring that closes, and the words below it. */
  shape?: 'round' | undefined;
  /** Before the words, or in the ring. */
  icon?: ReactNode;
  /** A small round button for one icon. Give it an `aria-label`. */
  iconOnly?: boolean | undefined;
  /** Fill the width of the parent. */
  fullWidth?: boolean | undefined;
  /** How long to hold, in milliseconds. `1000` is the default. */
  duration?: number | undefined;
  /** It is still working. Without this prop it does so by itself while a promise of `onClick` runs. */
  loading?: boolean | undefined;
  /**
   * Fill up and show a tick when it went well: after the promise of `onClick`, or at once where there
   * is none. `stay` keeps it until you take the value away.
   */
  doneTick?: boolean | 'stay' | undefined;
  /** While it is held. */
  holdingLabel?: string | undefined;
  /** After a short press, which a second one confirms. */
  againLabel?: string | undefined;
  /** With the tick. */
  doneLabel?: string | undefined;
  /**
   * `fill` is what comes in over the `plate`, with the same words again. The `ring` is there where it
   * is round, and a `line` for the words of each state.
   */
  parts?:
    Parts<{ plate: 'span'; ring: 'svg'; words: 'span'; line: 'span'; fill: 'span' }> | undefined;
};

/** A button that has to be held, for what cannot be undone. `onClick` runs at the end of it. */
export function HoldButton({
  size,
  tone,
  appearance,
  shape,
  icon,
  iconOnly,
  fullWidth,
  duration,
  loading,
  doneTick,
  holdingLabel,
  againLabel,
  doneLabel,
  parts,
  type = 'button',
  onClick,
  ref,
  children,
  ...props
}: HoldButtonProps) {
  const say = useWords('hold-button');
  const root = useBehavior<HTMLButtonElement>(holdButtonBehaviors);
  useImperativeHandle(ref, () => root.current!, [root]);
  function press(event: MouseEvent<HTMLButtonElement>) {
    // React starts a late part of the page for the press on it, and nobody has asked for more yet.
    if (!event.currentTarget.dataset.state) {
      event.preventDefault();
      return event.stopPropagation();
    }
    const work = onClick?.(event) as unknown;
    // Its tick comes when this is over, also where `loading` says that nothing is busy.
    if (loading !== undefined || typeof (work as Promise<unknown> | undefined)?.then === 'function')
      Object.assign(event.nativeEvent, { waits: true });
    return work as void;
  }
  const isRound = shape === 'round' || iconOnly;
  const ready = (
    <>
      {!isRound && icon}
      {!iconOnly && children}
    </>
  );
  const lines = {
    ready,
    holding: holdingLabel ?? say('holdingLabel'),
    again: againLabel ?? say('againLabel'),
    done: doneLabel ?? say('doneLabel'),
  };
  const words = (
    <span {...parts?.words} data-part="words">
      {Object.entries(lines).map(([state, line]) => (
        <span {...parts?.line} key={state} data-part="line" data-when={state}>
          {line}
        </span>
      ))}
    </span>
  );
  return (
    <ButtonRoot
      {...props}
      {...styleOptions({
        size,
        tone,
        appearance,
        shape,
        duration,
        'icon-only': iconOnly,
        'full-width': fullWidth,
        'done-tick': doneTick,
        'done-label': doneLabel,
      })}
      data-fui="hold-button"
      ref={root}
      type={type}
      onClick={press}
      loading={loading}
      doneTick={Boolean(doneTick)}
    >
      <span {...parts?.plate} data-part="plate" aria-hidden="true">
        {isRound && (icon ?? (iconOnly && children))}
      </span>
      <svg {...parts?.ring} data-part="ring" aria-hidden="true">
        <circle />
        <circle pathLength="100" />
      </svg>
      {words}
      <span {...parts?.fill} data-part="fill" aria-hidden="true">
        {words}
      </span>
    </ButtonRoot>
  );
}
