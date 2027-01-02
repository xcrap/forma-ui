/**
 * The end of a drag is not a click on what is under the hand. That click comes right after it, or
 * not at all.
 */
export function ignoreClick(doc: Document) {
  const life = new AbortController();
  const over = () => life.abort();
  const options = { capture: true, signal: life.signal };
  doc.addEventListener(
    'click',
    (event) => {
      // One of a key has no count. On a busy page it can come before the timer.
      if (!event.detail) return;
      event.preventDefault();
      event.stopPropagation();
    },
    options,
  );
  doc.addEventListener('pointerdown', over, options);
  doc.defaultView!.setTimeout(over);
}
