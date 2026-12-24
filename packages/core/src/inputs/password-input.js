import { formScope } from '../advanced-forms/shared.js';
import { made } from '../enhance.js';
import { word } from '../words.js';

export function enhancePasswordInput(root) {
  const input = root.querySelector('input');
  const toggle = root.querySelector('[data-part="reveal"]');
  if (!input || !toggle) return () => {};
  const doc = root.ownerDocument;
  const capsLock = root.querySelector('[data-part="caps-lock"] > *');
  const status = doc.createElement('span');
  status.dataset.part = 'status';
  status.setAttribute('role', 'status');
  root.append(made(status));

  function reveal(show) {
    if ((input.type !== 'password') === show) return;
    // Changing the type drops the selection.
    const { selectionStart, selectionEnd, selectionDirection } = input;
    input.type = show ? 'text' : 'password';
    input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    toggle.setAttribute('aria-pressed', String(show));
    root.dispatchEvent(
      new CustomEvent('fui:reveal', { bubbles: true, detail: { revealed: show } }),
    );
  }

  const invalidPatterns = new Set();
  /** Whether the value meets a requirement, or undefined when its pattern does not compile. */
  function meets({ pattern }) {
    try {
      return new RegExp(pattern, 'u').test(input.value);
    } catch (error) {
      if (invalidPatterns.has(pattern)) return;
      invalidPatterns.add(pattern);
      console.error('Password requirement skipped, its pattern is invalid: ' + pattern, error);
    }
  }

  /** Tick off each requirement. Returns the ones that changed. */
  function check() {
    const list = root.querySelector('[data-part="requirements"]');
    if (!list) return [];
    const say = (name) => list.dataset[name] ?? word(root, name);
    const changes = [];
    let count = 0;
    let total = 0;
    for (const item of list.querySelectorAll('[data-pattern]')) {
      const met = meets(item.dataset);
      if (met === undefined) continue;
      total++;
      if (met) count++;
      let state = item.querySelector('[data-part="state"]');
      if (!state) {
        state = doc.createElement('span');
        state.dataset.part = 'state';
        item.append(made(state));
      }
      const text = ': ' + say(met ? 'metLabel' : 'unmetLabel');
      if (state.textContent === text) continue;
      state.textContent = text;
      item.toggleAttribute('data-met', met);
      changes.push(item);
    }
    const meter = root.querySelector('meter');
    if (meter) {
      meter.max = total;
      meter.value = count;
      meter.setAttribute('aria-valuetext', count + ' / ' + total);
      meter.toggleAttribute('data-complete', total > 0 && count === total);
      meter.style.setProperty('--fui-strength-steps', total);
      meter.style.setProperty('--fui-strength', total ? count / total : 0);
    }
    return changes;
  }

  function refresh() {
    toggle.disabled = input.disabled;
    check();
  }
  const scope = formScope(root, input, refresh);
  const { options } = scope;
  // Keeps the caret, and the keyboard on a phone, in the field.
  toggle.addEventListener('mousedown', (event) => event.preventDefault(), options);
  toggle.addEventListener('click', () => reveal(input.type === 'password'), options);
  input.addEventListener(
    'input',
    () => {
      const changes = check();
      // The next key must not wipe a message that has yet to be read out.
      if (changes.length) status.textContent = changes.map((item) => item.textContent).join('. ');
    },
    options,
  );
  // Browsers offer to save a password only from a password field, and never keep it as plain text.
  // A reset starts over, so it hides the password as well.
  for (const type of ['submit', 'reset']) {
    root.getRootNode().addEventListener(
      type,
      (event) => {
        if (event.target === input.form) reveal(false);
      },
      { ...options, capture: true },
    );
  }
  if (capsLock) {
    const showCapsLock = (event) => {
      // Autofill sends plain events without modifier state.
      if (event.getModifierState) capsLock.hidden = !event.getModifierState('CapsLock');
    };
    for (const type of ['keydown', 'keyup', 'pointerdown']) {
      input.addEventListener(type, showCapsLock, options);
    }
    input.addEventListener('blur', () => (capsLock.hidden = true), options);
  }

  const observer = new MutationObserver(refresh);
  observer.observe(input, { attributes: true, attributeFilter: ['value', 'disabled'] });
  refresh();
  root.dataset.enhanced = '';
  return () => {
    reveal(false);
    observer.disconnect();
    scope.dispose();
    status.remove();
    for (const state of root.querySelectorAll('[data-part="state"]')) state.remove();
    if (capsLock) capsLock.hidden = true;
    delete root.dataset.enhanced;
  };
}
