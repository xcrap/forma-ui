import type { ComponentPropsWithRef } from 'react';

type Range = Pick<ComponentPropsWithRef<'input'>, 'min' | 'max' | 'step'>;

/** The numbers of a range as its script writes them, for a page that comes from a server. */
export function numbersOf(
  { min = 0, max = 100, step: given = 1 }: Range,
  language: string | undefined,
) {
  // Without steps of its own, it shows about a hundredth of the way.
  const step =
    given === 'any'
      ? 10 ** Math.floor(Math.log10((Number(max) - Number(min)) / 100))
      : Number(given);
  const places = Math.max(...[step, min].map((one) => String(one).split('.')[1]?.length ?? 0));
  const write = (value: number, isFull = false) =>
    new Intl.NumberFormat(language, {
      minimumFractionDigits: isFull ? places : 0,
      maximumFractionDigits: places,
    })
      .format(value)
      .replace('-', '\u2212');
  return { step, write };
}
