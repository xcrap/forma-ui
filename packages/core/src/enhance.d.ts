/**
 * A selector and the function that mounts matching elements. It returns the cleanup. The `parts` are
 * the elements inside that it holds on to, as selectors for the first match of each or as a function
 * that finds them: when a server replaces one of them, it mounts again.
 */
export type Behavior = readonly [
  selector: string,
  mount: (element: never) => () => void,
  parts?: readonly string[] | ((element: never) => Iterable<Element | null | undefined>),
];
export type BehaviorList = readonly Behavior[];

/** Enhance current and future components under a root with only the behaviors listed. */
export function enhanceWith(
  behaviors: BehaviorList,
  root?: Document | Element | ShadowRoot,
): () => void;
