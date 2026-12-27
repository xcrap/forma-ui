import { localeOf } from '../locale.js';
import { partsOf, roll } from '../roll.js';

/** What says how a value is written. A change of one of them writes it again. */
const looks = ['style', 'currency', 'unit', 'notation', 'digits', 'sign', 'format', 'locale'];

/** The text of a value, in the language of the page. */
function written(root: HTMLDataElement) {
  const { style, currency, unit, notation, digits, sign, format = '{}' } = root.dataset;
  const value = Number(root.value);
  if (Number.isNaN(value)) return root.value;
  const decimals = digits ? Number(digits) : undefined;
  let numbers: Intl.NumberFormat;
  try {
    numbers = new Intl.NumberFormat(localeOf(root), {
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
    numbers = new Intl.NumberFormat(localeOf(root));
  }
  return numbers.format(value).replace('-', '\u2212');
}

const emphasis = 'data-emphasis';
// The currency and the cents step back. A highlight, so the amount stays one text for whoever reads
// or copies it.
const highlights = globalThis.CSS?.highlights;
const quiet = highlights && new Highlight();
// Where the system has its own colors, every highlight looks like selected text.
const forced = highlights && matchMedia('(forced-colors: active)');
const name = () =>
  forced.matches ? highlights.delete('fui-quiet') : highlights.set('fui-quiet', quiet);
if (highlights) {
  name();
  forced.addEventListener('change', name);
}

/** Follows the page: a new `value` is written here, and a new text rolls in. */
export function enhanceRolling(root: HTMLElement) {
  const isLine = root.dataset.fui === 'rolling-text';
  const valueOf = () => (isLine ? null : root.getAttribute('value'));
  let text = root.textContent!;
  let value = valueOf();
  let stop = () => {};
  let ranges: Range[] = [];

  function shade() {
    for (const range of ranges.splice(0)) quiet.delete(range);
    const node = root.firstChild as Text;
    // On its way the stage shows them. When that has left, this is asked again.
    if (!quiet || !root.matches('[data-emphasis="whole"]:not([data-rolling])')) return;
    if (node?.data !== text) return;
    for (const { key, text: piece, at } of partsOf(text, localeOf(root))) {
      if (/^[isw]/.test(key)) continue;
      const range = root.ownerDocument.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + piece.length);
      quiet.add(range);
      ranges.push(range);
    }
  }
  function follow(records: MutationRecord[]) {
    const from = text;
    const last = value;
    value = valueOf();
    text = root.textContent!;
    const isOwn = text !== from;
    // Not for a text that only changed its looks.
    const isAsked = records.some(
      ({ attributeName }) => attributeName && attributeName !== emphasis,
    );
    if (!isOwn && isAsked && value !== null) text = written(root as HTMLDataElement);
    if (text !== from) {
      const { direction } = root.dataset;
      const falls = Number(value) < Number(last);
      stop = roll(root, text, {
        from: isOwn ? from : undefined,
        direction: (direction ?? (value && last ? (falls ? 'down' : 'up') : undefined)) as 'up',
        whole: isLine,
        // The same value in another language or currency has not changed.
        atOnce: isAsked && value === last,
      });
    }
    shade();
  }
  const observer = new MutationObserver(follow);
  observer.observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['value', emphasis, ...looks.map((name) => 'data-' + name)],
  });
  // A page that was saved on the way brings the mark, and no stage.
  delete root.dataset.rolling;
  // The page can have changed the value before this script was there.
  if (value !== null && (!text || looks.some((name) => name in root.dataset))) {
    text = written(root as HTMLDataElement);
    if (text !== root.textContent) root.textContent = text;
  }
  shade();
  return () => {
    observer.disconnect();
    stop();
    ranges.forEach((range) => quiet.delete(range));
  };
}
