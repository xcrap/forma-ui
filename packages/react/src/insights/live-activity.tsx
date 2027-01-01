'use client';
import { liveActivityBehaviors } from 'formafui/behaviors';
import {
  useId,
  useImperativeHandle,
  type ComponentPropsWithRef,
  type ReactNode,
  type Ref,
} from 'react';
import type { Parts } from '../parts.js';
import type { Tone } from '../primitives.js';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';
import { useOpenState, type OpenStateProps } from '../use-open-state.js';

export type LiveActivityProps = Omit<ComponentPropsWithRef<'section'>, 'ref'> &
  OpenStateProps & {
    ref?: Ref<HTMLElement> | undefined;
    /** What screen readers call the region, such as "Going on". */
    label?: string | undefined;
    /**
     * Keeps it in sight at this edge while the page scrolls, without taking any room. Put it first
     * in its column for `top`, and last for `bottom`. Without it, it stands where you put it.
     */
    placement?: 'top' | 'bottom' | undefined;
  };

/** What is going on, in a small pill that grows into a panel. Put a `LiveActivityItem` in for each. */
export function LiveActivity({
  label,
  placement,
  open,
  defaultOpen,
  onOpenChange,
  ref,
  ...props
}: LiveActivityProps) {
  const root = useBehavior<HTMLElement>(liveActivityBehaviors);
  useOpenState(root, { open, defaultOpen, onOpenChange });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <section
      aria-label={label}
      {...props}
      {...styleOptions({ placement })}
      ref={root}
      data-fui="live-activity"
    />
  );
}

export type LiveActivityItemProps = Omit<ComponentPropsWithRef<'div'>, 'popover'> & {
  /** A ring, an avatar or an icon. It is all that is left of the one that stands beside. */
  leading?: ReactNode;
  /** What is going on. Screen readers say it when it begins, and when it changes. */
  label: ReactNode;
  /**
   * A figure that changes, such as the percentage or a Timer. Screen readers find it in the panel, and
   * do not say every change of it.
   */
  value?: ReactNode;
  /** What the panel says in place of the label. */
  heading?: ReactNode;
  /** A line below it in the panel. */
  note?: ReactNode;
  /** The buttons in the panel. */
  actions?: ReactNode;
  /** The panel, in place of the leading part, the label, the value and the note. */
  children?: ReactNode;
  /** The color of the leading part. `success` without one draws a tick. */
  tone?: Tone | undefined;
  /** Shows only while nothing else is going on, such as “Saved”. */
  rest?: boolean | undefined;
  parts?:
    | Parts<{
        pill: 'button';
        leading: 'span';
        label: 'span';
        value: 'span';
        panel: 'div';
        note: 'span';
        actions: 'div';
      }>
    | undefined;
};

/**
 * One thing that is going on. It has begun when it is there and is not `hidden`, and the newest one
 * speaks. Without a note, actions or children it has no panel, and is a line to read.
 */
export function LiveActivityItem({
  leading,
  label,
  value,
  heading = label,
  note,
  actions,
  children,
  tone,
  rest,
  parts,
  id,
  ...props
}: LiveActivityItemProps) {
  const ownId = useId();
  const panelId = id ?? ownId;
  const hasLeading = leading != null || tone === 'success';
  const hasPanel = children != null || note != null || actions != null;
  const face = (
    <>
      {hasLeading && (
        <span {...parts?.leading} data-part="leading" aria-hidden="true">
          {leading}
        </span>
      )}
      <span {...parts?.label} data-part="label">
        {label}
      </span>
      {value != null && (
        <span {...parts?.value} data-part="value" aria-hidden="true">
          {value}
        </span>
      )}
    </>
  );
  return (
    <div
      {...props}
      {...styleOptions({ tone, rest })}
      id={panelId}
      popover={hasPanel ? 'auto' : undefined}
      data-part="activity"
    >
      {hasPanel ? (
        <button {...parts?.pill} type="button" popoverTarget={panelId} data-part="pill">
          {face}
        </button>
      ) : (
        <span className={parts?.pill?.className} style={parts?.pill?.style} data-part="pill">
          {face}
        </span>
      )}
      {hasPanel && (
        <div {...parts?.panel} data-part="panel">
          {children ?? (
            <>
              {hasLeading && (
                <span {...parts?.leading} data-part="leading">
                  {leading}
                </span>
              )}
              <strong {...parts?.label} data-part="label">
                {heading}
              </strong>
              {value != null && (
                <span {...parts?.value} data-part="value">
                  {value}
                </span>
              )}
              {note != null && (
                <span {...parts?.note} data-part="note">
                  {note}
                </span>
              )}
            </>
          )}
          {actions != null && (
            <div {...parts?.actions} data-part="actions">
              {actions}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
