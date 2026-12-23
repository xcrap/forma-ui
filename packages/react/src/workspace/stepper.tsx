import type { ComponentPropsWithRef, ReactNode } from 'react';
import { styleOptions } from '../essentials/options.js';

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
}

export type StepperProps = Omit<ComponentPropsWithRef<'ol'>, 'children'> & {
  label: string;
  steps: readonly StepperStep[];
  /** The `value` of the step on screen. Steps before it count as complete. */
  current?: string;
  /** Marks every step as complete, once the task is done. */
  complete?: boolean;
  orientation?: 'horizontal' | 'vertical';
  /** Turns every step that has been reached into a button. */
  onStepSelect?: (value: string) => void;
  /** Hidden words that give assistive technology the state of a step. */
  stateLabels?: Partial<Record<StepState, string>>;
};

const words: Record<StepState, string> = {
  complete: 'Completed',
  current: 'In progress',
  upcoming: 'Not started',
  error: 'Needs attention',
};

export function Stepper({
  label,
  steps,
  current,
  complete,
  orientation,
  onStepSelect,
  stateLabels,
  ...props
}: StepperProps) {
  const position = steps.findIndex((step) => step.value === current);
  return (
    <ol {...props} {...styleOptions({ orientation })} data-ui="stepper" aria-label={label}>
      {steps.map((step, index) => {
        const here = index === position;
        const state =
          step.state ?? (complete || index < position ? 'complete' : here ? 'current' : 'upcoming');
        const inner = (
          <>
            <span data-part="marker" aria-hidden="true" />
            <span data-part="text">
              <span data-part="label">{step.label}</span>
              <span data-part="state">{stateLabels?.[state] ?? words[state]}</span>
              {step.description != null && <small>{step.description}</small>}
            </span>
          </>
        );
        const shared = { 'data-part': 'step', 'aria-current': here ? 'step' : undefined } as const;
        return (
          <li key={step.value} data-state={state}>
            {step.href ? (
              <a {...shared} href={step.href}>
                {inner}
              </a>
            ) : onStepSelect && (step.selectable ?? state !== 'upcoming') ? (
              <button {...shared} type="button" onClick={() => onStepSelect(step.value)}>
                {inner}
              </button>
            ) : (
              <div {...shared}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
