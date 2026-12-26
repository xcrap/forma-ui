'use client';
import { useInsertionEffect, useMemo, type ReactNode } from 'react';
import { lendWords, wordFor, type WordList, type WordValues } from 'formafui/words';
import { Language, useLanguage, type DateFormat } from './language.js';

export type WordsProps = {
  /** The language of the page, as in `<html lang>`. Without it, the one around stays. */
  lang?: string | undefined;
  /** Words for that language, in place of the English ones. Plain data, so a server can send it. */
  words?: WordList | undefined;
  /** How the date and time fields inside write a date: `iso` for 2026-08-30 and 24 hours. */
  dateFormat?: DateFormat | undefined;
  children: ReactNode;
};

/** Says which language the components inside speak. Parts that a script makes follow `lang` in the page. */
export function Words({ lang: own, words, dateFormat, children }: WordsProps) {
  const around = useLanguage();
  const lang = own ?? around.lang ?? (words && 'en');
  // By what they say, because a page can write the list anew in every render.
  const said = JSON.stringify(words);
  const language = useMemo(
    () => ({
      lang,
      lists: words && lang ? [[lang, words] as const, ...around.lists] : around.lists,
      dateFormat: dateFormat ?? around.dateFormat,
    }),
    [lang, said, dateFormat, around],
  );
  // On a server this would be one list for the pages of everybody. Here it is there before any
  // component starts.
  useInsertionEffect(() => (words && lang ? lendWords(lang, words) : undefined), [lang, said]);
  return <Language value={language}>{children}</Language>;
}

/** The built-in words of one component, by the name it has in `data-fui`. */
export function useWords(component: string) {
  const { lang, lists } = useLanguage();
  return (name: string, values?: WordValues) => wordFor(component, name, values, lang, lists) ?? '';
}
