import { formScope } from '../form-scope.js';

const HOLD_DELAY = 400;
const HOLD_INTERVAL = 60;
const INTERACTIVE = 'a, button, input, label, select, summary, textarea, [tabindex]';

function stepValue(field: HTMLInputElement, up: boolean) {
  const { step } = field;
  // The native methods refuse step="any". Browsers use one for their own arrows.
  if (step === 'any') field.step = '1';
  if (up) field.stepUp();
  else field.stepDown();
  if (step === 'any') field.step = step;
}

/** Ask a copy, so limits, step bases and rounding stay exactly the browser's own. */
function canStep(input: HTMLInputElement, up: boolean) {
  const probe = input.cloneNode() as HTMLInputElement;
  stepValue(probe, up);
  return probe.value !== input.value;
}

export function enhanceNumberInput(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>(':scope > input[type="number"]')!;
  const increment = root.querySelector<HTMLButtonElement>(':scope > [data-part="increment"]');
  const decrement = root.querySelector<HTMLButtonElement>(':scope > [data-part="decrement"]');
  if (!input || !increment || !decrement) return () => {};
  const doc = root.ownerDocument;
  let timer: number | undefined;
  let changed = false;
  let pressed = false;
  let announced: string | undefined;

  // A prefix or suffix can hold buttons and fields of its own.
  const stepperAt = (target: EventTarget | null) =>
    [decrement, increment].find((button) => button.contains(target as Node));

  function sync() {
    const locked = input.disabled || input.readOnly;
    for (const button of [decrement!, increment!]) {
      const idle = locked || !canStep(input, button === increment);
      if (idle && button.matches(':focus')) input.focus();
      button.disabled = idle;
    }
  }

  // A fieldset can disable the button at any time, even during a hold, without any event.
  function step(button: HTMLButtonElement) {
    if (button.matches(':disabled')) return;
    const before = input.value;
    stepValue(input, button === increment);
    if (input.value === before) return;
    changed = true;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    sync();
  }

  // Like the browser's own arrows: input on every step, change once when the button is let go.
  function release() {
    clearTimeout(timer);
    timer = undefined;
    if (!changed) return;
    changed = false;
    announced = input.value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function repeat(button: HTMLButtonElement) {
    pressed = true;
    step(button);
    if (button.matches(':disabled')) release();
    else timer = setTimeout(repeat, HOLD_INTERVAL, button);
  }

  const scope = formScope(root, input, sync);
  const { options } = scope;
  root.addEventListener(
    'pointerdown',
    (event) => {
      const button = stepperAt(event.target);
      if (event.button !== 0 || !button || button.matches(':disabled')) return;
      release();
      // A finger may be starting a scroll, so touch waits for the click or a deliberate hold.
      pressed = event.pointerType !== 'touch';
      timer = setTimeout(repeat, HOLD_DELAY, button);
      if (!pressed) return;
      input.focus({ preventScroll: true });
      step(button);
      if (button.matches(':disabled')) release();
    },
    options,
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = stepperAt(event.target);
      if (!button) return;
      // Assistive technology clicks without a pointer press, which reports no click count.
      if (!pressed || event.detail === 0) step(button);
      pressed = false;
      release();
    },
    options,
  );
  root.addEventListener(
    'mousedown',
    (event) => {
      const stepper = stepperAt(event.target);
      const control = (event.target as HTMLElement).closest<HTMLElement>(INTERACTIVE);
      if (!stepper && control && control !== root && root.contains(control)) return;
      event.preventDefault();
      if (!stepper && !input.matches(':focus')) input.focus();
    },
    options,
  );
  root.addEventListener(
    'contextmenu',
    (event) => {
      if (timer) event.preventDefault();
    },
    options,
  );
  for (const button of [decrement!, increment!]) {
    button.addEventListener('pointerleave', release, options);
  }
  for (const type of ['pointerup', 'pointercancel'] as const)
    doc.addEventListener(type, release, options);
  doc.defaultView!.addEventListener('blur', release, options);
  input.addEventListener(
    'input',
    (event) => {
      if (event.isTrusted) announced = undefined;
      sync();
    },
    options,
  );
  input.addEventListener('change', sync, options);
  // Chrome reports a typed value when the field is left, even if a step has reported a newer one.
  root.addEventListener(
    'change',
    (event) => {
      if (event.target === input && event.isTrusted && input.value === announced) {
        event.stopPropagation();
      }
    },
    { ...options, capture: true },
  );

  const observer = new MutationObserver(sync);
  observer.observe(input, {
    attributes: true,
    attributeFilter: ['min', 'max', 'step', 'value', 'disabled', 'readonly'],
  });
  sync();
  root.dataset.enhanced = '';
  return () => {
    clearTimeout(timer);
    observer.disconnect();
    scope.dispose();
    for (const button of [decrement!, increment!]) button.disabled = false;
    delete root.dataset.enhanced;
  };
}
