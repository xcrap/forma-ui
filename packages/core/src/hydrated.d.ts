import type { BehaviorList } from './enhance.js';

/**
 * As `enhanceWith()`, below an element that React has rendered. A part that React has yet to
 * hydrate, as in a `<Suspense>`, stays as the server has sent it until then.
 */
export function enhanceHydrated(behaviors: BehaviorList, root: Element): () => void;

/** Whether an element is in such a part. Nobody writes into it before React has taken it over. */
export function isLate(node: Node): boolean;

/** Several short values in one text, with commas between them, as a field for tags holds them. */
export function joinTags(values: readonly string[]): string;
export function splitTags(text: string): string[];
