import { composing } from '../composing.js';
import { formScope, updateInput } from './shared.js';

export function enhancePhone(root) {
  const input = root.querySelector('input[type="tel"]');
  const countries = root.querySelector('select');
  if (!input || !countries) return () => {};
  const prefix = () => countries.selectedOptions[0]?.dataset.prefix || '';
  let previous = prefix();
  function sync() {
    const number = input.value.replace(/[\s().-]/g, '');
    if (number.startsWith('+') && !number.startsWith(prefix())) {
      const match = Array.from(countries.options)
        .filter((option) => option.dataset.prefix && number.startsWith(option.dataset.prefix))
        .sort((a, b) => b.dataset.prefix.length - a.dataset.prefix.length)[0];
      if (match) countries.value = match.value;
    }
    previous = prefix();
  }
  const scope = formScope(root, input, sync);
  input.addEventListener('input', sync, scope.options);
  function normalize() {
    const compact = input.value
      .trim()
      .replace(/[\s().-]/g, '')
      .replace(/^00/, '+');
    if (!compact || !/^\+?[0-9]+$/.test(compact)) return;
    const trunk = countries.selectedOptions[0]?.dataset.nationalPrefix;
    const national = trunk && compact.startsWith(trunk) ? compact.slice(trunk.length) : compact;
    updateInput(input, compact.startsWith('+') ? compact : prefix() + national);
  }
  input.addEventListener('blur', normalize, scope.options);
  input.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter' && !composing(event)) normalize();
    },
    scope.options,
  );
  countries.addEventListener(
    'change',
    () => {
      const value = input.value.replace(/[\s().-]/g, '');
      const national =
        previous && value.startsWith(previous) ? value.slice(previous.length) : value;
      previous = prefix();
      // Updating an optional empty field should never make the form invalid.
      if (national && !national.startsWith('+')) updateInput(input, previous + national);
      input.focus();
    },
    scope.options,
  );
  sync();
  return scope.dispose;
}
