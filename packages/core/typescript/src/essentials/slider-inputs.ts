import { formScope, writeInput } from '../advanced-forms/shared.js';

/**
 * Number fields beside a Slider that say the same as its thumbs: `data-input-target` has their ids,
 * the lower one first. What is typed moves a thumb as soon as it can stand there, and what does not
 * fit goes to the nearest that does when the field is left.
 */
export function enhanceSliderInputs(root: HTMLElement) {
  const ranges = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="range"]'));
  const [low, high] = ranges;
  if (!low) return () => {};
  const place = root.getRootNode() as Document | ShadowRoot;
  const ids = () => (root.dataset.inputTarget ?? '').split(/\s+/);

  /** The field gets no event. Who listens to the Slider has heard of the value already. */
  function show() {
    for (const [i, id] of ids().entries()) {
      const field = place.getElementById?.(id) as HTMLInputElement | null;
      // While somebody types, 80.0 is as good as 80.
      if (!field || !ranges[i] || (field.value && Number(field.value) === ranges[i].valueAsNumber))
        continue;
      writeInput(field, ranges[i].value);
      field.closest('[data-fui="number-input"]')?.dispatchEvent(new Event('fui:refresh'));
    }
  }
  const scope = formScope(root, low, show);
  /** What a range had before somebody began to type. */
  const before = new Map<HTMLInputElement, string>();
  function take({ type, target }: Event) {
    const field = target as HTMLInputElement;
    const range = ranges[ids().indexOf(field.id)];
    if (!field.id || !range || range.matches(':disabled')) return;
    const isDone = type === 'change';
    const last = range.value;
    if (!before.has(range)) before.set(range, last);
    const typed = field.value.trim() ? Number(field.value) : NaN;
    if (!Number.isNaN(typed)) {
      const least = range === high ? low.valueAsNumber : -Infinity;
      const most = range === low && high ? high.valueAsNumber : Infinity;
      writeInput(range, String(Math.max(least, Math.min(most, typed))));
      // Half a number is no wish yet: 12 on the way to 120.
      if (!isDone && range.valueAsNumber !== typed) writeInput(range, last);
    }
    if (range.value !== last) range.dispatchEvent(new Event('input', { bubbles: true }));
    if (!isDone) return;
    show();
    if (range.value !== before.get(range))
      range.dispatchEvent(new Event('change', { bubbles: true }));
    before.delete(range);
  }
  // A field that gets its old number back says nothing, and the next one begins from here.
  root.addEventListener(
    'change',
    ({ target }) => before.delete(target as HTMLInputElement),
    scope.options,
  );
  for (const type of ['input', 'change']) place.addEventListener(type, take, scope.options);
  root.addEventListener('input', show, scope.options);
  const observer = new MutationObserver(show);
  observer.observe(root, { attributeFilter: ['data-input-target'] });
  for (const range of ranges)
    observer.observe(range, { attributeFilter: ['min', 'max', 'step', 'value'] });
  show();
  return () => {
    observer.disconnect();
    scope.dispose();
  };
}
