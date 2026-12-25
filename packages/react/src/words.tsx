'use client';
import { useInsertionEffect, useMemo, type ReactNode } from 'react';
import { lendWords, wordFor, type WordList, type WordValues } from 'formafui/words';
import { Language, useLanguage } from './language.js';

export type WordsProps = {
  /** The language of the page, as in `<html lang>`. */
  lang: string;
  /** Words for that language, in place of the English ones. Plain data, so a server can send it. */
  words?: WordList | undefined;
  children: ReactNode;
};

/** Says which language the components inside speak. Parts that a script makes follow `lang` in the page. */
export function Words({ lang, words, children }: WordsProps) {
  const around = useLanguage();
  // By what they say, because a page can write the list anew in every render.
  const said = JSON.stringify(words);
  const language = useMemo(
    () => ({ lang, lists: words ? [[lang, words] as const, ...around.lists] : around.lists }),
    [lang, said, around],
  );
  // On a server this would be one list for the pages of everybody. Here it is there before any
  // component starts.
  useInsertionEffect(() => (words ? lendWords(lang, words) : undefined), [lang, said]);
  return <Language value={language}>{children}</Language>;
}

/** The built-in words of one component, by the name it has in `data-fui`. */
export function useWords(component: string) {
  const { lang, lists } = useLanguage();
  return (name: string, values?: WordValues) => wordFor(component, name, values, lang, lists) ?? '';
}
