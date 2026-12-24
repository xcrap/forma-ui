import { colorMixer } from './color-mixer.js';
import { formScope, updateInput } from './shared.js';

export function enhanceColor(root) {
  const input = root.querySelector('input[type="color"]');
  const hex = root.querySelector('[data-part="hex"]');
  if (!input || !hex) return () => {};
  const mixer = colorMixer(root, input, (value) => updateInput(input, value));
  const swatches = () => root.querySelectorAll('button[data-color]');
  function sync() {
    mixer.sync();
    hex.value = input.value.toUpperCase();
    for (const swatch of swatches()) {
      const value = swatch.dataset.color;
      if (/^#[0-9a-f]{6}$/i.test(value)) swatch.style.setProperty('--swatch', value);
      swatch.setAttribute(
        'aria-pressed',
        String(value.toLowerCase() === input.value.toLowerCase()),
      );
    }
  }
  const scope = formScope(root, input, sync);
  input.addEventListener('input', sync, scope.options);
  input.addEventListener('change', sync, scope.options);
  // The swatch opens the mixer, not the color window of the browser.
  input.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      if (!input.readOnly) mixer.toggle();
    },
    scope.options,
  );
  hex.addEventListener(
    'input',
    () => {
      if (/^#[0-9a-f]{6}$/i.test(hex.value)) updateInput(input, hex.value);
    },
    scope.options,
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('button[data-color]');
      if (button && !input.matches(':disabled') && !input.readOnly)
        updateInput(input, button.dataset.color);
    },
    scope.options,
  );
  sync();
  return () => {
    scope.dispose();
    mixer.remove();
  };
}
