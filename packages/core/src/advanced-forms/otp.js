import { formScope, updateInput } from './shared.js';

export function enhanceOtp(root) {
  const control = root.querySelector('[data-part="code"]');
  const input = control?.querySelector('input');
  if (!input || input.maxLength < 1 || input.maxLength > 16) return () => {};
  const doc = root.ownerDocument;
  const slots = doc.createElement('div');
  slots.dataset.part = 'slots';
  slots.setAttribute('aria-hidden', 'true');
  control.append(slots);
  control.dataset.enhanced = '';

  let cells = [];
  let drawn;
  function render() {
    const count = input.maxLength;
    control.style.setProperty('--fui-code-length', count);
    // "3 3" sets the slots apart after the third one, as people read a code out.
    const groups = root.dataset.groups ?? '';
    if (cells.length !== count || drawn !== groups) {
      drawn = groups;
      cells = Array.from({ length: count }, () => doc.createElement('span'));
      slots.replaceChildren(...cells);
      let at = 0;
      let breaks = 0;
      for (const length of groups.split(/\D+/).map(Number)) {
        at += length;
        if (!length || at >= count) break;
        const space = doc.createElement('i');
        space.dataset.part = 'gap';
        cells[at].before(space);
        breaks++;
      }
      control.style.setProperty('--fui-code-breaks', breaks);
    }
    const focused = input.matches(':focus');
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    for (const [index, cell] of cells.entries()) {
      const character = input.value[index] || '';
      cell.textContent = character && input.type === 'password' ? '•' : character;
      cell.toggleAttribute(
        'data-current',
        focused && start === end && index === Math.min(start, count - 1),
      );
      cell.toggleAttribute('data-selected', focused && index >= start && index < end);
    }
  }
  function size() {
    const [first, second] = cells;
    if (!first) return;
    const pitch = second ? Math.abs(second.offsetLeft - first.offsetLeft) : first.offsetWidth;
    control.style.setProperty('--fui-slot-width', first.offsetWidth + 'px');
    control.style.setProperty('--fui-slot-pitch', pitch + 'px');
  }
  const scope = formScope(root, input, render);
  for (const type of ['input', 'focus', 'blur', 'select', 'keyup', 'pointerup']) {
    input.addEventListener(type, render, scope.options);
  }
  doc.addEventListener(
    'selectionchange',
    () => {
      if (input.matches(':focus')) render();
    },
    scope.options,
  );
  // Codes are copied with spaces and dashes, which would take the place of the last figures.
  input.addEventListener(
    'paste',
    (event) => {
      const text = event.clipboardData?.getData('text') ?? '';
      const code = text.replace(/[\s-]/g, '');
      if (code === text || input.readOnly) return;
      event.preventDefault();
      const { selectionStart: start, selectionEnd: end, value, maxLength } = input;
      const room = maxLength - value.length + end - start;
      updateInput(input, value.slice(0, start) + code.slice(0, room) + value.slice(end));
      const caret = start + Math.min(room, code.length);
      input.setSelectionRange(caret, caret);
    },
    scope.options,
  );
  // The browser spaces the hidden text evenly, so past a break it takes the wrong slot.
  input.addEventListener(
    'click',
    ({ clientX }) => {
      if (input.selectionStart !== input.selectionEnd) return;
      const at = cells.findIndex((cell) => clientX <= cell.getBoundingClientRect().right);
      const caret = Math.min(at < 0 ? cells.length : at, input.value.length);
      input.setSelectionRange(caret, caret);
      render();
    },
    scope.options,
  );
  let last = input.value;
  input.addEventListener(
    'input',
    () => {
      const code = input.value;
      const complete = code.length === input.maxLength && code !== last;
      last = code;
      if (!complete || input.validity.patternMismatch) return;
      root.dispatchEvent(new CustomEvent('ui:complete', { bubbles: true, detail: { code } }));
    },
    scope.options,
  );
  render();
  size();
  const observer = new ResizeObserver(size);
  observer.observe(control);
  return () => {
    scope.dispose();
    observer.disconnect();
    slots.remove();
    delete control.dataset.enhanced;
  };
}
