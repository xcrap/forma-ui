import type { ContextAbout } from './events.js';

/** Enhance every component under a root. To load only some of them, see `formafui/behaviors`. */
export function enhance(root?: Document | Element | ShadowRoot): () => void;
/**
 * Resolves when every component on the page has started. The large ones, such as charts and
 * calendars, load with the first of their kind, so they start a moment after `enhance()`. While the
 * page loads, those in a closed dialog or a hidden part come last. With a root, such as the main
 * part of the page, what is still closed or hidden in it is not waited for.
 */
export function whenReady(root?: Node): Promise<void>;
/**
 * Fetches the code of the components in a piece of HTML that is not on the page yet, such as the
 * content of a template or an answer from a server. Added after that, they start before the page
 * paints them.
 */
export function prepare(root?: Document | DocumentFragment | Element): Promise<void>;

/**
 * What a context menu is open on, from the moment it asks to open until it has closed: the element
 * that was pressed or had the focus, and the value of the nearest `data-context-value` around it.
 */
export function contextOf(menu: Element): ContextAbout | undefined;

export type { ContextAbout, FormaEventMap, OpenReason } from './events.js';
export { copyText } from './copy.js';
export {
  notify,
  type NotifyAction,
  type NotifyDismissReason,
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
