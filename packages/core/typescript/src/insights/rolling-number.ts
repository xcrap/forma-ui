import { numberLooks, numbersOf, textOf } from '../number-text.js';
import { quietParts, roll } from '../roll.js';

/** The text of a value, in the language of the page. */
function written(root: HTMLDataElement) {
  const value = Number(root.value);
  return Number.isNaN(value) ? root.value : textOf(numbersOf(root), value);
}

const emphasis = 'data-emphasis';

/** Follows the page: a new `value` is written here, and a new text rolls in. */
export function enhanceRolling(root: HTMLElement) {
  const isLine = root.dataset.fui === 'rolling-text';
  const valueOf = () => (isLine ? null : root.getAttribute('value'));
  let text = root.textContent!;
  let value = valueOf();
  let stop = () => {};
  // The currency, the cents and the unit.
  const quiet = quietParts(root, /^[^isw]/);
  const shade = () => quiet(root.dataset.emphasis === 'whole');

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
    attributeFilter: ['value', emphasis, ...numberLooks],
  });
  // A page that was saved on the way brings the mark, and no stage.
  delete root.dataset.rolling;
  // The page can have changed the value before this script was there.
  if (value !== null && (!text || numberLooks.some((name) => root.hasAttribute(name)))) {
    text = written(root as HTMLDataElement);
    if (text !== root.textContent) root.textContent = text;
  }
  shade();
  return () => {
    observer.disconnect();
    stop();
    quiet(false);
  };
}
