import type { FormaEventMap } from '../../src/events.js';

export type Detail<Name extends keyof FormaEventMap> = FormaEventMap[Name]['detail'];

/** The form that submitted and the control whose form* attributes override its own. */
export type Submitter = HTMLInputElement | HTMLButtonElement;
export type Submission = SubmitEvent & {
  target: HTMLFormElement;
  submitter: Submitter | null;
};
