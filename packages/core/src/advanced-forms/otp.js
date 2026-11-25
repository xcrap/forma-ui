import { formScope } from './shared.js';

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

  function render() {
    const count = input.maxLength;
    control.style.setProperty('--ui-code-length', count);
    if (slots.childElementCount !== count) {
      const cells = Array.from({ length: count }, () => doc.createElement('span'));
      slots.replaceChildren(...cells);
    }
    const focused = input.matches(':focus');
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    for (const [index, cell] of Array.from(slots.children).entries()) {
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
    const first = slots.firstElementChild;
    const second = first?.nextElementSibling;
    if (!first) return;
    const pitch = second ? Math.abs(second.offsetLeft - first.offsetLeft) : first.offsetWidth;
    control.style.setProperty('--ui-slot-width', first.offsetWidth + 'px');
    control.style.setProperty('--ui-slot-pitch', pitch + 'px');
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
