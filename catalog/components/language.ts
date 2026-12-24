import { useSyncExternalStore } from 'react';

/** The version of the examples that the reader chose. It holds for every page, and next time too. */
export type Language = 'html' | 'tailwind' | 'react';
const key = 'forma-docs-language';
const listeners = new Set<() => void>();
let current: Language = 'tailwind';
try {
  const saved = localStorage.getItem(key);
  if (saved === 'react' || saved === 'html') current = saved;
} catch {
  // Storage can be turned off. The choice then lasts as long as the page.
}

export function saveLanguage(language: Language) {
  current = language;
  try {
    localStorage.setItem(key, language);
  } catch {
    // As above.
  }
  for (const listener of listeners) listener();
}
export const currentLanguage = () => current;
export const useLanguage = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
