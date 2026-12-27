import { localeOf } from './locale.js';

/** What says how a value is written. A change of one of them writes it again. */
export const numberLooks = [
  'data-style',
  'data-currency',
  'data-unit',
  'data-notation',
  'data-digits',
  'data-sign',
  'data-format',
  'data-locale',
];

/** How an element wants its numbers, in the language of the page. */
export function numbersOf(root: HTMLElement) {
  const { style, currency, unit, notation, digits, sign, format = '{}' } = root.dataset;
  const decimals = digits ? Number(digits) : undefined;
  try {
    return new Intl.NumberFormat(localeOf(root), {
      style: style ?? (currency ? 'currency' : unit && 'unit'),
      currency,
      unit,
      notation,
      signDisplay: sign,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      ...JSON.parse(format),
    } as Intl.NumberFormatOptions);
  } catch (error) {
    reportError(error);
    return new Intl.NumberFormat(localeOf(root));
  }
}

/** A number with the sign that stands as high as its digits. The hyphen of a word stays. */
export const textOf = (numbers: Intl.NumberFormat, value: number) =>
  numbers.format(value).replace(/(\p{L}-\p{L})|-/u, (_, word?: string) => word ?? '\u2212');
