import type { Detail } from '../events.js';
import { localeOf } from '../locale.js';

/*
  What a native range says about itself, for the controls that are drawn around one: its limits as the
  browser reads them, its value in the language of the page, and the other words that a page has.
*/

export const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
export const isWhole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;
/** A limit as the browser reads it: one that is no number counts as if it was not there. */
const numberOf = (text: string, other: number) =>
  text.trim() && Number.isFinite(Number(text)) ? Number(text) : other;

/** The limits, the step, and how a number is written: as short as it can be, or with all decimals. */
export function scaleOf(root: HTMLElement, input: HTMLInputElement) {
  const min = numberOf(input.min, 0);
  const max = Math.max(numberOf(input.max, 100), min + 1e-6);
  // Without steps of its own, it shows about a hundredth of the way.
  let step = input.step === 'any' ? 10 ** Math.floor(Math.log10((max - min) / 100)) : 0;
  step ||= Math.max(0, numberOf(input.step, 1)) || 1;
  const places = Math.max(...[String(step), input.min].map((at) => at.split('.')[1]?.length ?? 0));
  const [short, full] = [0, places].map(
    (least) =>
      new Intl.NumberFormat(localeOf(root), {
        minimumFractionDigits: least,
        maximumFractionDigits: places,
      }),
  ) as [Intl.NumberFormat, Intl.NumberFormat];
  return {
    min,
    max,
    step,
    places,
    write: (value: number, isFull = false) =>
      (isFull ? full : short).format(value).replace('-', '\u2212'),
  };
}

/** A page that knows the value as a time or a price puts its own words in `detail.text`. */
export function say(root: HTMLElement, detail: Detail<'fui:format'>) {
  root.dispatchEvent(new CustomEvent('fui:format', { bubbles: true, detail }));
  return String(detail.text);
}

/**
 * The words that the page has written for the value it starts with. It may listen only later, and they
 * stay until then. A bare number is none: it is written here, in the language of the page.
 */
export function firstWords(input: HTMLInputElement, output: HTMLOutputElement | null) {
  const written = output?.textContent.trim() ?? '';
  const start = input.value === input.defaultValue ? input.valueAsNumber : NaN;
  const isOwn = /[^\p{Nd}\s.,'’+\-\u2212]/u.test(written);
  return (value: number) => (isOwn && value === start ? written : undefined);
}

/** About how wide a text is, in the size of its font. */
export const widthOf = (text: string) =>
  Array.from(text, (sign) =>
    /[\s.,:'’°]/.test(sign) ? 0.3 : /[\u2e80-\uffff]/.test(sign) ? 1 : 0.62,
  ).reduce((a, b) => a + b, 0);
