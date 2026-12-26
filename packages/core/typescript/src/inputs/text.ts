import { formScope, onInput } from '../form-scope.js';
import { glyph, updateInput, wordOf } from '../advanced-forms/shared.js';
import { copyText } from '../copy.js';
import { made } from '../enhance.js';
import { isLate } from '../late.js';

/** A small button that a group adds to its input. It leaves the focus where it is. */
function addButton(
  root: HTMLElement,
  name: string,
  icon: string,
  press: () => void,
  options: AddEventListenerOptions,
) {
  const doc = root.ownerDocument;
  const button = made(doc.createElement('button'));
  button.type = 'button';
  button.dataset.part = name;
  button.append(glyph(doc, icon));
  button.addEventListener('pointerdown', (event) => event.preventDefault(), options);
  button.addEventListener('click', press, options);
  return button;
}

/**
 * The group empties its input with one press, and the text can be typed again at once. With another
 * it copies what is in it, also from a field that is only there to read.
 */
export function enhanceInputGroup(root: HTMLElement) {
  const input = root.querySelector('input')!;
  const has = (option: string) => root.hasAttribute('data-' + option);
  if (!input || isLate(input) || !(has('clearable') || has('copyable'))) return () => {};
  const scope = formScope(root, input, render);
  const empty = () => {
    updateInput(input, '');
    input.focus();
  };
  const take = () => copyText(copy as HTMLButtonElement, input.value, input);
  const clear = has('clearable') && addButton(root, 'clear', 'x', empty, scope.options);
  const copy = has('copyable') && addButton(root, 'copy', 'copy', take, scope.options);
  if (clear) input.after(clear);
  // At the very end, after a unit that belongs to the text.
  if (copy) root.append(copy);
  function render() {
    const name = input.getAttribute('aria-label') ?? input.labels![0]?.textContent.trim();
    if (clear) {
      clear.setAttribute(
        'aria-label',
        wordOf(root, 'clearLabel', 'Clear', (name && { name }) || undefined),
      );
      // It keeps its place, so nothing beside the text moves.
      clear.toggleAttribute('data-idle', !input.value || input.matches(':disabled, [readonly]'));
    }
    if (copy) {
      const label = wordOf(root, 'copyLabel', 'Copy', { name: name ?? '' });
      copy.setAttribute('aria-label', label.trim());
      // Not hidden from an empty field: a script can fill it in without a word.
      copy.disabled = input.matches(':disabled');
    }
  }
  onInput(input, render, scope.options);
  const observer = new MutationObserver(render);
  observer.observe(input, { attributeFilter: ['value', 'disabled', 'readonly', 'aria-label'] });
  render();
  return () => {
    scope.dispose();
    observer.disconnect();
    if (clear) clear.remove();
    if (copy) copy.remove();
  };
}
