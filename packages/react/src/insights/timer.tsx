'use client';
import { timerBehaviors } from 'formafui/behaviors';
import { startsWithOne, timerFace, timerMarks } from 'formafui/hydrated';
import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
  type Ref,
} from 'react';
import type { ComponentSize } from '../primitives.js';
import type { Parts } from '../parts.js';
import { styleOptions } from '../essentials/options.js';
import { useBehavior } from '../use-behavior.js';
import { useWords } from '../words.js';

export type TimerProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'ref'> & {
  ref?: Ref<HTMLElement> | undefined;
  /**
   * How long it is, in seconds. When it changes, what is over stays over, so 60 more is one more
   * minute that is left. For a fresh timer give it another `key`.
   */
  duration: number;
  /** The seconds that are left when it starts, if some are over already. */
  left?: number | undefined;
  /** Decide yourself whether it runs. Every request to change it arrives in `onRunningChange`. */
  running?: boolean | undefined;
  /** Start at once, and let the component keep its own state. */
  defaultRunning?: boolean | undefined;
  /** Called when it starts, waits or ends, or asks to when `running` is set. */
  onRunningChange?: ((running: boolean) => void) | undefined;
  /** Called once, when the time is up. */
  onDone?: (() => void) | undefined;
  /** `up` shows the time since the start, and fills the ring. */
  count?: 'down' | 'up' | undefined;
  face?: 'ticks' | 'dots' | 'line' | undefined;
  size?: ComponentSize | undefined;
  /** `inline` is as large as the text around it. It shows neither the label nor the note. */
  layout?: 'inline' | undefined;
  /** What it is for. It stands above the time, and screen readers say it first. */
  label?: ReactNode;
  /** The line below the time. Without one it says the whole length, and with `null` nothing. */
  note?: ReactNode;
  parts?: Parts<{ label: 'span'; time: 'time'; note: 'span' }> | undefined;
};

const marks = (name: string) => (
  <svg data-part={name} viewBox="-50 -50 100 100">
    <path data-part="marks" d={timerMarks} />
  </svg>
);

/** Counts a time down, or up. */
export function Timer({
  duration,
  left,
  running,
  defaultRunning = false,
  onRunningChange,
  onDone,
  count,
  face,
  size,
  layout,
  label,
  note,
  parts,
  ref,
  ...props
}: TimerProps) {
  const isInline = layout === 'inline';
  const say = useWords('timer');
  const labelId = useId();
  const runs = useRef(running ?? defaultRunning);
  const isOver = useRef(false);
  const [round, recheck] = useReducer((count: number) => count + 1, 0);
  const root = useBehavior<HTMLElement>(timerBehaviors, {
    event: 'fui:timer-change',
    structure: layout,
    onEvent({ detail: { state } }) {
      const now = state === 'running';
      const wasOver = isOver.current;
      isOver.current = state === 'done';
      if (now !== runs.current) {
        runs.current = now;
        onRunningChange?.(now);
        // Put it back unless the parent agrees. One that has ended would start over for ever.
        if (!isOver.current) recheck();
      }
      if (isOver.current && !wasOver) onDone?.();
    },
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  const asked = useRef(running);
  useLayoutEffect(() => {
    // Effects can run again without a change. One that has ended would then start over.
    const isRepeat = isOver.current && running === asked.current;
    asked.current = running;
    if (running === undefined || running === runs.current || isRepeat) return;
    runs.current = running;
    root.current!.toggleAttribute('data-running', running);
  }, [root, running, round]);

  // Only the first look is from here. From then on the script writes the time and moves the ring,
  // and React leaves alone what it always says in the same way.
  const [first] = useState(() => ({
    ...timerFace({
      total: duration,
      left: left ?? duration,
      isRunning: runs.current,
      count,
      face,
      layout,
    }),
    isRunning: runs.current,
  }));
  const whole = timerFace({ total: duration, left: duration, isRunning: false }).text;
  const words = note === undefined ? say('ofLabel', { time: whole }) : note;
  // The same element for good: in another one it would start over when `layout` changes.
  const [Tag] = useState<ElementType>(isInline ? 'span' : 'div');
  return (
    <Tag
      role="timer"
      aria-labelledby={label != null && !isInline ? labelId : undefined}
      {...props}
      {...styleOptions({ duration, left, count: count === 'up' && count, size, layout })}
      {...styleOptions({ face: face === 'ticks' ? undefined : face })}
      {...styleOptions({ running: first.isRunning, last: first.isLast, long: first.isLong })}
      ref={root}
      data-fui="timer"
    >
      <span
        data-part="ring"
        aria-hidden="true"
        style={{ '--_timer-edge': first.edge } as CSSProperties}
      >
        {!isInline && (
          <>
            {marks('gone')}
            <span data-part="left">
              {marks('full')}
              <span data-part="wave">{marks('full')}</span>
            </span>
          </>
        )}
        <svg data-part="line">
          <circle data-part="rail" />
          <circle data-part="arc" pathLength={60} />
          {!isInline && (
            <>
              <circle data-part="closing" pathLength={60} />
              <line data-part="hand" x1="50%" x2="50%" y1="0" y2="50%" />
            </>
          )}
        </svg>
      </span>
      {label != null && !isInline && (
        <span {...parts?.label} data-part="label" id={labelId}>
          {label}
        </span>
      )}
      <time
        {...parts?.time}
        data-part="time"
        data-one={startsWithOne(first.text) ? '' : undefined}
        dateTime={`PT${first.value}S`}
      >
        {first.text}
      </time>
      {words != null && !isInline && (
        <span {...parts?.note} data-part="note">
          {words}
        </span>
      )}
    </Tag>
  );
}
