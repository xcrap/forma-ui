import type { FormaEventMap, OpenReason } from '../../src/events.js';

export type Detail<Name extends keyof FormaEventMap> = FormaEventMap[Name]['detail'];

/** The form that submitted and the control whose form* attributes override its own. */
export type Submitter = HTMLInputElement | HTMLButtonElement;
export type Submission = SubmitEvent & {
  target: HTMLFormElement;
  submitter: Submitter | null;
};

export type { OpenReason, ContextAbout, PlannerChange, PlannerEvent } from '../../src/events.js';

export type FlyoutReason = OpenReason | 'dismiss' | 'selection';

export type Listen = <K extends string>(
  node: EventTarget,
  type: K,
  handler: (event: K extends keyof HTMLElementEventMap ? HTMLElementEventMap[K] : Event) => void,
  options?: AddEventListenerOptions,
) => void;

/** Commands sent by framework bindings to their native controls. */
declare global {
  interface HTMLElementEventMap {
    'fui:set-sizes': CustomEvent<{ sizes: number[] }>;
    'fui:set-slide': CustomEvent<{ index: number; instant?: boolean; still?: boolean }>;
    'fui:set-view': CustomEvent<{ index: number | null; reason?: OpenReason; instant?: boolean }>;
  }
}
