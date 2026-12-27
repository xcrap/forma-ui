import { formScope, updateInput } from '../advanced-forms/shared.js';
import { made } from '../enhance.js';
import { focusedIn } from '../focus.js';
import { travel } from '../hand-trip.js';

/** One native range, or two that share a track and never pass each other. */
export function enhanceSlider(root: HTMLElement) {
  const ranges = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="range"]')).slice(
    0,
    2,
  );
  const [low, high] = ranges;
  if (!low) return () => {};
  const doc = root.ownerDocument;
  const output = root.querySelector('output');
  const originalText = ranges.map((range) => range.getAttribute('aria-valuetext'));
  const suppliesText: boolean[] = [];
  // The built-in setter, so a framework that tracks the value sees each change.
  const { set } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(low), 'value')!;
  const put = (range: HTMLInputElement, value: string | number) => set!.call(range, value);
  let marks: HTMLDivElement | undefined;
  const numbers = () => ranges.map((range) => range.value).join(' – ');
  // What the page has written for the value it starts with, such as a time or a price. It may start
  // to listen for `fui:format` only later, and the bare number would show in between.
  const atStart = ranges.every((range) => range.value === range.defaultValue) && numbers();
  const written = output?.textContent.trim();
  const portion = (value: number) => {
    const min = Number(low.min || 0);
    const max = Number(low.max || 100);
    return max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  };
  function describe(range: HTMLInputElement, index: number) {
    // A page that knows the value as a time or a price puts its own words in `detail.text`.
    const detail: { value: number; text: string; index?: number } = {
      value: range.valueAsNumber,
      text: range.value + (root.dataset.unit || ''),
    };
    if (high) detail.index = index;
    root.dispatchEvent(new CustomEvent('fui:format', { bubbles: true, detail }));
    const text = String(detail.text);
    if (root.dataset.unit || text !== range.value) {
      range.setAttribute('aria-valuetext', text);
      suppliesText[index] = true;
    } else if (suppliesText[index]) {
      if (originalText[index] == null) range.removeAttribute('aria-valuetext');
      else range.setAttribute('aria-valuetext', originalText[index]);
      suppliesText[index] = false;
    }
    return text;
  }
  function update() {
    // The one that moves stops at the other.
    if (high && low.valueAsNumber > high.valueAsNumber) {
      if (focusedIn(high) === high) put(high, low.value);
      else put(low, high.value);
    }
    const paint = (name: string, share: number) => low.style.setProperty(name, String(share));
    paint('--_slider-fill', portion((high ?? low).valueAsNumber));
    if (high) {
      paint('--_slider-start', portion(low.valueAsNumber));
      // Where both sit at the far end, the lower one is the one that can still move.
      low.style.zIndex = portion(low.valueAsNumber) > 0.5 ? '1' : '';
    }
    const text = ranges.map(describe).join(' – ');
    const shown = written && text === atStart ? written : text;
    if (output && output.value.trim() !== shown) output.value = shown;
    for (const mark of marks?.children ?? []) {
      const at = Number((mark as HTMLElement).dataset.value!);
      mark.toggleAttribute(
        'data-reached',
        at <= (high ?? low).valueAsNumber && (!high || at >= low.valueAsNumber),
      );
    }
  }
  function drawMarks() {
    marks?.remove();
    marks = undefined;
    const options = Array.from(low.list?.options ?? []);
    if (!options.length) return;
    marks = made(doc.createElement('div'));
    marks.dataset.part = 'marks';
    marks.setAttribute('aria-hidden', 'true');
    for (const option of options) {
      const mark = doc.createElement('span');
      mark.dataset.part = 'mark';
      mark.dataset.value = option.value;
      mark.style.setProperty('--_at', String(portion(Number(option.value))));
      mark.append(
        option.label === option.value && !option.hasAttribute('label') ? '' : option.label,
      );
      marks.append(mark);
    }
    (low.closest<HTMLElement>('[data-part="control"]') ?? low).after(marks);
  }
  const free = () => ranges.filter((range) => !range.matches(':disabled'));
  const nearest = (value: number) =>
    free().sort(
      (a, b) => Math.abs(a.valueAsNumber - value) - Math.abs(b.valueAsNumber - value),
      // Between two that share a place, the one that can go there.
    )[value > low.valueAsNumber && low.value === high?.value ? free().length - 1 : 0];

  const observer = new MutationObserver((records) => {
    if (records.some(({ target }) => target !== root)) drawMarks();
    update();
  });
  for (const range of ranges)
    observer.observe(range, { attributeFilter: ['min', 'max', 'step', 'value', 'list'] });
  if (low.list) observer.observe(low.list, { childList: true, subtree: true, attributes: true });
  observer.observe(root, { attributeFilter: ['data-unit'] });
  const scope = formScope(root, low, update);
  for (const range of ranges)
    range.addEventListener(
      'input',
      () => {
        if (high && low.valueAsNumber > high.valueAsNumber)
          put(range, (range === low ? high : low).value);
        update();
      },
      scope.options,
    );
  drawMarks();
  update();
  // Two values on one line would need a second lag. They stay as they are.
  if (!high) {
    const style = getComputedStyle(low);
    travel(root, low, scope.options, {
      carrier: low,
      lag: '--_slider-lag',
      room: () => parseFloat(style.inlineSize) - parseFloat(style.textIndent),
    });
  }

  root.addEventListener(
    'click',
    ({ target }) => {
      const mark = (target as HTMLElement).closest<HTMLElement>(
        '[data-part="marks"] > [data-value]',
      );
      const range = mark && nearest(Number((mark as HTMLElement).dataset.value!));
      if (!range) return;
      range.focus({ preventScroll: true });
      if (range.value !== (mark as HTMLElement).dataset.value!)
        updateInput(range, (mark as HTMLElement).dataset.value!);
    },
    scope.options,
  );
  const track = high?.closest<HTMLElement>('[data-part="control"]');
  track?.addEventListener(
    'pointerdown',
    (event) => {
      // A thumb takes its own press.
      if (event.button || event.target !== track) return;
      event.preventDefault();
      const box = low.getBoundingClientRect();
      const upright = root.dataset.orientation === 'vertical';
      // The styles put the size of the thumb where it can be read in pixels.
      const inset = (parseFloat(getComputedStyle(low).textIndent) || 0) / 2;
      const valueAt = ({ clientX, clientY }: PointerEvent) => {
        const [from, length] = upright
          ? [box.bottom - clientY, box.height]
          : [root.matches(':dir(rtl)') ? box.right - clientX : clientX - box.left, box.width];
        const share = Math.max(0, Math.min(1, (from - inset) / (length - 2 * inset)));
        return Number(low.min || 0) + share * (Number(low.max || 100) - Number(low.min || 0));
      };
      const range = nearest(valueAt(event));
      if (!range) return;
      const before = range.value;
      const move = (at: PointerEvent) => {
        if (at.pointerId !== event.pointerId) return;
        const last = range.value;
        put(range, valueAt(at));
        if (range.value !== last) range.dispatchEvent(new Event('input', { bubbles: true }));
      };
      range.focus({ preventScroll: true });
      move(event);
      track.setPointerCapture(event.pointerId);
      const hold = new AbortController();
      const during = { signal: hold.signal };
      // Safari forgets what AbortSignal.any() returns, and the thumb would stay with the pointer.
      scope.options.signal.addEventListener('abort', () => hold.abort(), during);
      track.addEventListener('pointermove', move, during);
      for (const type of ['pointerup', 'pointercancel'] as const)
        track.addEventListener(
          type,
          ({ pointerId }) => {
            if (pointerId !== event.pointerId) return;
            hold.abort();
            if (range.value !== before) range.dispatchEvent(new Event('change', { bubbles: true }));
          },
          during,
        );
    },
    scope.options,
  );
  return () => {
    observer.disconnect();
    scope.dispose();
    marks?.remove();
  };
}
