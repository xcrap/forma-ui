'use client';
import type { ComponentPropsWithRef, ElementType, ReactNode } from 'react';
import { styleOptions } from '../essentials/options.js';
import { join, type PartProps, type Parts } from '../parts.js';
import type { ComponentSize, Tone } from '../primitives.js';
import { useWords } from '../words.js';

export type StepState = 'complete' | 'current' | 'upcoming' | 'error';

export interface StepperStep {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  /** Overrides the state that follows from the position of `current`. */
  state?: StepState;
  /** Makes the step a link. */
  href?: string;
  /** Whether `onStepSelect` can pick this step. By default all but the upcoming ones. */
  selectable?: boolean;
  /** What belongs to the step, such as its fields. It shows in the vertical orientation. */
  content?: ReactNode;
  /** Attributes for this step alone, such as `data-testid`. */
  props?: PartProps<'button'>;
}

export type StepperProps = Omit<ComponentPropsWithRef<'ol'>, 'children'> & {
  label: string;
  steps: readonly StepperStep[];
  /** The `value` of the step on screen. Steps before it count as complete. */
  current?: string;
  /** Marks every step as complete, once the task is done. */
  complete?: boolean;
  orientation?: 'horizontal' | 'vertical';
  size?: ComponentSize;
  /** The color of what is done. */
  tone?: Tone;
  /** Turns every step that has been reached into a button. */
  onStepSelect?: (value: string) => void;
  /** Hidden words that give assistive technology the state of a step. */
  stateLabels?: Partial<Record<StepState, string>>;
  /** The link component of your router. */
  linkAs?: ElementType;
  /** `step` is the link, the button or the plain row of every step. */
  parts?: Parts<{
    step: 'button';
    marker: 'span';
    text: 'span';
    label: 'span';
    state: 'span';
    description: 'small';
    content: 'div';
  }>;
};

export function Stepper({
  label,
  steps,
  current,
  complete,
  orientation,
  size,
  tone,
  onStepSelect,
  stateLabels,
  linkAs: Link = 'a',
  parts,
  ...props
}: StepperProps) {
  const word = useWords('stepper');
  const position = steps.findIndex((step) => step.value === current);
  return (
    <ol
      role="list"
      {...props}
      {...styleOptions({ orientation, size, tone })}
      data-fui="stepper"
      aria-label={label}
    >
      {steps.map((step, index) => {
        const here = index === position;
        const state =
          step.state ?? (complete || index < position ? 'complete' : here ? 'current' : 'upcoming');
        const inner = (
          <>
            <span {...parts?.marker} data-part="marker" aria-hidden="true" />
            <span {...parts?.text} data-part="text">
              <span {...parts?.label} data-part="label">
                {step.label}
              </span>
              <span {...parts?.state} data-part="state">
                {stateLabels?.[state] ?? word(state + 'Label')}
              </span>
              {step.description != null && (
                <small {...parts?.description}>{step.description}</small>
              )}
            </span>
          </>
        );
        const own = join(parts?.step, step.props);
        const shared = { 'data-part': 'step', 'aria-current': here ? 'step' : undefined } as const;
        return (
          <li key={step.value} data-state={state}>
            {step.href ? (
              <Link {...own} {...shared} href={step.href}>
                {inner}
              </Link>
            ) : onStepSelect && (step.selectable ?? state !== 'upcoming') ? (
              <button
                {...join(own, { onClick: () => onStepSelect(step.value) })}
                {...shared}
                type="button"
              >
                {inner}
              </button>
            ) : (
              <div {...(own as PartProps<'div'>)} {...shared}>
                {inner}
              </div>
            )}
            {step.content != null && (
              <div {...parts?.content} data-part="content">
                {step.content}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
