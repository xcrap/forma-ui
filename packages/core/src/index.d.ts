/** Enhance every component under a root. To load only some of them, see `@forma-ui/core/behaviors`. */
export function enhance(root?: Document | Element | ShadowRoot): () => void;
/**
 * Resolves when every component on the page has started. The large ones, such as charts and
 * calendars, load with the first of their kind, so they start a moment after `enhance()`.
 */
export function whenReady(): Promise<void>;

export {
  notify,
  type NotifyHandle,
  type NotifyOptions,
  type NotifyOutcome,
  type NotifyPromiseOptions,
  type NotifyTone,
} from './toast.js';
export {
  clearProblem,
  reportProblems,
  showProblem,
  standFor,
  type ProblemOptions,
  type ValidatedControl,
} from './validation.js';
export { setWords, type Word, type WordForms, type WordList } from './words.js';
