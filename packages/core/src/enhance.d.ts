/** A selector and the function that mounts matching elements. It returns the cleanup. */
export type Behavior = readonly [selector: string, mount: (element: never) => () => void];
export type BehaviorList = readonly Behavior[];

/** Enhance current and future components under a root with only the behaviors listed. */
export function enhanceWith(
  behaviors: BehaviorList,
  root?: Document | Element | ShadowRoot,
): () => void;
