export function made<T extends Element>(part: T): T;
export function starting(promise: Promise<unknown>): void;
export function startWith<T>(
  element: Element,
  load: () => Promise<T>,
  signal: AbortSignal,
  begin: (code: T) => void,
): void;
export { enhanceWith, type BehaviorList } from '../../src/enhance.js';
