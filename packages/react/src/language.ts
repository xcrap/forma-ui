'use client';
import { createContext, useContext } from 'react';
import type { WordLists } from 'formafui/words';

/** How date and time fields write a date: 2026-08-30, or the way the visitor's system does. */
export type DateFormat = 'iso' | 'system';

/** Filled by `<Words>`: its language, and its words with those of the ones around it. */
export const Language = createContext<{
  lang?: string | undefined;
  lists: WordLists;
  dateFormat?: DateFormat | undefined;
}>({ lists: [] });

/** Another object for another language, or for other words. */
export const useLanguage = () => useContext(Language);

/** Writes a number for a sentence: 3.7 is 3,7 where the words around it are Portuguese. */
export function useNumber() {
  const { lang } = useLanguage();
  const options = { maximumFractionDigits: 20, useGrouping: false };
  let numbers: Intl.NumberFormat;
  try {
    numbers = new Intl.NumberFormat(lang?.replaceAll('_', '-') || 'en', options);
  } catch {
    numbers = new Intl.NumberFormat('en', options);
  }
  return (value: number) => numbers.format(value);
}
