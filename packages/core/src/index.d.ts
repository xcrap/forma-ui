/** Enhance every component under a root. To load only some of them, see `@forma-ui/core/behaviors`. */
export function enhance(root?: Document | Element | ShadowRoot): () => void;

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
