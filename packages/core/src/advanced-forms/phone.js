import { composing } from '../composing.js';
import { formScope, updateInput } from './shared.js';

/** Without the spaces and signs that people write between the figures. */
const bare = (text) => text.replace(/[\s().-]/g, '');

/**
 * A number as people write it, with its calling code and only figures. Undefined where that would
 * be a guess: it has letters, or it seems to have the code without its plus. A national number can
 * start with the figures of its own code, as in Italy and India, but then it has ten at most.
 */
function international(text, prefix, trunk) {
  // From North America, 011 is what 00 is elsewhere.
  const number = text.trim().replace(prefix === '+1' ? /^\(?(00|011)/ : /^\(?00/, '+');
  if (number.startsWith('+')) {
    // The zero in +44 (0)20 is only for calls from inside the country. Italy keeps it.
    const whole = bare(/^\+\s*39/.test(number) ? number : number.replace('(0)', ''));
    if (!/^\+\d+$/.test(whole)) return undefined;
    const rest = whole.slice(prefix.length);
    return prefix && whole.startsWith(prefix) && trunk?.startsWith('0') && rest.startsWith(trunk)
      ? prefix + rest.slice(trunk.length)
      : whole;
  }
  const figures = bare(number);
  if (!/^\d+$/.test(figures)) return undefined;
  if (trunk && figures.startsWith(trunk)) return prefix + figures.slice(trunk.length);
  const coded = prefix && figures.length > 10 && figures.startsWith(prefix.slice(1));
  return coded ? undefined : prefix + figures;
}

export function enhancePhone(root) {
  const input = root.querySelector('input[type="tel"]');
  const countries = root.querySelector('select');
  if (!input || !countries) return () => {};
  const prefix = () => countries.selectedOptions[0]?.dataset.prefix || '';
  const numberOf = (text) =>
    international(text, prefix(), countries.selectedOptions[0]?.dataset.nationalPrefix);
  let previous = prefix();
  let told = countries.value;
  /** A country also changes with the code that someone types, and the browser is silent then. */
  function tell() {
    if (countries.value === told) return;
    told = countries.value;
    const detail = { country: told };
    root.dispatchEvent(new CustomEvent('fui:country-change', { bubbles: true, detail }));
  }
  function sync() {
    const number = bare(input.value);
    if (number.startsWith('+') && !number.startsWith(prefix())) {
      const match = Array.from(countries.options)
        .filter((option) => option.dataset.prefix && number.startsWith(option.dataset.prefix))
        .sort((a, b) => b.dataset.prefix.length - a.dataset.prefix.length)[0];
      if (match) countries.value = match.value;
    }
    previous = prefix();
    tell();
  }
  const scope = formScope(root, input, sync);
  input.addEventListener('input', sync, scope.options);
  function normalize() {
    // Twice, because the number itself can name another country than the one that was chosen.
    for (let round = 0; round < 2; round++) {
      const number = numberOf(input.value);
      if (number) updateInput(input, number);
    }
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
      const value = bare(input.value);
      const national =
        previous && value.startsWith(previous) ? value.slice(previous.length) : value;
      previous = prefix();
      // Updating an optional empty field should never make the form invalid.
      const number = national && !national.startsWith('+') && numberOf(national);
      if (number) updateInput(input, number);
      tell();
      input.focus();
    },
    scope.options,
  );
  sync();
  return scope.dispose;
}
