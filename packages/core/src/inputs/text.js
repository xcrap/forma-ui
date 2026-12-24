import { formScope, glyph, updateInput, wordOf } from '../advanced-forms/shared.js';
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

/** The group empties its input with one press, and the text can be typed again at once. */
export function enhanceInputGroup(root) {
  const input = root.querySelector('input');
  if (!input || !root.hasAttribute('data-clearable')) return () => {};
  const doc = root.ownerDocument;
  const clear = doc.createElement('button');
  clear.type = 'button';
  clear.dataset.part = 'clear';
  clear.append(glyph(doc, 'x'));
  input.after(made(clear));
  function render() {
    const name = input.getAttribute('aria-label') ?? input.labels[0]?.textContent.trim();
    clear.setAttribute('aria-label', wordOf(root, 'clearLabel', 'Clear', name && { name }));
    // It keeps its place, so nothing beside the text moves.
    clear.toggleAttribute('data-idle', !input.value || input.matches(':disabled, [readonly]'));
  }
  const scope = formScope(root, input, render);
  onInput(input, render, scope.options);
  clear.addEventListener('pointerdown', (event) => event.preventDefault(), scope.options);
  clear.addEventListener(
    'click',
    () => {
      updateInput(input, '');
      input.focus();
    },
    scope.options,
  );
  const observer = new MutationObserver(render);
  observer.observe(input, { attributeFilter: ['value', 'disabled', 'readonly', 'aria-label'] });
  render();
  return () => {
    scope.dispose();
    observer.disconnect();
    clear.remove();
  };
}
