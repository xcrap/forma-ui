import { formScope, glyph, updateInput, wordOf } from '../advanced-forms/shared.js';
import { copyText } from '../copy.js';
import { made } from '../enhance.js';

/** Run now and once more after the page, which can put the old text back when it refuses this one. */
const onInput = (input, render, options) =>
  input.addEventListener(
    'input',
    () => {
      render();
      setTimeout(() => options.signal.aborted || render());
    },
    options,
  );

/**
 * A field says how much of a text is used, in its [data-part="count"]. The limit is the `maxlength`
 * of the control, which stops the typing. A `data-limit` lets people go over it, says by how much,
 * and holds the form back until the text fits.
 */
export function enhanceCount(root) {
  const count = root.querySelector('[data-part="count"]');
  const input = root.querySelector('input, textarea');
  if (!count || !input) return () => {};
  const doc = root.ownerDocument;
  const shown = doc.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const spoken = doc.createElement('span');
  spoken.dataset.part = 'count-words';
  spoken.setAttribute('role', 'status');
  const before = Array.from(count.childNodes);
  count.replaceChildren(made(shown), made(spoken));
  let timer;
  let stopped = false;
  function render() {
    const soft = Number(input.dataset.limit ?? count.dataset.limit) || 0;
    const limit = soft || Math.max(0, input.maxLength);
    const used = input.value.length;
    const left = limit - used;
    shown.textContent = limit ? used + '/' + limit : String(used);
    count.toggleAttribute('data-over', limit > 0 && left < 0);
    count.toggleAttribute('data-near', limit > 0 && left >= 0 && left <= limit / 10);
    const words =
      left < 0
        ? wordOf(root, 'overLabel', 'Characters over the limit: {count}', { count: -left })
        : wordOf(root, 'leftLabel', 'Characters left: {count}', { count: left });
    const over = soft > 0 && left < 0;
    // Only its own message is taken back, never one of the page.
    if (over || stopped) input.setCustomValidity(over ? words : '');
    stopped = over;
    // Read out when the typing pauses, and only where the end is near.
    clearTimeout(timer);
    if (limit && left <= limit / 10) timer = setTimeout(() => (spoken.textContent = words), 900);
    else spoken.textContent = '';
  }
  const scope = formScope(root, input, render);
  onInput(input, render, scope.options);
  const observer = new MutationObserver(render);
  observer.observe(input, { attributeFilter: ['maxlength', 'data-limit', 'value'] });
  render();
  return () => {
    clearTimeout(timer);
    scope.dispose();
    observer.disconnect();
    if (stopped) input.setCustomValidity('');
    count.replaceChildren(...before);
  };
}

/** A small button that a group adds to its input. It leaves the focus where it is. */
function addButton(root, name, icon, press, options) {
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
export function enhanceInputGroup(root) {
  const input = root.querySelector('input');
  const has = (option) => root.hasAttribute('data-' + option);
  if (!input || !(has('clearable') || has('copyable'))) return () => {};
  const scope = formScope(root, input, render);
  const empty = () => {
    updateInput(input, '');
    input.focus();
  };
  const take = () => copyText(copy, input.value, input);
  const clear = has('clearable') && addButton(root, 'clear', 'x', empty, scope.options);
  const copy = has('copyable') && addButton(root, 'copy', 'copy', take, scope.options);
  if (clear) input.after(clear);
  // At the very end, after a unit that belongs to the text.
  if (copy) root.append(copy);
  function render() {
    const name = input.getAttribute('aria-label') ?? input.labels[0]?.textContent.trim();
    if (clear) {
      clear.setAttribute('aria-label', wordOf(root, 'clearLabel', 'Clear', name && { name }));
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
