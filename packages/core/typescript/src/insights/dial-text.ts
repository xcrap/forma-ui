import { textOf } from '../number-text.js';

/** What a dial says: its number, the numbers of its scale, and how its number counts. */
export function dialText(
  numbers: Intl.NumberFormat,
  { value, min, max }: { value: number; min: number; max: number },
  parts = 0,
) {
  const { locale, ...options } = numbers.resolvedOptions();
  const also = (more: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, {
      ...options,
      // On its way through zero there is no minus zero.
      signDisplay: options.signDisplay === 'auto' ? 'negative' : options.signDisplay,
      ...more,
    } as Intl.NumberFormatOptions);
  // It keeps the decimals of the value that it goes to.
  const decimals = numbers.formatToParts(value).find(({ type }) => type === 'fraction');
  const places = decimals?.value.length ?? 0;
  const counting = also({ minimumFractionDigits: places, maximumFractionDigits: places });
  const count = (at: number) => textOf(counting, at);
  const short = also({ trailingZeroDisplay: 'stripIfInteger' });
  // A third of 100 has no end, so what is between the two ends gets as many figures as it needs.
  const step = Math.abs(max - min) / parts;
  const isEven = !parts || Number(step.toFixed(3)) === Number(step.toFixed(9));
  const figures = Math.max(0, 1 - Math.floor(Math.log10(step)));
  const digits = Math.min(figures, options.maximumFractionDigits ?? 3);
  const between = isEven
    ? short
    : also({
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        trailingZeroDisplay: 'stripIfInteger',
      });
  const text = count(value);
  const marks = Array.from({ length: parts && parts + 1 }, (_, i) =>
    textOf(i % parts ? between : short, min + (i / parts) * (max - min)),
  );
  // A minus and a letter are wider than a digit.
  const room = (words: string) =>
    words.length + (words.match(/[-\u2212%\p{L}]/gu)?.length ?? 0) / 2;
  // Written short, a number between the two ends can be longer than both: 482K, from 0 to 1M.
  const middle = count(min + (max - min) * 0.4827);
  return {
    text,
    count,
    /** The numbers of the scale, from one end to the other. */
    marks,
    /** The longest number there can be. */
    chars: Math.max(2, ...[text, count(min), middle, count(max)].map(room)),
  };
}
