/** Forms of a word by number, in the categories of Intl.PluralRules. */
export interface WordForms {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}
/** `{name}` and other names between braces are filled in by the component. */
export type Word = string | WordForms;
/** Words by name, or by component and name: `{ clearLabel: '…', dialog: { closeLabel: '…' } }`. */
export type WordList = { readonly [name: string]: Word | { readonly [name: string]: Word } };
export type WordValues = Record<string, string | number>;

/** Every built-in word, as a list to translate. */
export const english: WordList;
/** Replace words everywhere. Call it before `enhance()` and before React renders. */
export function setWords(words: WordList): void;
/** Replace words where the page is in one language, by the closest `lang`. */
export function setWords(language: string, words: WordList): void;
/** One word of a component, by its `data-fui` name. */
export function wordFor(
  component: string,
  name: string,
  values?: WordValues,
  language?: string,
): string | undefined;
