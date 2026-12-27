import { textOf } from '../number-text.js';

/** What a dial says: its number, the numbers of its scale, and how its number counts. */
export function dialText(
  numbers: Intl.NumberFormat,
  { value, min, max }: { value: number; min: number; max: number },
  parts = 0,
) {
  const { locale, ...options } = numbers.resolvedOptions();
  const also = (more: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, { ...options, ...more } as Intl.NumberFormatOptions);
  // It keeps the decimals of the value that it goes to.
  const decimals = numbers.formatToParts(value).find(({ type }) => type === 'fraction');
  const places = decimals?.value.length ?? 0;
  const counting = also({ minimumFractionDigits: places, maximumFractionDigits: places });
  const count = (at: number) => textOf(counting, at);
  const short = parts ? also({ trailingZeroDisplay: 'stripIfInteger' }) : numbers;
  return {
    text: textOf(numbers, value),
    count,
    /** The numbers of the scale, from one end to the other. */
    marks: Array.from({ length: parts && parts + 1 }, (_, i) =>
      textOf(short, min + (i / parts) * (max - min)),
    ),
    /** The longest number there can be. */
    chars: Math.max(2, count(min).length, count(max).length),
  };
}
