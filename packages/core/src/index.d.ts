/** Enhance every component under a root. To load only some of them, see `@forma-ui/core/behaviors`. */
export function enhance(root?: Document | Element | ShadowRoot): () => void;
/**
 * Resolves when every component on the page has started. The large ones, such as charts and
 * calendars, load with the first of their kind, so they start a moment after `enhance()`.
 */
export function whenReady(): Promise<void>;
/**
 * Fetches the code of the components in a piece of HTML that is not on the page yet, such as the
 * content of a template or an answer from a server. Added after that, they start before the page
 * paints them.
 */
export function prepare(root?: Document | DocumentFragment | Element): Promise<void>;

export type { FormaEventMap, OpenReason } from './events.js';
export {
  notify,
  type NotifyAction,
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
