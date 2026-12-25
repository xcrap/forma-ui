'use client';
import { createContext, useContext } from 'react';
import type { WordLists } from 'formafui/words';

/** Filled by `<Words>`: its language, and its words with those of the ones around it. */
export const Language = createContext<{ lang?: string | undefined; lists: WordLists }>({
  lists: [],
});

/** Another object for another language, or for other words. */
export const useLanguage = () => useContext(Language);
