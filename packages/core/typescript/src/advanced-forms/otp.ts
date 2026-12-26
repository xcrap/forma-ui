import { made } from '../enhance.js';
import { formScope, updateInput, writeInput } from './shared.js';

/** The figures in a text, also those of other scripts, as the ones that a server knows. */
const figures = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/\P{Nd}/gu, '')
    .replace(/\D/gu, (figure) => {
      const at = figure.codePointAt(0)!;
      // Every script has its ten in one row, and the zero comes first. Two rows can touch.
      let zero = at;
      while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--;
      return String((at - zero) % 10);
    });

export function enhanceOtp(root: HTMLElement) {
  const control = root.querySelector<HTMLElement>('[data-part="code"]')!;
  const input = control?.querySelector('input')!;
  if (!input || input.maxLength < 1 || input.maxLength > 16) return () => {};
  const doc = root.ownerDocument;
  const slots = made(doc.createElement('div'));
  slots.dataset.part = 'slots';
  slots.setAttribute('aria-hidden', 'true');
  control.append(slots);
  control.dataset.enhanced = '';

  let cells: HTMLSpanElement[] = [];
  let drawn: string | undefined;
  function render() {
    const count = input.maxLength;
    control.style.setProperty('--_code-length', String(count));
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
      control.style.setProperty('--_code-breaks', String(breaks));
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
  const scope = formScope(root, input, render);
  for (const type of ['input', 'focus', 'blur'] as const) {
    input.addEventListener(type, render, scope.options);
  }
  doc.addEventListener(
    'selectionchange',
    () => {
      if (input.matches(':focus')) render();
    },
    scope.options,
  );
  const isNumeric = () => input.inputMode === 'numeric' && !input.readOnly;
  /** The field of a code of figures takes nothing else, whoever writes it. */
  function clean() {
    const code = figures(input.value);
    if (!isNumeric() || code === input.value) return false;
    const caret = figures(input.value.slice(0, input.selectionStart!)).length;
    writeInput(input, code);
    if (input.matches(':focus')) input.setSelectionRange(caret, caret);
    return true;
  }
  // First of all, so that everybody who listens finds the figures. An input method writes its own
  // letters until it is done.
  input.addEventListener('input', (event) => event.isComposing || clean(), {
    ...scope.options,
    capture: true,
  });
  input.addEventListener(
    'compositionend',
    () => clean() && input.dispatchEvent(new Event('input', { bubbles: true })),
    scope.options,
  );
  // Codes are copied with spaces and dashes, which would take the place of the last figures.
  input.addEventListener(
    'paste',
    (event) => {
      const text = event.clipboardData?.getData('text') ?? '';
      const code = isNumeric() ? figures(text) : text.replace(/[\s-]/g, '');
      if (code === text || input.readOnly) return;
      event.preventDefault();
      if (!code) return;
      const {
        selectionStart: start,
        selectionEnd: end,
        value,
        maxLength,
      } = input as HTMLInputElement & { selectionStart: number; selectionEnd: number };
      const room = maxLength - value.length + end - start;
      updateInput(input, value.slice(0, start) + code.slice(0, room) + value.slice(end));
      const caret = start + Math.min(room, code.length);
      input.setSelectionRange(caret, caret);
    },
    scope.options,
  );
  // The browser spaces the hidden text evenly, so past a break it takes the wrong slot. What is in
  // the slot is selected, so that the next figure takes its place.
  input.addEventListener(
    'click',
    ({ clientX }) => {
      if (input.selectionStart !== input.selectionEnd) return;
      const at = cells.findIndex((cell) => clientX <= cell.getBoundingClientRect().right);
      const caret = Math.min(at < 0 ? cells.length : at, input.value.length);
      input.setSelectionRange(caret, caret + (at < 0 ? 0 : 1));
      render();
    },
    scope.options,
  );
  /** The arrow keys lead to a figure as well, and a full code has no room for one more beside it. */
  function makeRoom() {
    const {
      selectionStart: at,
      selectionEnd: end,
      value,
      maxLength,
      readOnly,
    } = input as HTMLInputElement & { selectionStart: number; selectionEnd: number };
    if (!readOnly && at === end && at < value.length && value.length === maxLength)
      input.setSelectionRange(at, at + 1);
  }
  // Safari has already dropped the figure when it sends `beforeinput`, and the keyboard on a screen
  // does not say which key it is.
  input.addEventListener(
    'keydown',
    ({ key, ctrlKey, metaKey, altKey }) => {
      // Chrome sends a key without a name when it fills in the field.
      if (key?.length === 1 && !ctrlKey && !metaKey && !altKey) makeRoom();
    },
    scope.options,
  );
  input.addEventListener(
    'beforeinput',
    (event) => {
      if (event.inputType !== 'insertText') return;
      // A letter must not take the place of a figure that is selected.
      if (event.data && isNumeric() && !figures(event.data)) event.preventDefault();
      else makeRoom();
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
      root.dispatchEvent(new CustomEvent('fui:complete', { bubbles: true, detail: { code } }));
    },
    scope.options,
  );
  render();
  return () => {
    scope.dispose();
    slots.remove();
    delete control.dataset.enhanced;
  };
}
