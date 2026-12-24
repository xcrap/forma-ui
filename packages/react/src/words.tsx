'use client';
import { createContext, useContext, type ReactNode } from 'react';
import { setWords, wordFor, type WordList, type WordValues } from '@forma-ui/core/words';

const Language = createContext<string | undefined>(undefined);

export type WordsProps = {
  /** The language of the page, as in `<html lang>`. */
  lang: string;
  /** Words for that language, in place of the English ones. Plain data, so a server can send it. */
  words?: WordList;
  children: ReactNode;
};

/** Says which language the components inside speak. Parts that a script makes follow `lang` in the page. */
export function Words({ lang, words, children }: WordsProps) {
  if (words) setWords(lang, words);
  return <Language value={lang}>{children}</Language>;
}

/** The built-in words of one component, by the name it has in `data-fui`. */
export function useWords(component: string) {
  const language = useContext(Language);
  return (name: string, values?: WordValues) => wordFor(component, name, values, language) ?? '';
}
