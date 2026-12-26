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
type Say = (word: string) => string;
/** The value of a native date or time field, with the year first and a space before the time. */
export function isoText(value: unknown): string;
/** One day or two in the words of a language, or with `iso` in figures. */
export function daysText(
  values: readonly string[],
  locale: string | undefined,
  iso: boolean,
): string;
/** What stands in an empty field that shows the year first. */
export function lettersOf(type: string, step: unknown, say: Say): string;
/** What stands in an empty field that reads one day or two in words. */
export function exampleOf(
  count: number,
  locale: string | undefined,
  iso: boolean,
  say: Say,
): string;
/** The `size` of that field, in a language with long dates. */
export function sizeOf(count: number, locale: string | undefined, iso: boolean): number | undefined;
