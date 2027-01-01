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
      // Then a press goes through the thumbs to the track, which waits to see which way it goes.
      track?.toggleAttribute('data-together', low.value === high.value);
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

  const track = high?.closest<HTMLElement>('[data-part="control"]');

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
  const style = getComputedStyle(low);
  for (const range of ranges)
    travel(root, range, scope.options, {
      carrier: track ?? low,
      lag: high && range === low ? '--_slider-low-lag' : '--_slider-lag',
      room: () => parseFloat(style.inlineSize) - parseFloat(style.textIndent),
    });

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
  track?.addEventListener(
    'pointerdown',
    (event) => {
      // A thumb takes its own press.
      if (event.button || event.target !== track) return;
      event.preventDefault();
      const box = low.getBoundingClientRect();
      const upright = root.dataset.orientation === 'vertical';
      // The styles put the size of the thumb where it can be read in pixels.
      const inset = (parseFloat(style.textIndent) || 0) / 2;
      const room = (upright ? box.height : box.width) - 2 * inset;
      const isRtl = root.matches(':dir(rtl)');
      /** How many pixels a pointer is from where the line starts. */
      const along = ({ clientX, clientY }: PointerEvent) =>
        (upright ? box.bottom - clientY : isRtl ? box.right - clientX : clientX - box.left) - inset;
      const start = along(event);
      const beside = start - portion(low.valueAsNumber) * room;
      // Two that share a place part in the direction of the pull.
      let waits = low.value === high!.value && Math.abs(beside) <= inset;
      const grip = waits ? beside : 0;
      const valueAt = (at: PointerEvent) =>
        Number(low.min || 0) +
        Math.max(0, Math.min(1, (along(at) - grip) / room)) *
          (Number(low.max || 100) - Number(low.min || 0));
      // Until then it is the one in front, which has the more room. At an end only that can move.
      let range = nearest(
        waits ? Number(low.style.zIndex ? low.min || 0 : low.max || 100) : valueAt(event),
      )!;
      if (!range) return;
      const hold = () => {
        range.toggleAttribute('data-held', true);
        range.focus({ preventScroll: true });
      };
      const before = range.value;
      const go = (value: string | number) => {
        const last = range.value;
        put(range, value);
        if (range.value !== last) range.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const move = (at: PointerEvent) => {
        if (at.pointerId !== event.pointerId) return;
        // The page moved the Slider, and nobody here heard that it was let go.
        if (!at.buttons) return letGo();
        if (waits) {
          if (Math.abs(along(at) - start) < 3) return;
          waits = false;
          range.removeAttribute('data-held');
          range = nearest(valueAt(at))!;
          hold();
        }
        go(valueAt(at));
      };
      const life = new AbortController();
      const during = { signal: life.signal };
      const letGo = () => {
        life.abort();
        range.removeAttribute('data-held');
      };
      hold();
      move(event);
      track.setPointerCapture(event.pointerId);
      // Safari forgets what AbortSignal.any() returns, and the thumb would stay with the pointer.
      scope.options.signal.addEventListener('abort', letGo, during);
      track.addEventListener('pointermove', move, during);
      for (const type of ['pointerup', 'pointercancel'] as const)
        track.addEventListener(
          type,
          ({ pointerId }) => {
            if (pointerId !== event.pointerId) return;
            letGo();
            // The finger scrolls the page instead, so nothing was chosen.
            if (type === 'pointercancel') go(before);
            else if (range.value !== before)
              range.dispatchEvent(new Event('change', { bubbles: true }));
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
