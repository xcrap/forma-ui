import { made } from '../enhance.js';
import { formScope, onInput } from '../form-scope.js';
import { isLate } from '../late.js';
import { wordOf } from '../words.js';

let sequence = 0;

/**
 * A field says how much of a text is used, in its [data-part="count"]. The limit is the `maxlength`
 * of the control, which stops the typing. A `data-limit` lets people go over it, says by how much,
 * and holds the form back until the text fits. A screen reader hears the limit with the field, and
 * how much is left only once somebody types.
 */
export function enhanceCount(root: HTMLElement) {
  const count = root.querySelector<HTMLElement>('[data-part="count"]')!;
  const input = root.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!;
  if (!count || !input || isLate(count)) return () => {};
  const doc = root.ownerDocument;
  const shown = doc.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  const spoken = doc.createElement('span');
  spoken.dataset.part = 'count-words';
  spoken.setAttribute('role', 'status');
  // Hidden, because the field reads it out.
  const rule = doc.createElement('span');
  rule.id = 'forma-count-' + ++sequence;
  rule.hidden = true;
  const before = Array.from(count.childNodes);
  count.replaceChildren(made(shown), made(rule), made(spoken));
  const rules = () => (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  /** React writes the whole attribute again when an error comes or goes. */
  function describe(on: boolean) {
    const ids = rules();
    if (ids.includes(rule.id) === on) return;
    const next = on ? [...ids, rule.id] : ids.filter((id) => id !== rule.id);
    if (next.length) input.setAttribute('aria-describedby', next.join(' '));
    else input.removeAttribute('aria-describedby');
  }
  let timer: number | undefined;
  let stopped = false;
  let typed = false;
  function render(reset?: boolean) {
    if (reset === true) typed = false;
    const soft = Number(input.dataset.limit ?? count.dataset.limit) || 0;
    const limit = soft || Math.max(0, input.maxLength);
    const used = input.value.length;
    const left = limit - used;
    const now = limit ? used + '/' + limit : String(used);
    if (shown.textContent !== now) shown.textContent = now;
    const most = wordOf(root, 'limitLabel', 'At most {count} characters', { count: limit });
    if (rule.textContent !== most) rule.textContent = most;
    describe(limit > 0);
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
    if (typed && limit && left <= limit / 10)
      timer = setTimeout(() => (spoken.textContent = words), 900);
    else if (spoken.textContent) spoken.textContent = '';
  }
  const scope = formScope(root, input, render);
  const type = () => {
    typed = true;
    render();
  };
  onInput(input, type, scope.options);
  const observer = new MutationObserver(() => render());
  observer.observe(input, {
    attributeFilter: ['maxlength', 'data-limit', 'value', 'aria-describedby'],
  });
  render();
  return () => {
    clearTimeout(timer);
    scope.dispose();
    observer.disconnect();
    describe(false);
    if (stopped) input.setCustomValidity('');
    count.replaceChildren(...before);
  };
}
