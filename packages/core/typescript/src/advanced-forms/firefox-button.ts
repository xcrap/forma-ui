import type { Listen } from '../events.js';
import { focusedIn } from '../focus.js';
import { firstControl } from '../overlay-state.js';

const inFirefox = () => CSS.supports('-moz-appearance', 'none');

/** Whether a field has that button. Firefox gave it to a time years after a date. */
function hasButton(input: HTMLInputElement) {
  if (input.type !== 'time') return true;
  const copy = input.cloneNode() as HTMLInputElement;
  copy.removeAttribute('id');
  copy.style.cssText = 'position:absolute;inline-size:max-content;min-inline-size:0;padding:0';
  input.after(copy);
  const { offsetWidth } = copy;
  // A field that nobody can write in has none.
  copy.readOnly = true;
  const has = offsetWidth - copy.offsetWidth > 9;
  copy.remove();
  return has;
}

/**
 * Lets the Tab key pass the button that Firefox has inside a date field, for a calendar of its own.
 * The stylesheet hides it, and no property takes it away. A page is not told that the focus is there
 * either: each key comes from the field, and so does a move of the focus inside it. But Firefox
 * scrolls the place of the focus into view. So for that one key the field stands far to the right in
 * a box that scrolls, and how far it went says where the focus is. That is over before the browser
 * paints.
 */
export function passButton(input: HTMLInputElement, listen: Listen) {
  if (!inFirefox()) return;
  const doc = input.ownerDocument;
  let known;
  let back = false;
  let ready = () => {};
  /** The button is at the end of the field, or at its start where Firefox speaks Arabic or Hebrew. */
  function isButton(x: number) {
    const { paddingLeft, paddingRight, fontSize } = getComputedStyle(input);
    const { left, right } = input.getBoundingClientRect();
    const away = Math.min(x - left - parseFloat(paddingLeft), right - parseFloat(paddingRight) - x);
    return away < parseFloat(fontSize) * 1.4 && (known ??= hasButton(input));
  }
  /** To the first part of the date. The page has heard that the focus is in the field already. */
  function begin() {
    const hush = (event: Event) => event.stopImmediatePropagation();
    const types = ['blur', 'focusout', 'focus', 'focusin'];
    for (const type of types) addEventListener(type, hush, true);
    input.blur();
    input.focus();
    for (const type of types) removeEventListener(type, hush, true);
  }
  function follow() {
    const box = input.parentElement!;
    const styles = [box, input].map((node) => [node, node.getAttribute('style')] as const);
    const { scrollLeft } = box;
    box.style.cssText +=
      ';overflow:hidden;direction:ltr;scroll-behavior:auto;scroll-padding:0 0 0 calc(100% - 2px)';
    input.style.cssText += `;transition:none;translate:${box.offsetWidth}px`;
    ready = () => {
      ready = () => {};
      const { right } = box.getBoundingClientRect();
      const there = focusedIn(input) === input && box.scrollLeft && isButton(right - 1);
      box.scrollLeft = scrollLeft;
      for (const [node, before] of styles) {
        node.style.cssText = before ?? '';
        if (before === null) node.removeAttribute('style');
      }
      if (there) firstControl(input.getRootNode() as Document | ShadowRoot, input)?.focus();
    };
    // Whichever comes first. A frame is painted after what waits for it.
    const now = () => ready();
    requestAnimationFrame(now);
    setTimeout(now);
  }

  listen(doc, 'keydown', (event) => {
    ready();
    const { key, shiftKey, altKey, ctrlKey, metaKey, defaultPrevented } = event;
    if (key !== 'Tab' || altKey || ctrlKey || metaKey || defaultPrevented) return;
    const inside = focusedIn(input) === input;
    if (inside && !shiftKey && input.matches(':enabled:read-write')) follow();
    if (inside || !shiftKey) return;
    // From behind the field the first stop is that button.
    back = true;
    setTimeout(() => (back = false));
  });
  listen(input, 'focus', () => {
    if (!back) return;
    back = false;
    begin();
  });
  // A press on the empty end of a field that has no button of ours.
  listen(input, 'mousedown', (event) => {
    if (input.type !== 'date' || !isButton(event.clientX)) return;
    event.preventDefault();
    begin();
  });
}
