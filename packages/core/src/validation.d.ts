export type ValidatedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface ProblemOptions {
  /** Other words than the ones of the page or the browser. */
  message?: string;
  /** The element that holds the message. The default is the field around the control. */
  within?: Element;
  /** Move focus to the control. On by default. */
  focus?: boolean;
}

/** Show what is wrong with a control, under the control. Returns the words shown. */
export function showProblem(control: ValidatedControl, options?: ProblemOptions): string;
/** Take the message of a control away before it is valid. */
export function clearProblem(control: ValidatedControl): void;
/** In place of `form.reportValidity()`: shows every problem and moves focus to the first one. */
export function reportProblems(scope: HTMLFormElement | HTMLFieldSetElement | Element): boolean;
/** Name the element a person sees and focuses when the native control is hidden. */
export function standFor(control: ValidatedControl, visible: HTMLElement): () => void;
